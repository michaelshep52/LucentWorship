import { DOMParser } from '@xmldom/xmldom';
import { readOfficeArchive } from './office-archive.js';
import { parseSongContent, stripChordsFromLyrics } from './song-import.js';

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const P = 'http://schemas.openxmlformats.org/presentationml/2006/main';
const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const REL = 'http://schemas.openxmlformats.org/package/2006/relationships';
const elements = node => Array.from(node.childNodes || []).filter(child => child.nodeType === 1);
const all = (node, ns, name) => Array.from(node.getElementsByTagNameNS(ns, name));
const first = (node, ns, name) => all(node, ns, name)[0];
const attr = (node, ns, name) => node?.getAttributeNS(ns, name) || '';
const filenameTitle = name => name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 200) || 'Imported song';

export function xml(text, part) {
  if (!text || /<!\s*(DOCTYPE|ENTITY)/i.test(text)) throw Error(`Missing or unsafe XML in ${part}. Export a fresh DOCX or PPTX file.`);
  let document;
  try { document = new DOMParser({ onError: () => { throw Error('Invalid XML'); } }).parseFromString(text, 'application/xml'); }
  catch { throw Error(`Malformed XML in ${part}. Download a fresh export.`); }
  const stack = [{ node: document.documentElement, depth: 0 }];
  let count = 0;
  while (stack.length) {
    const { node, depth } = stack.pop();
    if (!node || depth > 80 || ++count > 100000) throw Error(`Too much nested content in ${part}. Split the export.`);
    for (const child of elements(node)) stack.push({ node: child, depth: depth + 1 });
  }
  return document;
}

// Extract text tokens only, never HTML, instructions, relationships or tracked deletions.
function wordParagraph(node, warnings) {
  const font = first(node, W, 'rFonts');
  const monospaced = /courier|consolas|mono|menlo/i.test(attr(font, W, 'ascii'));
  let text = '';
  function visit(current, hidden = false) {
    if (current.namespaceURI !== W) return;
    if (['pPr', 'rPr', 'del', 'moveFrom', 'instrText', 'drawing', 'pict', 'object'].includes(current.localName)) return;
    const visibility = first(current, W, 'vanish') || first(current, W, 'webHidden');
    const vanish = current.localName === 'r' && visibility && !['0', 'false', 'off'].includes(attr(visibility, W, 'val'));
    if (vanish || hidden) { warnings.add('Hidden or deleted document text was excluded.'); return; }
    if (current.localName === 't') { text += current.textContent; return; }
    if (current.localName === 'tab') {
      // Preserve tab stops as predictable monospaced columns rather than collapsing whitespace.
      const stops = all(node, W, 'tab').filter(tab => tab.hasAttributeNS(W, 'pos')).map(tab => Number(attr(tab, W, 'pos')) / 120).filter(Number.isFinite).sort((a, b) => a - b);
      const column = text.split('\n').at(-1).length, next = stops.find(stop => stop > column) || (Math.floor(column / 8) + 1) * 8;
      text += ' '.repeat(Math.min(160, Math.max(1, Math.round(next - column))));
      warnings.add('Tabs were expanded to spaces. Review chord alignment; proportional fonts and custom tab stops can need adjustment.');
      return;
    }
    if (['br', 'cr'].includes(current.localName)) { text += '\n'; return; }
    for (const child of elements(current)) visit(child);
  }
  visit(node);
  if (!monospaced && / {2,}/.test(text)) warnings.add('Spaced chord lines are editable in a monospaced chart. Check alignment against the original document.');
  return text.replace(/\u00a0/g, ' ');
}

function docx(contents, names, fileName) {
  const document = xml(contents['word/document.xml'], 'word/document.xml'), warnings = new Set();
  if (document.documentElement.namespaceURI !== W) throw Error('This DOCX format is unsupported. Export it again from Google Docs as Microsoft Word (.docx).');
  const body = first(document, W, 'body');
  if (!body) throw Error('This DOCX has no document body.');
  const blocks = [];
  function paragraph(node) {
    const text = wordParagraph(node, warnings);
    const style = attr(first(node, W, 'pStyle'), W, 'val');
    return /^Title$/i.test(style) && text.trim() ? `Title: ${text.trim()}` : text;
  }
  for (const node of elements(body)) {
    if (node.namespaceURI !== W) continue;
    if (node.localName === 'p') blocks.push(paragraph(node));
    else if (node.localName === 'tbl') {
      warnings.add('Table detected. Choose how its cells should read, then review the editable chart. Exact chord-to-lyric alignment cannot be inferred from every table.');
      const rows = elements(node).filter(row => row.localName === 'tr').map(row => elements(row).filter(cell => cell.localName === 'tc').map(cell => elements(cell).filter(p => p.localName === 'p').map(paragraph).join('\n')));
      blocks.push({ rows });
    } else if (node.localName !== 'sectPr') warnings.add(`Unsupported document block (${node.localName}) was excluded. Check the original before saving.`);
  }
  if (all(document, W, 'drawing').length || all(document, W, 'pict').length || all(document, W, 'object').length) warnings.add('Images and embedded objects are not imported as lyrics. Type any lyrics they contain into the preview.');
  if (all(document, W, 'cols').some(node => Number(attr(node, W, 'num')) > 1)) warnings.add('Multiple page columns detected. Export order may differ from visual column order; review and adjust the chart.');
  if (names.some(name => /vbaProject|embeddings\//i.test(name))) warnings.add('Macros and embedded files were ignored.');
  const render = mode => blocks.map(block => {
    if (typeof block === 'string') return block;
    if (mode === 'columns') return Array.from({ length: Math.max(0, ...block.rows.map(row => row.length)) }, (_, column) => block.rows.map(row => row[column] || '').join('\n')).join('\n\n');
    if (mode === 'aligned') return block.rows.map(row => {
      const cells = row.map(cell => cell.split('\n')), lines = Math.max(0, ...cells.map(cell => cell.length));
      const widths = cells.map(cell => Math.min(160, Math.max(0, ...cell.map(line => line.length)) + 4));
      return Array.from({ length: lines }, (_, line) => cells.map((cell, i) => i === cells.length - 1 ? cell[line] || '' : (cell[line] || '').padEnd(widths[i])).join('').trimEnd()).join('\n');
    }).join('\n');
    return block.rows.map(row => row.join('\n')).join('\n');
  }).join('\n');
  const texts = Object.fromEntries(['rows', 'columns', 'aligned'].map(mode => [mode, render(mode)]));
  if (!/^\s*(?:Title\s*:|\{(?:title|t)\s*:)/im.test(texts.rows)) {
    warnings.add('No title heading was found. The filename supplies the title; all document text remains in the chart for review.');
    for (const mode of Object.keys(texts)) texts[mode] = `Title: ${filenameTitle(fileName)}\n${texts[mode]}`;
  }
  if (texts.rows.length > 250000) throw Error('The chord chart exceeds 250,000 characters. Split it into individual songs.');
  const song = parseSongContent(texts.rows, fileName);
  return { kind: 'chart', fileName, title: song.title, song, chartText: texts.rows, tableTexts: blocks.some(block => typeof block !== 'string') ? texts : null, warnings: [...warnings] };
}

export function drawingText(body) {
  return all(body, A, 'p').map(paragraph => {
    let text = '';
    function visit(node) {
      if (node.namespaceURI === A && node.localName === 'fld') return;
      if (node.namespaceURI === A && node.localName === 't') { text += node.textContent; return; }
      if (node.namespaceURI === A && node.localName === 'br') { text += '\n'; return; }
      for (const child of elements(node)) visit(child);
    }
    visit(paragraph); return text;
  }).join('\n');
}

function pptx(contents, names, fileName) {
  const presentation = xml(contents['ppt/presentation.xml'], 'ppt/presentation.xml');
  const slideSize = first(presentation, P, 'sldSz');
  const slideWidth = Number(slideSize?.getAttribute('cx')), slideHeight = Number(slideSize?.getAttribute('cy'));
  const relationships = xml(contents['ppt/_rels/presentation.xml.rels'], 'presentation relationships');
  const targets = new Map(), slides = [];
  for (const relation of all(relationships, REL, 'Relationship')) {
    const target = relation.getAttribute('Target');
    if (relation.getAttribute('TargetMode') === 'External' || !/\/slide$/.test(relation.getAttribute('Type') || '')) continue;
    // No traversal, network or arbitrary XML relationship resolution.
    const match = /^(?:\/ppt\/)?(?:slides\/)(slide[0-9]+\.xml)$/.exec(target || '');
    if (match) targets.set(relation.getAttribute('Id'), `ppt/slides/${match[1]}`);
  }
  const ids = all(presentation, P, 'sldId');
  if (!ids.length || ids.length > 500) throw Error('A lyric deck needs 1–500 slides. Split larger decks before importing.');
  const seen = new Set();
  for (const [index, id] of ids.entries()) {
    const part = targets.get(attr(id, R, 'id'));
    if (!part || seen.has(part)) throw Error(`Slide ${index + 1} has an invalid, external or repeated slide relationship. No slides were imported.`);
    seen.add(part);
    const slide = xml(contents[part], part), warnings = [], blocks = [];
    if (slide.documentElement.namespaceURI !== P) throw Error(`Slide ${index + 1} uses an unsupported slide format.`);
    const hidden = ['0', 'false'].includes(slide.documentElement.getAttribute('show'));
    if (hidden) warnings.push('Hidden slide: choose explicitly whether to include, blank or skip it.');
    for (const shape of all(slide, P, 'sp')) {
      const properties = first(shape, P, 'cNvPr'), placeholder = first(shape, P, 'ph');
      if (['1', 'true'].includes(properties?.getAttribute('hidden')) || ['dt', 'ftr', 'hdr', 'sldNum'].includes(placeholder?.getAttribute('type'))) {
        warnings.push('Hidden text, headers, footers or slide numbers were excluded.'); continue;
      }
      let grouped = false, hiddenGroup = false;
      for (let parent = shape.parentNode; parent && parent !== slide; parent = parent.parentNode) if (parent.namespaceURI === P && parent.localName === 'grpSp') { grouped = true;const properties=first(parent,P,'cNvPr');if(['1','true'].includes(properties?.getAttribute('hidden')?.trim()))hiddenGroup=true; }
      if(hiddenGroup){warnings.push('Text inside a hidden group was excluded.');continue;}
      const transform = first(shape, A, 'xfrm'), offset = transform && first(transform, A, 'off'), extent = transform && first(transform, A, 'ext');
      if (!grouped && slideWidth > 0 && slideHeight > 0 && offset && extent) {
        const x = Number(offset.getAttribute('x')), y = Number(offset.getAttribute('y')), width = Number(extent.getAttribute('cx')), height = Number(extent.getAttribute('cy'));
        if ([x, y, width, height].every(Number.isFinite) && (x >= slideWidth || y >= slideHeight || x + width <= 0 || y + height <= 0)) {
          warnings.push('Text outside the visible slide was excluded.'); continue;
        }
      }
      const text = first(shape, P, 'txBody');
      if (text) {
        const value = drawingText(text);
        if (value.trim()) blocks.push({ id: `shape-${blocks.length}`, text: value, selected: true,placeholder:placeholder?.getAttribute('type')||'',...(!grouped&&offset&&extent?{box:{x:Number(offset.getAttribute('x')),y:Number(offset.getAttribute('y')),width:Number(extent.getAttribute('cx')),height:Number(extent.getAttribute('cy'))}}:{}) });
      }
    }
    const imageCount = all(slide, P, 'pic').length;
    const unsupported = all(slide, P, 'graphicFrame').length + all(slide, P, 'oleObj').length + all(slide, P, 'contentPart').length;
    if (imageCount) warnings.push(`${imageCount} image(s) were not converted to text. Type any missing lyrics below.`);
    if (unsupported) warnings.push('Table, chart or embedded content is unsupported. Type missing lyrics or explicitly skip this slide.');
    if (blocks.length > 1) warnings.push('Multiple text boxes: review reading order and turn off any text that is not audience lyrics.');
    if (all(slide, P, 'grpSp').length) warnings.push('Grouped text uses document order. Review the reading order.');
    if (all(slide, A, 'fld').length) warnings.push('Dynamic fields were excluded from the lyric text.');
    const original = blocks.map(block => block.text).join('\n'), lyrics = stripChordsFromLyrics(original);
    if (lyrics !== original.trim()) warnings.push('Chord symbols were removed from the audience lyrics. Review the lyrics-only preview.');
    if (!lyrics.trim()) warnings.push(imageCount || unsupported ? 'No editable lyrics found. Add text, keep a blank cue or skip explicitly.' : 'Blank slide: keep a blank cue or skip explicitly.');
    if (lyrics.length > 2000) throw Error(`Slide ${index + 1} exceeds 2,000 characters. Split that slide in Google Slides and export again.`);
    if (lyrics.length > 180) warnings.push('Long lyric slide: its manual page division is preserved. Review text size before presenting.');
    slides.push({ number: index + 1, label: `Slide ${index + 1}`, lyrics, blocks, warnings, decision: lyrics.trim() && !hidden ? 'include' : '', musician_text: '' });
  }
  return { kind: 'deck', fileName, title: filenameTitle(fileName),slideSize:{width:slideWidth,height:slideHeight}, slides, warnings: ['Editable visible slide text is imported. Speaker notes and hidden/master text stay offstage. Supported embedded backgrounds can be recovered; external media and PowerPoint object animations are not imported.', ...(names.some(name => /vbaProject/i.test(name)) ? ['Macros were ignored.'] : [])] };
}

export function inspectOfficeSongBytes(bytes, fileName) {
  const lower = fileName.toLowerCase();
  if (!/\.(docx|pptx)$/.test(lower)) throw Error('Choose a DOCX chord chart or PPTX lyric deck exported from Google.');
  const isDoc = lower.endsWith('.docx');
  const { contents, names } = readOfficeArchive(bytes, name => isDoc ? name === 'word/document.xml' : /^ppt\/(presentation\.xml|_rels\/presentation\.xml\.rels|slides\/slide[0-9]+\.xml)$/.test(name));
  return isDoc ? docx(contents, names, fileName) : pptx(contents, names, fileName);
}

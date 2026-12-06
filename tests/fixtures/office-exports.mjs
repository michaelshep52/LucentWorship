// Original synthetic text only. Small standards-shaped Office exports for local import rehearsals.
import { zipSync, strToU8 } from 'fflate';
export const escapeXml = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const WORD_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const P = 'http://schemas.openxmlformats.org/presentationml/2006/main', A = 'http://schemas.openxmlformats.org/drawingml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
export function officeZip(parts) { return zipSync(Object.fromEntries(Object.entries(parts).map(([name, text]) => [name, strToU8(text)])), { mtime: new Date('2026-12-06T00:00:00Z') }); }
export function wordParagraph(text, { title = false, hidden = false } = {}) {
  return `<w:p>${title ? '<w:pPr><w:pStyle w:val="Title"/></w:pPr>' : ''}<w:r><w:rPr><w:rFonts w:ascii="Consolas"/>${hidden ? '<w:vanish/>' : ''}</w:rPr>${text.split('\n').map(line => `<w:t xml:space="preserve">${escapeXml(line)}</w:t>`).join('<w:br/>')}</w:r></w:p>`;
}
export function docxParts(body) { return { '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>', 'word/document.xml': `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="${WORD_NS}"><w:body>${body}</w:body></w:document>` }; }
export const chartLyrics = ['A synthetic morning fills the room\nWe bring a song of hope today', 'A synthetic chorus lifts our hearts\nWe walk together into light'];
export const chartChords = ['  C              G\nA synthetic morning fills the room\n  Am             F\nWe bring a song of hope today', '[F]A synthetic chorus lifts our [C]hearts\n[G]We walk together into [C]light'];
export function demoDocx() { return officeZip(docxParts([wordParagraph('Synthetic Import Service', { title: true }), wordParagraph('Artist: Synthetic writer'), wordParagraph('Verse 1'), wordParagraph(chartChords[0]), wordParagraph('Chorus'), wordParagraph(chartChords[1]), wordParagraph('PRIVATE HIDDEN DOCX TEXT', { hidden: true })].join(''))); }
export function tableDocx() { return officeZip(docxParts(wordParagraph('Synthetic Table Chart', { title: true }) + `<w:tbl>${[['Verse 1', 'Chorus'], ['C     G\nSynthetic table verse', '[F]Synthetic table chorus']].map(row => `<w:tr>${row.map(cell => `<w:tc>${wordParagraph(cell)}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>`)); }
function shape(text, id, options = {}) {
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Text ${id}"${options.hidden ? ' hidden="1"' : ''}/><p:cNvSpPr/><p:nvPr>${options.footer ? '<p:ph type="ftr"/>' : ''}</p:nvPr></p:nvSpPr><p:spPr>${options.offCanvas ? '<a:xfrm><a:off x="13000000" y="0"/><a:ext cx="1000" cy="1000"/></a:xfrm>' : ''}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/>${text.split('\n').map(line => `<a:p><a:r><a:t>${escapeXml(line)}</a:t></a:r></a:p>`).join('')}</p:txBody></p:sp>`;
}
export function pptxParts(slides) {
  const parts = { '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>' };
  parts['ppt/presentation.xml'] = `<p:presentation xmlns:p="${P}" xmlns:r="${R}"><p:sldIdLst>${slides.map((slide, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`).join('')}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>`;
  parts['ppt/_rels/presentation.xml.rels'] = `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${slides.map((slide, i) => `<Relationship Id="rId${i + 1}" Type="${R}/slide" Target="slides/slide${slide.part || i + 1}.xml"/>`).join('')}<Relationship Id="external" Type="${R}/notesSlide" Target="https://do-not-fetch.invalid/private" TargetMode="External"/></Relationships>`;
  for (const [i, slide] of slides.entries()) {
    parts[`ppt/slides/slide${slide.part || i + 1}.xml`] = `<p:sld xmlns:p="${P}" xmlns:a="${A}"${slide.hidden ? ' show="0"' : ''}><p:cSld><p:spTree>${(slide.texts || []).map((text, j) => shape(text, j + 1)).join('')}${slide.admin ? shape('PRIVATE FOOTER TEXT', 80, { footer: true }) + shape('PRIVATE HIDDEN SLIDE TEXT', 81, { hidden: true }) + shape('PRIVATE OFF-SLIDE TEXT', 82, { offCanvas: true }) : ''}${slide.image ? '<p:pic><p:nvPicPr/></p:pic>' : ''}${slide.unsupported ? '<p:graphicFrame/>' : ''}</p:spTree></p:cSld></p:sld>`;
    parts[`ppt/notesSlides/notesSlide${i + 1}.xml`] = `<notes>PRIVATE SPEAKER NOTES FOR SLIDE ${i + 1}</notes>`;
  }
  return parts;
}
export function demoPptx({ issues = false } = {}) { return officeZip(pptxParts([{ part: 8, texts: [chartLyrics[1]], admin: true }, { part: 2, texts: [chartLyrics[0]] }, ...(issues ? [{ part: 5, image: true }, { part: 3, texts: [] }, { part: 6, texts: ['Synthetic title', 'Synthetic footer to exclude'] }] : [])])); }

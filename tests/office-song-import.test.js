import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectOfficeSongBytes } from '../src/lib/office-song-import-core.js';
import { inspectOfficeSongFile } from '../src/lib/office-song-import.js';
import { parseSongContent, parseSongFile, parseGoogleDoc } from '../src/lib/song-import.js';
import { importedChartDocument, importedLyricDeck, matchDeckChords, mergeSongExportImport } from '../src/lib/local-library/song-export-import.js';
import { songEditorDraft, songDocumentFromDraft } from '../src/lib/local-library/song-editor.js';
import { buildSongRehearsal } from '../src/lib/local-library/song-presentation.js';
import { songSlides } from '../src/lib/local-library/service-documents.js';
import { readOfficeArchive, MAX_OFFICE_FILE_BYTES } from '../src/lib/office-archive.js';
import { demoDocx, demoPptx, tableDocx, docxParts, wordParagraph, officeZip, pptxParts, WORD_NS, chartChords, chartLyrics } from './fixtures/office-exports.mjs';

test('DOCX retains stanza labels, inline chords, separate chord-line spacing and line breaks', async () => {
  const result = inspectOfficeSongBytes(demoDocx(), 'Chart.docx');
  assert.equal(result.title, 'Synthetic Import Service');
  assert.deepEqual(result.song.sections.map(section => section.label), ['Verse 1', 'Chorus']);
  assert.deepEqual(result.song.sections.map(section => section.lyrics), chartLyrics);
  assert.deepEqual(result.song.musicianSections.map(section => section.lyrics), chartChords);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE HIDDEN DOCX TEXT/);
  const bytes = demoDocx();
  const parsed = await parseSongFile({ name: 'Chart.docx', size: bytes.length, arrayBuffer: async () => bytes.buffer });
  assert.equal(parsed.sections[0].lyrics, chartLyrics[0]);
});

test('text importer supports ChordPro metadata and compound chord symbols without exposing them to audience', () => {
  const result = parseSongContent('{title: Synthetic}\n{artist: Original writer}\nVerse 1\nCmaj7/G  Dsus4  F#m7(b5)\n[Cmaj7]Synthetic [Dsus4]words\n{soc}\n[F]Synthetic chorus\n{eoc}');
  assert.equal(result.title, 'Synthetic');
  assert.equal(result.artist, 'Original writer');
  assert.equal(result.sections[0].lyrics, 'Synthetic words');
  assert.equal(result.sections[1].lyrics, 'Synthetic chorus');
  assert.match(result.musicianSections[0].lyrics, /Cmaj7\/G/);
});

test('a chart starting with indented chords keeps its first line and uses the filename for its title', () => {
  const result = parseSongContent('  C        G\nSynthetic first lyric', 'Synthetic chart.txt');
  assert.equal(result.title, 'Synthetic chart');
  assert.equal(result.musicianSections[0].lyrics, '  C        G\nSynthetic first lyric');
  assert.equal(result.sections[0].lyrics, 'Synthetic first lyric');
});

test('ChordPro performance comments remain in the chart but never enter audience lyrics', () => {
  const result = parseSongContent('{title: Synthetic chart}\nVerse 1\n{comment: PRIVATE repeat instruction}\n[C]Synthetic lyric');
  assert.equal(result.sections[0].lyrics, 'Synthetic lyric');
  assert.match(result.musicianSections[0].lyrics, /PRIVATE repeat instruction/);
});

test('lowercase charts retain prior support and very long malformed chord tokens are bounded', () => {
  const lower = parseSongContent('Title: Synthetic\nVerse 1\ncmaj7/g dsus4 f#m7(b5)\n[c]Synthetic [g]lyric');
  assert.equal(lower.sections[0].lyrics, 'Synthetic lyric');
  const invalid = 'C' + 'm'.repeat(100000) + '!';
  const result = parseSongContent(`Title: Synthetic\nVerse 1\n${invalid}`);
  assert.equal(result.sections[0].lyrics, invalid);
  for (const marker of ['[', '{', '(C']) {
    const malformed = marker.repeat(30000);
    assert.equal(parseSongContent(`Title: Synthetic\nVerse 1\n${malformed}`).sections[0].lyrics, malformed);
  }
});

test('chart import after a lyric deck fills missing pairs without rewriting the lyric sequence', () => {
  const preview = inspectOfficeSongBytes(demoPptx(), 'Synthetic.pptx');
  const first = mergeSongExportImport({ kind: 'deck', title: 'Synthetic', slides: preview.slides });
  const source = inspectOfficeSongBytes(demoDocx(), 'Synthetic.docx');
  const chart = importedChartDocument(source.chartText, 'Synthetic', 'Synthetic.docx');
  const merged = mergeSongExportImport({ kind: 'chart', title: 'Synthetic', chart, existing: { id: 'song', document: { ...first, id: 'song' } } });
  assert.deepEqual(merged.lyric_deck.slides.map(slide => slide.lyrics), [chartLyrics[1], chartLyrics[0]]);
  assert.deepEqual(merged.lyric_deck.slides.map(slide => slide.musician_text), [chartChords[1], chartChords[0]]);
  assert.equal(merged.id, 'song');
});

test('DOCX tables offer row, column and aligned layouts with explicit ambiguity warnings', () => {
  const result = inspectOfficeSongBytes(tableDocx(), 'Table.docx');
  assert.ok(result.tableTexts);
  assert.match(result.warnings.join(' '), /Table detected/);
  assert.match(result.tableTexts.columns, /Verse 1\nC     G\nSynthetic table verse\n\nChorus\n\[F\]Synthetic table chorus/);
  assert.match(result.tableTexts.aligned, /Verse 1 +Chorus/);
  assert.match(result.tableTexts.rows, /Verse 1\nChorus/);
});

test('DOCX custom tabs expand predictably and filename fallback never consumes the first lyric', () => {
  const parts = docxParts(`<w:p><w:pPr><w:tabs><w:tab w:pos="1440"/></w:tabs></w:pPr><w:r><w:t>C</w:t><w:tab/><w:t>G</w:t><w:br/><w:t>Synthetic first lyric</w:t></w:r></w:p><w:sectPr><w:cols w:num="2"/></w:sectPr>`);
  const result = inspectOfficeSongBytes(officeZip(parts), 'Synthetic_Filename.docx');
  assert.equal(result.title, 'Synthetic Filename');
  assert.equal(result.song.musicianSections[0].lyrics, 'C           G\nSynthetic first lyric');
  assert.equal(result.song.sections[0].lyrics, 'Synthetic first lyric');
  assert.match(result.warnings.join(' '), /Tabs were expanded/);
  assert.match(result.warnings.join(' '), /Multiple page columns/);
});

test('PPTX uses declared slide order rather than numbered filenames and excludes notes, hidden text and footers', () => {
  const result = inspectOfficeSongBytes(demoPptx(), 'Synthetic Import Service.pptx');
  assert.deepEqual(result.slides.map(slide => slide.lyrics), [chartLyrics[1], chartLyrics[0]]);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE/);
  assert.match(result.warnings.join(' '), /Speaker notes/);
  assert.match(result.slides[0].warnings.join(' '), /footers/);
  assert.match(result.slides[0].warnings.join(' '), /outside the visible slide/);
});

test('every blank, image-only, hidden and ambiguous slide is reported and requires an explicit disposition', () => {
  const parts = pptxParts([{ texts: ['Synthetic one', 'Synthetic two'] }, { image: true }, {}, { hidden: true, texts: ['Hidden synthetic lyric'] }, { unsupported: true }]);
  const result = inspectOfficeSongBytes(officeZip(parts), 'Issues.pptx');
  assert.equal(result.slides.length, 5);
  assert.equal(result.slides[0].blocks.length, 2);
  assert.match(result.slides[0].warnings.join(' '), /Multiple text boxes/);
  assert.deepEqual(result.slides.slice(1).map(slide => slide.decision), ['', '', '', '']);
  assert.throws(() => importedLyricDeck(result.slides), /Review every slide/);
  const deck = importedLyricDeck(result.slides.map((slide, i) => ({ ...slide, decision: i === 0 ? 'include' : i === 2 ? 'blank' : 'skip' })));
  assert.equal(deck.slides.length, 2);
  assert.equal(deck.slides[1].blank, true);
});

test('hidden presentation groups cannot leak their text or notes into recovered lyrics',()=>{
 const parts=pptxParts([{texts:['Visible synthetic lyric']}]);
 const part='ppt/slides/slide1.xml';
 parts[part]=parts[part].replace('</p:spTree>','<p:grpSp><p:nvGrpSpPr><p:cNvPr id="50" name="Hidden group" hidden="1"/></p:nvGrpSpPr><p:sp><p:nvSpPr><p:cNvPr id="51"/></p:nvSpPr><p:txBody><a:p><a:r><a:t>PRIVATE GROUP NOTES</a:t></a:r></a:p></p:txBody></p:sp></p:grpSp></p:spTree>');
 const result=inspectOfficeSongBytes(officeZip(parts),'Synthetic.pptx');
 assert.equal(result.slides[0].lyrics,'Visible synthetic lyric');assert.doesNotMatch(JSON.stringify(result),/PRIVATE/);assert.match(result.slides[0].warnings.join(' '),/hidden group/);
});

test('attaching a lyric deck preserves the original chart and metadata, with exact chord matching in reordered cues', () => {
  const chartResult = inspectOfficeSongBytes(demoDocx(), 'Chart.docx');
  const chart = importedChartDocument(chartResult.chartText, chartResult.title, 'Chart.docx');
  const existing = { id: 'same-song', revision: 7, document: { ...chart, id: 'same-song', custom: 'keep', background_style: { background_motion: 'aurora' } } };
  const deck = inspectOfficeSongBytes(demoPptx(), 'Synthetic Import Service.pptx');
  const slides = matchDeckChords(deck.slides, existing.document);
  assert.deepEqual(slides.map(slide => slide.musician_text), [chartChords[1], chartChords[0]]);
  const merged = mergeSongExportImport({ kind: 'deck', title: 'Ignored incoming title', slides, existing });
  assert.deepEqual(merged.sections, existing.document.sections);
  assert.equal(merged.id, 'same-song'); assert.equal(merged.title, chart.title); assert.equal(merged.custom, 'keep');
  assert.deepEqual(merged.background_style, existing.document.background_style);
  const output = buildSongRehearsal(merged, [0, 1], { requireChords: true });
  assert.deepEqual(output.slides.map(slide => slide.content), [chartLyrics[1], chartLyrics[0]]);
  assert.deepEqual(output.slides.map(slide => slide.musician_text), [chartChords[1], chartChords[0]]);
  assert.deepEqual(songDocumentFromDraft(songEditorDraft({ document: merged }), merged).lyric_deck, merged.lyric_deck);
  assert.deepEqual(songSlides({ ...existing, document: merged }).map(slide => slide.content), [chartLyrics[1], chartLyrics[0]]);
});

test('imports never replace occupied chart/deck slots without opt-in; copies have no root identity', () => {
  const original = { id: 'old', document: { id: 'old', title: 'Same title', artist: 'Keep writer', key: 'G', tags: ['keep tag'], sections: [{ lyrics: 'Old lyric', musician_text: 'C\nOld lyric' }] } };
  const chart = importedChartDocument('Title: Same title\nVerse 1\n[C]New lyric', 'Same title', 'Song.txt');
  assert.throws(() => mergeSongExportImport({ kind: 'chart', title: 'Same title', chart, existing: original }), /already has a chord chart/);
  const replaced = mergeSongExportImport({ kind: 'chart', title: 'Same title', chart, existing: original, replace: true });
  assert.equal(replaced.sections[0].lyrics, 'New lyric');
  assert.equal(replaced.artist, 'Keep writer'); assert.equal(replaced.key, 'G'); assert.deepEqual(replaced.tags, ['keep tag']);
  assert.equal(original.document.sections[0].lyrics, 'Old lyric');
  assert.equal(Object.hasOwn(mergeSongExportImport({ kind: 'chart', title: 'Copy', chart }), 'id'), false);
  const slides = [{ label: 'Page', lyrics: '[C]New lyric', musician_text: 'C\nNew lyric', decision: 'include' }];
  const attached = mergeSongExportImport({ kind: 'deck', title: 'Same title', existing: original, slides });
  assert.equal(attached.lyric_deck.slides[0].lyrics, 'New lyric');
  assert.throws(() => mergeSongExportImport({ kind: 'deck', title: 'Same title', existing: { ...original, document: attached }, slides }), /already has a lyric deck/);
});

test('large multilingual imports respect the local document boundary with a useful split-file recovery', () => {
  const slide = { label: 'Synthetic page', lyrics: '祈'.repeat(1500), musician_text: 'C\n' + '祈'.repeat(1500), decision: 'include' };
  assert.equal(mergeSongExportImport({ kind: 'deck', title: 'Near boundary', slides: Array(180).fill(slide) }).lyric_deck.slides.length, 180);
  assert.throws(() => mergeSongExportImport({ kind: 'deck', title: 'Beyond boundary', slides: Array(300).fill(slide) }), /2 MiB.*Split/);
});

test('manual slides retain long pages and explicit blanks in service output; advisory chord checks and readable-size checks remain explicit', () => {
  const slides = [{ label: 'Manual long page', lyrics: 'Synthetic line\n'.repeat(30).trim(), musician_text: '', decision: 'include' }, { label: 'Blank', lyrics: '', decision: 'blank' }];
  const document = mergeSongExportImport({ kind: 'deck', title: 'Manual', slides });
  assert.throws(() => buildSongRehearsal(document, [0], { requireChords: true }), /matching chords/);
  document.lyric_deck.slides[0].musician_text = 'C\nSynthetic chord page';
  assert.equal(songSlides({id:'manual',revision:1,document}).length,2);assert.throws(()=>buildSongRehearsal(document,[0],{requireChords:true}),/cannot fit at a readable size/);
  document.lyric_deck.slides[0].lyrics='Synthetic long line for a manual division\n'.repeat(6).trim();
  const output = songSlides({ id: 'manual', revision: 1, document });
  assert.equal(output.length, 2); assert.equal(output[0].content, document.lyric_deck.slides[0].lyrics); assert.equal(output[1].type, 'blank');
});

test('Office inspection refuses malformed, oversized, CRC-damaged, unsafe XML and external slide relationships', async () => {
  for (const bytes of [new Uint8Array(30), demoDocx().subarray(0, 45), new Uint8Array(MAX_OFFICE_FILE_BYTES + 1)]) assert.throws(() => inspectOfficeSongBytes(bytes, 'Bad.docx'));
  const damaged = demoDocx().slice(); damaged[damaged.length - 35] ^= 1;
  assert.throws(() => inspectOfficeSongBytes(damaged, 'Damaged.docx'));
  const dtd = docxParts(wordParagraph('Synthetic'));
  dtd['word/document.xml'] = `<!DOCTYPE x [<!ENTITY secret SYSTEM "file:///private/secret">]>${dtd['word/document.xml']}`;
  assert.throws(() => inspectOfficeSongBytes(officeZip(dtd), 'Unsafe.docx'), /unsafe XML/);
  const deep = docxParts('<w:p>'.repeat(85) + '<w:t>Text</w:t>' + '</w:p>'.repeat(85));
  assert.throws(() => inspectOfficeSongBytes(officeZip(deep), 'Deep.docx'), /nested content/);
  const external = pptxParts([{ texts: ['Never fetched'] }]);
  external['ppt/_rels/presentation.xml.rels'] = external['ppt/_rels/presentation.xml.rels'].replace('Target="slides/slide1.xml"', 'TargetMode="External" Target="https://do-not-fetch.invalid/slide.xml"');
  assert.throws(() => inspectOfficeSongBytes(officeZip(external), 'External.pptx'), /external/);
  await assert.rejects(inspectOfficeSongFile({ name: 'Huge.docx', size: MAX_OFFICE_FILE_BYTES + 1 }), /20 MiB/);
});

test('archive bounds count ignored media and reject duplicate paths and decompression-size lies', () => {
  const bytes = officeZip(docxParts(wordParagraph('Synthetic')));
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < bytes.length - 46; i++) if (view.getUint32(i, true) === 0x02014b50) { view.setUint32(i + 24, 65 * 1024 * 1024, true); break; }
  assert.throws(() => readOfficeArchive(bytes, () => false), /64 MiB/);
  const duplicate = officeZip({ 'word/aaaa.xml': 'a', 'word/bbbb.xml': 'b' });
  const old = new TextEncoder().encode('bbbb'), replacement = new TextEncoder().encode('aaaa');
  for (let i = 0; i < duplicate.length - 4; i++) if (old.every((b, n) => duplicate[i + n] === b)) duplicate.set(replacement, i);
  assert.throws(() => readOfficeArchive(duplicate, () => true), /duplicate/);
  const lie = officeZip(docxParts(wordParagraph('Synthetic'.repeat(100))));
  const lv = new DataView(lie.buffer);
  for (let i = 0; i < lie.length - 46; i++) if (lv.getUint32(i, true) === 0x02014b50) { lv.setUint32(i + 24, 8, true); break; }
  assert.throws(() => readOfficeArchive(lie, () => true), /damaged/);
});

test('private Google link fallback never fetches or asks users to make the document public', async () => {
  await assert.rejects(parseGoogleDoc('https://docs.google.com/document/d/private-doc-id/edit'), /do not need to change sharing/);
});

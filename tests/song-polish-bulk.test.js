import test from 'node:test';
import assert from 'node:assert/strict';
import {fitSlideText,expandChartTabs,cleanImportedLyrics,proposeLyricSplit} from '../src/lib/slide-text-layout.js';
import {bulkPairSuggestions,importedSourceMatch} from '../src/lib/bulk-song-import.js';
import {inspectSongExportFile} from '../src/lib/song-export-file.js';
import {inspectOfficeSongFile} from '../src/lib/office-song-import.js';
import {importedChartDocument,mergeSongExportImport} from '../src/lib/local-library/song-export-import.js';
import {buildSongRehearsal} from '../src/lib/local-library/song-presentation.js';
import {demoDocx} from './fixtures/office-exports.mjs';

test('readable fit preserves lines and chord columns without generating pages',()=>{
 const source='  C              G\nA synthetic aligned line\n  Am             F\nAnother synthetic lyric';
 const layout=fitSlideText(source,{musician:true,font_px:56});assert.equal(layout.text,source);assert.ok(layout.fits);assert.ok(layout.fontPx>=24);assert.equal(layout.lines,4);
 assert.equal(expandChartTabs('C\tG\nC   G'),'C       G\nC   G');
 assert.equal(cleanImportedLyrics('  A   synthetic lyric\n\n Another\tline  '),'A synthetic lyric\n\nAnother line');
 const dense=fitSlideText(Array(30).fill('Synthetic long lyric').join('\n'),{font_px:56});assert.equal(dense.fits,false);assert.equal(dense.fontPx,32);assert.match(dense.message,/Edit.*split/);
});
test('new imported chart sections do not silently repaginate; repeats and explicit splitting remain deliberate',()=>{
 const lyric=Array(7).fill('Synthetic words for a readable line').join('\n');
 const document=importedChartDocument(`Title: Synthetic\nVerse 1\nC\n${lyric}\nChorus\n[G]Synthetic chorus`,'Synthetic','S.txt');
 const run=buildSongRehearsal(document,[0,1,1]);assert.equal(run.slides.length,3);assert.equal(run.slides[0].content,lyric);assert.equal(run.slides[1].content,run.slides[2].content);
 const proposal=proposeLyricSplit(lyric);assert.equal(proposal.length,2);assert.equal(proposal.join('\n'),lyric);assert.equal(document.sections.length,2);
});
test('unique normalized batch pairs exclude duplicates and refuse ambiguous titles',()=>{
 const entry=(id,title,kind,sha)=>({id,title,kind,sha256:sha,status:'ready'});
 const entries=[entry(1,'Synthetic Song — Chords','chart','a'),entry(2,'Synthetic Song Lyrics','deck','b'),{...entry(3,'Synthetic Song','chart','a'),duplicateOf:1},entry(4,'Ambiguous','chart','c'),entry(5,'Ambiguous','chart','d'),entry(6,'Ambiguous','deck','e')];
 const result=bulkPairSuggestions(entries);assert.equal(result.pairs.length,1);assert.equal(result.pairs[0].chart.id,1);assert.equal(result.pairs[0].deck.id,2);assert.equal(result.ambiguous.length,1);
 assert.equal(entries[0].status,'ready');assert.equal(importedSourceMatch([{id:'saved',document:{import_sources:[{sha256:'a'}]}}],'a').id,'saved');
 assert.equal(importedSourceMatch([{id:'one',document:{import_sources:[{sha256:'a'}]}},{id:'two',document:{import_sources:[{sha256:'a'}]}}],'a'),null,'multiple saved copies must not choose an arbitrary pairing target');
});
test('shared export reader fingerprints bytes locally and cancelled parsing leaves input untouched',async()=>{
 const bytes=demoDocx(),file={name:'Synthetic.docx',size:bytes.length,arrayBuffer:async()=>bytes.slice().buffer};
 const a=await inspectSongExportFile(file,{requireFingerprint:true}),b=await inspectSongExportFile({...file,name:'Renamed.docx'},{requireFingerprint:true});assert.equal(a.source.sha256,b.source.sha256);assert.equal(a.source.sha256.length,64);
 const controller=new AbortController();controller.abort();await assert.rejects(inspectOfficeSongFile(file,{signal:controller.signal}),error=>error.name==='AbortError');
 const chart=importedChartDocument(a.chartText,a.title,file.name),saved=mergeSongExportImport({kind:'chart',title:a.title,chart,source:a.source});assert.equal(saved.import_sources[0].sha256,a.source.sha256);assert.equal(saved.lucent_import_layout,1);
});

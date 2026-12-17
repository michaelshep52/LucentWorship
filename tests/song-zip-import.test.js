import test from 'node:test';
import assert from 'node:assert/strict';
import {zipSync} from 'fflate';
import {createLocalLibrary} from '../src/lib/local-library/repository.js';
import {songFilesFromZip} from '../src/lib/song-zip-files.js';
import {inspectSongExportFile} from '../src/lib/song-export-file.js';
import {bulkPairSuggestions} from '../src/lib/bulk-song-import.js';
import {commitBulkSongs} from '../src/lib/bulk-song-commit.js';
import {datedName} from '../src/lib/service-date.js';
import {officeZip,docxParts,wordParagraph,pptxParts,chartLyrics,chartChords} from './fixtures/office-exports.mjs';
function memory(){let rows=new Map(),pending=Promise.resolve();return createLocalLibrary({transaction(mode,work){const next=pending.then(async()=>{const copy=structuredClone(rows);const result=await work({get:async key=>copy.get(key),getAll:async()=>[...copy.values()],put:async row=>copy.set(row.key,structuredClone(row))});if(mode==='readwrite')rows=copy;return result;});pending=next.catch(()=>{});return next;}});}
const chart=(title,heading=title)=>officeZip(docxParts(wordParagraph(heading,{title:true})+wordParagraph('Verse 1\n'+chartChords[0])));
const deck=()=>officeZip(pptxParts([{texts:[chartLyrics[0]],admin:true}]));
async function entry(id,file){const parsed=await inspectSongExportFile(file,{requireFingerprint:true});return{id,file,name:file.name,title:parsed.title,kind:parsed.kind,sha256:parsed.source.sha256,status:'ready'};}
const folderZip=()=>new Blob([zipSync({
 'Worship/Songs/Synthetic Grace.pptx':deck(),
 'Worship/Chords/Synthetic Grace.docx':chart('Synthetic Grace','SYNTHETIC GRACE (key of D)'),
 'Worship/Services/12-14-2026.pptx':officeZip(pptxParts([{texts:[chartLyrics[1]],admin:true}])),
 'Worship/photo.jpg':new Uint8Array([1,2,3]),
 '__MACOSX/Worship/._Synthetic Grace.pptx':new Uint8Array([0]),
 'Worship/notes.txt':[new TextEncoder().encode('Title: Stored Note\nVerse 1\nC\nSynthetic line'),{level:0}],
})]);

test('a downloaded folder ZIP lists only song exports and reads each one on demand',async()=>{
 const {files,total,ignored}=await songFilesFromZip(folderZip());
 assert.deepEqual(files.map(file=>file.name).sort(),['12-14-2026.pptx','Synthetic Grace.docx','Synthetic Grace.pptx','notes.txt']);assert.equal(total,4);assert.equal(ignored,2);
 const parsed=await inspectSongExportFile(files.find(file=>file.name==='Synthetic Grace.pptx'),{requireFingerprint:true});assert.equal(parsed.kind,'deck');assert.equal(parsed.slides[0].lyrics,chartLyrics[0]);
 assert.equal((await inspectSongExportFile(files.find(file=>file.name==='notes.txt'))).title,'Stored Note');
 const part=await songFilesFromZip(folderZip(),{skip:1,limit:2});assert.equal(part.files.length,2);assert.equal(part.total,4);assert.equal(part.files[0].name,files[1].name);
 await assert.rejects(songFilesFromZip(new Blob([new Uint8Array(100)])),/could not be read/);
});

test('a damaged file inside the ZIP fails alone',async()=>{
 const bytes=zipSync({'Song.docx':[chart('Song'),{level:0}]});bytes[60]^=255;
 const {files}=await songFilesFromZip(new Blob([bytes]));await assert.rejects(files[0].arrayBuffer(),/damaged inside the ZIP/);
});

test('songs only: a ZIP of lyric decks, chord docs and dated services saves one song per pair and no service',async()=>{
 const library=memory(),{files}=await songFilesFromZip(folderZip());
 const entries=[];for(const[index,file]of files.filter(file=>!file.name.endsWith('.txt')).entries())entries.push(await entry(index+1,file));
 const {pairs}=bulkPairSuggestions(entries);assert.equal(pairs.length,1,'the chart heading differs from its file name, so the pair is found by file name');
 const changes=[];await commitBulkSongs(entries,library,{songsOnly:true,onProgress:async(item,change)=>changes.push({name:item.name,...change})});
 const songs=await library.list('songs');assert.equal(songs.length,1);assert.equal((await library.list('setlists')).length,0);
 assert.equal(songs[0].document.lyric_deck.slides[0].lyrics,chartLyrics[0]);assert.equal(songs[0].document.lyric_deck.slides[0].musician_text,chartChords[0]);assert.equal(songs[0].document.import_sources.length,2);
 assert.ok(changes.some(change=>change.name==='12-14-2026.pptx'&&change.status==='skipped'));
 const again=memory();await commitBulkSongs(entries,again);assert.equal((await again.list('setlists')).length,1,'without Songs only the dated deck still goes to Services');
});

test('songs only treats any name carrying a date as a service, and numbered song names as songs',()=>{
 for(const name of ['12-14-2026.pptx','12_14.pptx','4_7','Easter Service 4_20_2025.pptx','Synthetic Eve 12_24_25'])assert.equal(datedName(name),true,name);
 for(const name of ['Psalm 23.docx','10,000 Reasons.pptx','Synthetic Song(1).docx','John 3 16','Revelation 19:1-6','Song 2024'])assert.equal(datedName(name),false,name);
});

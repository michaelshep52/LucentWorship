import test from 'node:test';
import assert from 'node:assert/strict';
import {convertSongFile,rtfToText} from '../src/lib/song-formats.js';
import {inspectSongExportFile} from '../src/lib/song-export-file.js';
import {parseSongContent} from '../src/lib/song-import.js';
const enc=text=>new TextEncoder().encode(text);
const file=(name,bytes)=>({name,size:bytes.length,arrayBuffer:async()=>bytes.slice().buffer});
const b64=text=>Buffer.from(text,'utf8').toString('base64');

test('SongSelect .usr becomes a titled chart with its sections',()=>{
 const usr='[File]\nType=SongSelect Import File\nVersion=3.0\n[S A1]\nTitle=Synthetic Dawn\nAuthor=Example Writer|Second Writer\nFields=Verse 1/tChorus\nWords=First synthetic line/nSecond synthetic line/tChorus synthetic line\n';
 const out=convertSongFile('Synthetic Dawn.usr',enc(usr));assert.equal(out.format,'SongSelect');
 const song=parseSongContent(out.text,'x.txt');assert.equal(song.title,'Synthetic Dawn');assert.equal(song.artist,'Example Writer, Second Writer');assert.deepEqual(song.sections.map(s=>[s.type,s.label]),[['verse','Verse 1'],['chorus','Chorus']]);assert.match(song.sections[0].lyrics,/Second synthetic line/);
});

test('OpenLyrics keeps verse order, titles and inline chords',()=>{
 const xml='<?xml version="1.0"?><song xmlns="http://openlyrics.info/namespace/2009/song" version="0.8"><properties><titles><title>Synthetic Hope &amp; Light</title></titles><authors><author>Example Writer</author></authors></properties><lyrics><verse name="v1"><lines><chord name="G"/>Hope is here<br/>Light <chord name="C"/>remains</lines></verse><verse name="c"><lines>Sing it out</lines></verse></lyrics></song>';
 const out=convertSongFile('song.xml',enc(xml));assert.equal(out.format,'OpenLyrics');assert.match(out.text,/^Title: Synthetic Hope & Light/);assert.match(out.text,/Verse 1\n\[G\]Hope is here\nLight \[C\]remains/);assert.match(out.text,/Chorus\nSing it out/);
 const song=parseSongContent(out.text,'x.txt');assert.equal(song.sections.length,2);assert.doesNotMatch(song.sections[0].lyrics,/\[G\]/);
});

test('OpenSong chord lines and section markers convert',()=>{
 const xml='<song><title>Synthetic Valley</title><author>Example</author><lyrics>[V1]\n.G       C\n Down in the valley\n[C]\n Rise up</lyrics></song>';
 const out=convertSongFile('Synthetic Valley',enc(xml));assert.equal(out.format,'OpenSong');assert.match(out.text,/Verse 1\nG {7}C\nDown in the valley/);assert.match(out.text,/Chorus\nRise up/);
});

test('ProPresenter 6 slide groups and base64 text convert',()=>{
 const xml=`<RVPresentationDocument CCLISongTitle="Synthetic Grace Song" CCLIAuthor="Example"><groups><RVSlideGrouping name="Verse 1"><slides><RVDisplaySlide><RVTextElement><NSString rvXMLIvarName="PlainText">${b64('Synthetic line one\nSynthetic line two')}</NSString></RVTextElement></RVDisplaySlide></slides></RVSlideGrouping><RVSlideGrouping name="Chorus"><slides><RVDisplaySlide><RVTextElement><NSString rvXMLIvarName="RTFData">${b64('{\\rtf1\\ansi{\\fonttbl\\f0 Arial;}\\f0 Chorus synthetic\\par Second\\\'e9 line}')}</NSString></RVTextElement></RVDisplaySlide></slides></RVSlideGrouping></groups></RVPresentationDocument>`;
 const out=convertSongFile('x.pro6',enc(xml));assert.equal(out.format,'ProPresenter 6');assert.match(out.text,/^Title: Synthetic Grace Song\nArtist: Example/);assert.match(out.text,/Verse 1\nSynthetic line one\nSynthetic line two/);assert.match(out.text,/Chorus\nChorus synthetic\nSecond\u00e9 line/);
});

test('ProPresenter 7 slide RTF is found inside the binary file; ChordPro .pro stays ChordPro',()=>{
 const rtf=s=>`{\\rtf1\\ansi\\ansicpg1252{\\fonttbl\\f0\\fswiss Helvetica;}{\\colortbl;\\red255\\green255\\blue255;}\\f0\\fs120 ${s}}`;
 const bytes=new Uint8Array([10,3,1,2,0,...enc(rtf('First synthetic slide\\\nsecond line')),0,7,200,...enc(rtf('Another synthetic slide')),0,1,...enc(rtf('First synthetic slide\\\nsecond line'))]);
 const out=convertSongFile('Synthetic Seven.pro',bytes);assert.equal(out.format,'ProPresenter 7');assert.match(out.text,/^Title: Synthetic Seven/);assert.match(out.text,/Verse 1\nFirst synthetic slide\nsecond line/);assert.match(out.text,/Verse 2\nAnother synthetic slide/);assert.doesNotMatch(out.text,/Verse 3/);
 assert.equal(convertSongFile('chordpro.pro',enc('{title: Synthetic}\n[G]Words')),null);
 assert.equal(rtfToText('{\\rtf1 A\\u8212?B\\par C}'),'A\u2014B\nC');
});

test('the importer reads the new formats as chord charts and rejects unrelated XML',async()=>{
 const xml='<song xmlns="http://openlyrics.info/namespace/2009/song"><properties><titles><title>Synthetic Import</title></titles></properties><lyrics><verse name="v1"><lines>Synthetic words</lines></verse></lyrics></song>';
 const parsed=await inspectSongExportFile(file('a.xml',enc(xml)));assert.equal(parsed.kind,'chart');assert.equal(parsed.title,'Synthetic Import');assert.match(parsed.warnings[0],/OpenLyrics/);
 await assert.rejects(inspectSongExportFile(file('feed.xml',enc('<rss><channel/></rss>'))),/not a song file/);
});

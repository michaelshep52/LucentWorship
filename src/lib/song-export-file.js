import {inspectOfficeSongFile} from './office-song-import.js';
import {parseSongContent} from './song-import.js';
import {cleanImportedLyrics} from './slide-text-layout.js';
import {convertSongFile} from './song-formats.js';
/** Read one bounded file at a time. File bytes, XML and parsed previews are never uploaded. */
/** @param {any} file @param {{signal?:AbortSignal,requireFingerprint?:boolean,cleanHeadings?:boolean}} options */
export async function inspectSongExportFile(file,{signal,requireFingerprint=false,cleanHeadings=true}={}) {
  const office=/\.(docx|pptx)$/i.test(file.name),text=/\.(txt|cho|chordpro|crd|pro|usr|xml|pro6|pro5)$/i.test(file.name);
  if(!office&&!text)throw Error('Choose a Word chart, PowerPoint lyric deck, text, ChordPro, SongSelect, OpenLyrics, OpenSong or ProPresenter file.');
  const proPresenter=/\.pro$/i.test(file.name);if(file.size>(office?20:proPresenter?5:1)*1024*1024)throw Error(office?'Choose an Office export no larger than 20 MiB.':proPresenter?'ProPresenter files must be no larger than 5 MiB.':'Text charts must be no larger than 1 MiB.');
  if(signal?.aborted)throw new DOMException('Import inspection cancelled.','AbortError');
  const bytes=new Uint8Array(await file.arrayBuffer());
  let sha256=null;
  if(globalThis.crypto?.subtle){const digest=await crypto.subtle.digest('SHA-256',bytes);sha256=Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,'0')).join('');}
  else if(requireFingerprint)throw Error('Bulk imports need the secure phone link, localhost or the desktop app to check exact duplicates safely.');
  if(signal?.aborted)throw new DOMException('Import inspection cancelled.','AbortError');
  let result;
  if(office)result=await inspectOfficeSongFile(file,{bytes,signal});
  else{const converted=convertSongFile(file.name,bytes);const value=converted?converted.text:new TextDecoder('utf-8',{fatal:true}).decode(bytes);if(value.length>250000||value.includes('\0'))throw Error('Choose a text chart of at most 250,000 characters.');const song=parseSongContent(value,file.name);result={kind:'chart',fileName:file.name,title:song.title,chartText:value,warnings:[...(converted?[converted.warning]:[]),'Review section labels and chord alignment. Bracketed chords and separate chord lines stay in the chart and are removed from the audience lyrics.']};}
  if(result.kind==='deck')result.slides=result.slides.map(slide=>({...slide,lyrics:cleanImportedLyrics(slide.lyrics)}));
  if(result.kind==='deck'&&typeof window!=='undefined'){const {ownImportedBackgrounds}=await import('./imported-backgrounds.js');result=await ownImportedBackgrounds(result,{cleanHeadings});}
  return {...result,source:sha256?{sha256,kind:result.kind,name:file.name.slice(0,255)}:null};
}

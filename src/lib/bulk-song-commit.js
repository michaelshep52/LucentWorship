import {serviceDateTitle,datedName} from './service-date.js';
import {datedServiceDocument} from './library-preparation.js';
import {inspectSongExportFile} from './song-export-file.js';
import {bulkPairSuggestions,importedSourceMatches} from './bulk-song-import.js';
import {importedChartDocument,matchDeckChords,mergeSongExportImport,importedTitleKey} from './local-library/song-export-import.js';
import {fitSlideText} from './slide-text-layout.js';
import {localId} from './local-id.js';

const emptyChart=()=>[{type:'verse',label:'Chord chart',lyrics:'',musician_text:''}];
function copyTitle(title,rows){let candidate=title.trim().slice(0,200)||'Imported song',n=1;const used=new Set(rows.map(row=>importedTitleKey(row.document.title)));while(used.has(importedTitleKey(candidate))){const suffix=` (imported copy ${n++})`;candidate=title.trim().slice(0,200-suffix.length)+suffix;}return candidate;}

/** Bulk saves are drafts. Uncertain/hidden pages stay blank; their editable text is held offstage. */
export function bulkSongDraft(parsed,{existing=null,title=parsed.title}={}){
 const issues=[],held=[],add=(code,message,slide=null)=>issues.push({code,message,...(slide?{slide}:{})});
 for(const message of parsed.warnings||[])add('source',message);
 let chart=null,slides=null,sourceChart=null,tableTexts=null;
 if(parsed.kind==='chart'){
  sourceChart=parsed.chartText;tableTexts=parsed.tableTexts||null;
  try{chart=importedChartDocument(parsed.chartText,title,parsed.fileName);}catch(error){chart={title,artist:'',sections:emptyChart(),lucent_import_layout:1};add('chart',error.message);}
  if(tableTexts)add('table','Table reading order needs review. Original row, column and aligned versions were saved for adjustment.');
 }else{
  slides=parsed.slides.map(slide=>{
   for(const message of slide.warnings||[])add('source',message,slide.number);
   const include=slide.decision==='include'&&slide.lyrics.trim();
   if(!include){held.push({number:slide.number,label:slide.label,lyrics:slide.lyrics,reason:slide.warnings.join(' ')});add('held','Kept as a blank cue until you review the original page.',slide.number);}
   return {...slide,decision:include?'include':'blank'};
  });
  slides=matchDeckChords(slides,existing?.document);
 }
 const document=mergeSongExportImport({kind:parsed.kind,title,chart,slides,existing,source:parsed.source});
 const pages=document.lyric_deck?.slides||document.sections.map(section=>({lyrics:section.lyrics,musician_text:section.musician_text,blank:false}));
 for(const[ i,page]of pages.entries()){
  if(page.blank)continue;
  if(!page.musician_text?.trim())add('chords','Matching chords are missing.',i+1);
  for(const[text,musician]of [[page.lyrics,false],[page.musician_text||'',true]])if(text){const fit=fitSlideText(text,{musician,font_px:document.background_style?.font_px||56});if(fit.message)add('layout',fit.message,i+1);}
 }
 const previous=existing?.document.import_review;
 const allIssues=[...(previous?.issues||[]),...issues];
 document.import_review={schemaVersion:1,reviewed:false,issues:allIssues.slice(0,200),issueCount:(previous?.issueCount||0)+issues.length,heldSlides:[...(previous?.heldSlides||[]),...held],...(sourceChart?{sourceChart}:previous?.sourceChart?{sourceChart:previous.sourceChart}:{}),...(tableTexts?{tableTexts}:previous?.tableTexts?{tableTexts:previous.tableTexts}:{}),ai:{status:'not-run'}};
 return document;
}

/** One parse and independent commit at a time; no existing song is a bulk destination.
 * @param {any[]} entries @param {any} library
 * @param {{combine?:boolean, songsOnly?:boolean, signal?:AbortSignal, reader?:any, onProgress?:any, createdRows?:Map<any,any>, pairingEntries?:any[]}} options
 */
export async function commitBulkSongs(entries,library,{combine=true,songsOnly=false,signal,reader=inspectSongExportFile,createdRows=new Map(),pairingEntries=entries,onProgress=async(_entry,_change,_row)=>{}}={}){
 const selected=entries.filter(entry=>entry.status==='ready');
 const {pairs}=bulkPairSuggestions(pairingEntries),pairByDeck=new Map(combine?pairs.map(pair=>[pair.deck.id,pair.chart.id]):[]),created=createdRows,results=[];
 const ordered=[...selected.filter(entry=>entry.kind==='chart'),...selected.filter(entry=>entry.kind!=='chart')];
 for(const entry of ordered){
  if(signal?.aborted)break;
  await onProgress(entry,{status:'importing',outcome:'Importing locally…',error:''});
  try{
   const parsed=await reader(entry.file,{signal,requireFingerprint:true});
   if(entry.sha256!==parsed.source?.sha256)throw Error('The file changed after inspection. Retry inspection before importing.');
   if(signal?.aborted){await onProgress(entry,{status:'ready',outcome:'Stopped before saving. Select Import selected to resume.'});break;}
   const rows=await library.list('songs',{includeDeleted:true});
   if(importedSourceMatches(rows,parsed.source.sha256).length){await onProgress(entry,{status:'duplicate',outcome:'Exact duplicate already saved. Skipped.',error:''});continue;}
   if(songsOnly&&datedName(parsed.title,entry.name)){await onProgress(entry,{status:'skipped',outcome:'Dated service deck. Left out because Songs only is on.',error:''});continue;}
   if(serviceDateTitle(parsed.title)){
    const serviceRows=await library.list('setlists',{includeDeleted:true});
    if(importedSourceMatches(serviceRows,parsed.source.sha256).length){await onProgress(entry,{status:'duplicate',outcome:'This service is already saved in Services. Kept intact.',error:''});continue;}
    const temporary={id:localId(),revision:1,document:bulkSongDraft(parsed)};
    const service=datedServiceDocument(temporary,{motion:true,archiveSource:false});
    service.title=copyTitle(service.title,serviceRows);
    const row=await library.save('setlists',localId(),service,{expectedRevision:0,uniqueImportHash:parsed.source.sha256});
    results.push({id:row.id,revision:row.revision,collection:'setlists'});
    await onProgress(entry,{status:'imported',serviceId:row.id,outcome:`Saved in Services as “${row.document.title}”.`,error:''},row);continue;
   }
   const tracked=created.get(pairByDeck.get(entry.id));
   const target=tracked?await library.get('songs',tracked.id):null;
   if(tracked&&(!target||target.deleted||target.revision!==tracked.revision))throw Error('The paired draft changed. Review this file to choose its destination without overwriting edits.');
   const title=target?.document.title||copyTitle(parsed.title,rows);
   const document=bulkSongDraft(parsed,{existing:target||null,title});
   if(!target&&title!==parsed.title)document.import_review.issues.unshift({code:'name',message:'A song with this title already exists. Saved a separate copy; its original was kept.'});
   const row=await library.save('songs',target?.id||localId(),document,{expectedRevision:target?.revision??0,uniqueImportHash:parsed.source.sha256});
   const identity={id:row.id,revision:row.revision,collection:'songs'};created.set(entry.id,identity);results.push(identity);
   await onProgress(entry,{status:'imported',songId:row.id,outcome:`Saved as “${row.document.title}” · needs review.`,error:''},row);
  }catch(error){
   if(error.name==='AbortError'){await onProgress(entry,{status:'ready',outcome:'Stopped before saving. You can resume.'});break;}
   await onProgress(entry,error.name==='DuplicateImportError'?{status:'duplicate',outcome:'Exact duplicate already saved. Skipped.',error:''}:{status:'error',error:error.message,outcome:'Could not import this file. Other files can continue; retry or replace it.'});
  }
 }
 return results;
}

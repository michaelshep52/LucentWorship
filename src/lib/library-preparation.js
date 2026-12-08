import {serviceDateTitle} from './service-date.js';
import {newLocalSetlist,newLocalSlide,setlistDocument} from './local-library/service-documents.js';
import {stripChordsFromLyrics} from './song-import.js';
import {chartIndex,prepareSong} from './song-verification.js';
import {motionBackground} from './motion-catalog.js';
import {localId} from './local-id.js';
import {buildSongRehearsal,parseSectionOrder} from './local-library/song-presentation.js';

export function datedServiceDocument(record,{motion=false,archiveSource=true}={}){
 const source=record.document,date=serviceDateTitle(source.title);
 if(!date)throw Error('This title is not a calendar date. It stays in Songs.');
 const pages=source.lyric_deck?.slides||buildSongRehearsal(source,parseSectionOrder(source.lucent_rehearsal_order||'',source.sections.length)).slides.map(page=>({...page,lyrics:page.content,label:page.section_label,blank:page.type==='blank'}));
 if(!pages?.length)throw Error('This service has no recoverable slides. Its original was kept.');
 const slides=pages.map((page,i)=>({...newLocalSlide(page.blank?'blank':'text'),content:page.blank?'':stripChordsFromLyrics(page.lyrics||''),musician_text:page.blank?'':page.musician_text||'',label:(page.label||`Slide ${i+1}`).slice(0,200),style:motion?{...motionBackground(),...page.background_style}:{...motionBackground(),...source.background_style,...page.background_style}}));
 return setlistDocument({...newLocalSetlist(),title:source.title,service_date:date,...(archiveSource?{imported_song_id:record.id}:{}),import_sources:structuredClone(source.import_sources||[]),import_review:structuredClone(source.import_review||{}),import_summary:{heldPages:source.import_review?.heldSlides?.length||0,sourceCues:slides.length,originalArchived:archiveSource},items:[{id:localId(),title:'Imported service running order',sourceCollection:'presentations',sourceSection:'scriptures',sourceId:`service-import:${record.id}`.slice(0,200),sourceRevision:record.revision,detached:true,operator_notes:'',slides}]});
}

/** Independent revision-checked commits. Resume never recreates a moved service. */
/** @param {any} library @param {{moveDates?:boolean,fitPages?:boolean,motion?:boolean,signal?:AbortSignal,onProgress?:(value:any)=>Promise<void>}} options */
export async function prepareLibrary(library,{moveDates=true,fitPages=true,motion=false,signal,onProgress=async(_value)=>{}}={}){
 const records=await library.list('songs'),services=await library.list('setlists',{includeDeleted:true});
 const candidates=records.filter(row=>!serviceDateTitle(row.document.title));const index=chartIndex(candidates,records);
 const report={services:0,verified:0,ready:0,attention:0,linked:0,split:0,recovered:0,failures:[]};
 for(const[i,row]of records.entries()){
  if(signal?.aborted)break;
  await onProgress({position:i+1,total:records.length,title:row.document.title,...report});
  try{
   if(serviceDateTitle(row.document.title)){
    if(!moveDates)continue;
    const existing=services.find(item=>item.document.imported_song_id===row.id);
    const prepared=prepareSong(row.document,index,{fitPages});const service=datedServiceDocument({...row,document:prepared.document},{motion});
    const moved=await library.moveSongToService(row.id,existing?.id||localId(),service,{expectedRevision:row.revision});
    services.push(moved.service);report.services++;continue;
   }
   if(row.document.import_review?.schemaVersion!==1||row.document.import_review.reviewed===true)continue;
   const result=prepareSong(row.document,index,{fitPages});
   if(motion&&!result.document.background_style?.background_media&&(!result.document.background_style?.background_motion||result.document.background_style.background_motion==='none'))result.document.background_style=motionBackground();
   await library.save('songs',row.id,result.document,{expectedRevision:row.revision});
   report.verified++;report.linked+=result.linked;report.split+=result.split;report.recovered+=result.recovered;report[result.document.import_review.verification.status==='ready'?'ready':'attention']++;
  }catch(error){report.failures.push({id:row.id,title:row.document.title,message:error.message});}
 }
 return report;
}

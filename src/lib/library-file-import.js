import {inspectSongExportFile} from './song-export-file.js';
import {newLocalPresentation,newLocalSlide,newLocalSetlist,presentationDocument,setlistDocument} from './local-library/service-documents.js';
import {normalizeAudienceStyle} from './audience-style.js';
import {readablePages} from './song-verification.js';
import {localId} from './local-id.js';
import {ensureLocalMedia,importLocalMedia} from './local-media.js';

const mediaFile=name=>/\.(mp4|webm|gif|png|jpe?g|webp)$/i.test(name);
const fileTitle=name=>name.replace(/\.[^.]+$/,'').replace(/[_]+/g,' ').trim().slice(0,200)||'Imported content';
async function fingerprint(file){if(!crypto?.subtle)throw Error('Use the desktop app, localhost or the secure phone address to import safely.');if(file.size>2*1024*1024)throw Error('A slide JSON file must be under 2 MiB.');return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('');}
export function presentationForDestination(presentation,destination,source){
 const doc=presentationDocument({...presentation,lucent_library_section:destination==='animations'?'animations':'scriptures',...(source?{import_sources:[source]}:{})});
 delete doc.id;
 if(destination!=='services')return {collection:'presentations',document:doc};
 return {collection:'setlists',document:setlistDocument({...newLocalSetlist(),title:doc.title,...(source?{import_sources:[source]}:{}),import_summary:doc.import_summary||{},import_review:doc.import_review||{},items:[{id:localId(),title:doc.title,sourceCollection:'presentations',sourceSection:'scriptures',sourceId:`file-import:${source?.sha256||localId()}`,sourceRevision:1,detached:true,operator_notes:'',slides:doc.slides}]})};
}
/** Reuses the bounded Office worker. Visible text only; notes, macros and external relationships stay excluded. */
/** @param {any} file @param {string} destination @param {{signal?:AbortSignal}} options @returns {Promise<any>} */
export async function readLibraryFile(file,destination,{signal}={}){
 if(!['scriptures','animations','services'].includes(destination))throw Error('Choose a supported library section.');
 if(mediaFile(file.name))return {media:true,title:fileTitle(file.name),file};
 let slides=[],title=fileTitle(file.name),source,warnings=[],held=[],sourceText='',tableTexts=null;
 if(/\.json$/i.test(file.name)){
  const sha256=await fingerprint(file);let value;try{value=JSON.parse(await file.text());}catch{throw Error('This JSON file is malformed.');}
  if(value?.kind!=='local-presentation'||value.schemaVersion!==1)throw Error('Choose a Lucent slide document. For complete backups or ZIP packages use Restore backup / Import complete ZIP.');
  const doc=presentationDocument(value);title=doc.title;slides=doc.slides.map(slide=>({...slide,id:localId()}));source={sha256,name:file.name.slice(0,255),kind:'slides'};
 }else{
  const parsed=await inspectSongExportFile(file,{signal,requireFingerprint:true,cleanHeadings:false});title=parsed.title;source=parsed.source;warnings=parsed.warnings||[];
  if(parsed.kind==='deck')for(const page of parsed.slides){
   // Generic Scripture/animation imports preserve literal visible text, including bracketed references.
   const text=page.blocks.map(block=>block.text).join('\n');
   const included=page.decision==='include'&&text.trim();
   if(!included){held.push({number:page.number,label:page.label,lyrics:text,reason:page.warnings.join(' ')});slides.push({...newLocalSlide('blank'),label:page.label});continue;}
   const parts=readablePages(text);for(const[i,part]of parts.entries())slides.push({...newLocalSlide(),content:part.lyrics,...(page.background_style?{style:{...newLocalSlide().style,...page.background_style}}:{}),label:(page.label+(i?` · continued ${i+1}`:'')).slice(0,200)});
   warnings.push(...page.warnings);
  }else{
   if(parsed.chartText.length>250000)throw Error('Split this text document into smaller files.');
   sourceText=parsed.chartText;tableTexts=parsed.tableTexts||null;const parts=readablePages(parsed.chartText.replace(/^Title:[^\n]*(?:\n|$)/i,''));slides=parts.map((page,i)=>({...newLocalSlide(),content:page.lyrics,label:`Page ${i+1}`}));
  }
 }
 if(!slides.length||slides.length>500)throw Error('Import needs 1–500 slides. Split larger exports into smaller files.');
 const presentation={...newLocalPresentation(),title,slides,import_summary:{file:file.name.slice(0,255),warnings:[...new Set(warnings)].slice(0,100),heldPages:held.length},import_review:{schemaVersion:1,reviewed:false,issues:[...new Set(warnings)].slice(0,100).map(message=>({code:'source',message})),heldSlides:held,...(sourceText?{sourceText}:{}),...(tableTexts?{tableTexts}:{})}};
 return {...presentationForDestination(presentation,destination,source),title,source};
}
/** @param {any} file @param {string} destination @param {any} library @param {{signal?:AbortSignal,parsed?:any}} options */
export async function saveLibraryFile(file,destination,library,{signal,parsed=null}={}){
 let result=parsed||await readLibraryFile(file,destination,{signal});
 if(signal?.aborted)throw new DOMException('Import stopped.','AbortError');
 if(result.media){const ref=await importLocalMedia(file);const slide={...newLocalSlide(),content:'',label:result.title,style:normalizeAudienceStyle({background_media:ref,background_motion:'none',background_pan:ref.kind==='image'})};const source={sha256:ref.id,name:file.name.slice(0,255),kind:'media'};result={...presentationForDestination({...newLocalPresentation(),title:result.title,slides:[slide]},destination,source),source};}
 await ensureLocalMedia(result.document);
 const rows=await library.list(result.collection,{includeDeleted:true});
 const duplicate=rows.find(row=>row.document.lucent_library_section===result.document.lucent_library_section&&row.document.import_sources?.some(item=>item.sha256===result.source.sha256));
 if(duplicate)return {status:'duplicate',row:duplicate};
 const used=new Set(rows.map(row=>row.document.title.toLocaleLowerCase()));let title=result.document.title,i=1;while(used.has(title.toLocaleLowerCase()))title=result.document.title.slice(0,175)+` (imported copy ${i++})`;
 try{return {status:'saved',row:await library.save(result.collection,localId(),{...result.document,title},{expectedRevision:0,uniqueImportHash:result.source.sha256})};}catch(error){if(error.name==='DuplicateImportError')return {status:'duplicate',row:error.record};throw error;}
}

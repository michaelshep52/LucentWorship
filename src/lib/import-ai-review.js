import {hubConnection,hubRequest} from './hub-client.js';
import {withNetworkTimeout} from './network-fetch.js';

export async function importAssistantRequest(operation,args={}){
 const desktop=/** @type {any} */(globalThis.window)?.lucentDesktop;
 if(desktop?.assistantRequest)try{return await desktop.assistantRequest(operation,args);}catch(error){throw Error(error.message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/,''));}
 const connection=hubConnection();if(!connection)throw Error('Local AI is not available on this device. Automatic file checks still run.');
 if(new URL(connection.url).origin!==location.origin)return hubRequest(connection,'assistant.'+operation,args);
 return withNetworkTimeout(async signal=>{const response=await fetch('/api/hub/command',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+connection.token},body:JSON.stringify({operation:'assistant.'+operation,args}),signal});const reply=await response.json();if(!response.ok)throw Error(reply.error||'Local AI unavailable.');return reply.result;},operation==='plan'?100000:7000);
}
export function importReviewPrompt(document){
 const pages=document.lyric_deck?.slides||document.sections||[],review=document.import_review;
 const input={title:document.title,cues:pages.length,automaticChecks:review?.issues?.slice(0,8).map(issue=>({code:issue.code,slide:issue.slide,message:issue.message.slice(0,120)}))||[],samples:pages.slice(0,8).map((page,index)=>({cue:index+1,text:(page.lyrics||'').slice(0,120),chords:Boolean(page.musician_text?.trim())})),scope:'Samples and automatic checks only; every cue was checked separately for layout and missing chords. Report suggestions, never rewrite or invent lyrics/chords.'};
 while(JSON.stringify(input).length>2900){if(input.samples.length)input.samples.pop();else input.automaticChecks.pop();}
 return JSON.stringify(input);
}
export function validateImportReview(value,document=null){
 const codes=['reading-order','possible-multiple-songs','possible-header','formatting','other'];
 if(!value||typeof value.summary!=='string'||value.summary.length>300||!Array.isArray(value.issues)||value.issues.length>8||value.issues.some(issue=>!issue||!codes.includes(issue.code)||typeof issue.message!=='string'||!issue.message.trim()||issue.message.length>240))throw Error('Local AI returned an invalid review. Automatic checks and saved songs are retained.');
 const wording={'reading-order':'Check the reading order against the original document.','possible-multiple-songs':'Check whether this deck contains more than one song.','possible-header':'Review repeated headings and extra text boxes.','formatting':'Review line breaks, chord alignment and spacing at full size.','other':'Review the import notes and slide previews.'};
 const notes=(document?.import_review?.issues||[]).map(issue=>issue.message).join(' '),issues=[...new Map(value.issues.map(issue=>[issue.code,issue])).values()].filter(issue=>!document||(issue.code==='reading-order'?/table|column|reading.order|multiple text box|group/i.test(notes):issue.code==='possible-header'?/multiple text box|header|heading/i.test(notes):issue.code==='formatting'?/tab|spacing|font|layout|fit|format|table/i.test(notes):true)).map(issue=>({code:issue.code,message:wording[issue.code]}));
 return {status:'complete',summary:'Local AI review finished. Use the automatic notes and previews to review this draft.',issues,scope:'AI reviewed bounded samples and import warnings. Suggestions only; original lyrics and chords were kept.'};
}
export async function reviewImportedSong(library,row,request=importAssistantRequest){
 const result=validateImportReview(await request('plan',{purpose:'import-review',catalog:[],prompt:importReviewPrompt(row.document)}),row.document);
 return library.save('songs',row.id,{...row.document,import_review:{...row.document.import_review,ai:result}},{expectedRevision:row.revision});
}

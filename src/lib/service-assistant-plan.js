import {songTitleKey} from './free-song-catalog.js';
import {localId} from './local-id.js';
import {lookupScripture,scripturePresentation,detachedScriptureItem} from './scripture-lookup.js';
import {newLocalSetlist,newLocalSlide,newLocalPresentation,presentationDocument,setlistDocument,snapshotSetlistItem} from './local-library/service-documents.js';
const key=value=>value.trim().toLocaleLowerCase().replace(/\s+/g,' ');
const text=(value,max)=>typeof value==='string'&&value.length<=max;
export function resolveServicePlan(plan,songs,corpus,freeCatalog=[]){
 if(!plan||!text(plan.title,200)||!plan.title.trim()||!Array.isArray(plan.items)||!plan.items.length||plan.items.length>30)throw Error('The assistant returned an invalid running order. Try a shorter request.');
 const warnings=[],items=[],review=[];
 for(const entry of plan.items){if(!entry||!['song','scripture','countdown','slide'].includes(entry.type)||!text(entry.title,200)||!text(entry.reference,160)||!text(entry.content,1900)||!Number.isInteger(entry.seconds))throw Error('The assistant returned an invalid item. Your library was not changed.');
  try{let item,description;
   if(entry.type==='song'){const matches=songs.filter(row=>!row.deleted&&key(row.document.title)===key(entry.title));if(matches.length>1)throw Error(`“${entry.title}” matches multiple saved songs. Choose one in the service editor.`);if(matches.length===1){item=snapshotSetlistItem('songs',matches[0]);description='Saved song · lyrics + chords';}else{const found=freeCatalog.filter(song=>songTitleKey(song.title)===songTitleKey(entry.title));if(found.length!==1)throw Error(`Song “${entry.title}” is missing from your library and the free offline collection. Choose a free song or import a permitted chart.`);const source=found[0];item={...snapshotSetlistItem('songs',{id:'free-song-'+source.id,revision:1,document:source.document}),detached:true,free_catalog_id:source.id,source_attribution:source.document.catalog_source};description='Free catalog · lyrics + chords · will be saved offline';}}
   else if(entry.type==='scripture'){const passage=lookupScripture(corpus,entry.reference);item=detachedScriptureItem(scripturePresentation(passage));description=passage.reference+' · World English Bible';}
   else {const slide=newLocalSlide(entry.type==='countdown'?'countdown':'text');slide.content=entry.type==='countdown'?(entry.content||'Starting soon'):entry.content;if(!slide.content.trim())throw Error('An empty draft slide was omitted.');slide.label=entry.title||'Assistant draft';if(entry.type==='countdown'){if(entry.seconds<1||entry.seconds>7200)throw Error('Countdown duration must be 1–7,200 seconds.');slide.countdown_seconds=entry.seconds;slide.style={...slide.style,background_motion:'aurora',transition:'fade'};}const doc=presentationDocument({...newLocalPresentation(),title:entry.title||'Assistant draft',slides:[slide]});item={...snapshotSetlistItem('presentations',{id:localId(),revision:1,document:doc}),detached:true,assistant_generated:true};description=entry.type==='countdown'?`${entry.seconds} second countdown`:'Original assistant draft · review wording';}
   items.push(item);review.push({title:item.title,description,slides:item.slides});
  }catch(error){warnings.push(error.message);review.push({title:entry.title||entry.reference||entry.type,error:error.message});}
 }
 const document=setlistDocument({...newLocalSetlist(),title:plan.title,items});return {document,review,warnings};
}

export function validateAssistantPurpose(plan,purpose='service'){
 const allowed={song:['song'],scripture:['scripture'],animation:['countdown','slide'],service:['song','scripture','countdown','slide']}[purpose];
 if(!allowed||!Array.isArray(plan?.items)||!plan.items.length||plan.items.some(item=>!allowed.includes(item.type))||(purpose==='song'&&plan.items.length!==1))throw Error(purpose==='song'?'Ask for one saved or free catalog song at a time.':'The assistant mixed content types. Try a more specific request for this section.');return plan;
}
export function assistantPresentation(document,purpose,motion='aurora'){
 if(!['scripture','animation'].includes(purpose))throw Error('Choose Scripture or animation slides.');
 const slides=document.items.flatMap(item=>item.slides).map(slide=>({...structuredClone(slide),id:localId(),...(purpose==='animation'?{style:{...slide.style,background_motion:motion,transition:'fade'}}:{})}));
 return presentationDocument({...newLocalPresentation(),lucent_library_section:purpose==='animation'?'animations':'scriptures',title:document.title,slides});
}

export function assistantBackgroundFromRequest(prompt,current=null){
 if(typeof prompt!=='string'||! /\b(background|backdrop|moving|animated|motion|animation)\b/i.test(prompt))return current;
 const colors={purple:'#312e81',blue:'#164e63',green:'#153e35',black:'#000000',white:'#ffffff',red:'#7f1d1d'};let color;for(const [name,value]of Object.entries(colors))if(new RegExp('\\b'+name+'\\b','i').test(prompt)){color=value;break;}
 if(!color&&!/\b(aurora|waves|particles|moving|animated|motion|animation)\b/i.test(prompt))return current;
 const still=/\b(no|without|disable)\b[^.!?\n]{0,25}\b(moving|animated|motion|animation)\b|\b(solid|static|still)\s+background/i.test(prompt);
 const motion=still?'none':/\bparticles\b/i.test(prompt)?'particles':/\bwaves\b/i.test(prompt)?'waves':/\baurora\b/i.test(prompt)||/\b(moving|animated|motion)\b/i.test(prompt)?'aurora':'none';
 return {background_color:color||'#111827',text_color:color==='#ffffff'?'#16233b':'#ffffff',background_motion:motion,transition:'fade'};
}

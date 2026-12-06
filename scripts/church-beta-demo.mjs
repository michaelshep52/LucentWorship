/** Original lyrics/chords + public-domain WEB Scripture. No user-library content. */
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {newLocalSlide,newLocalSetlist,setlistDocument} from '../src/lib/local-library/service-documents.js';
import {lookupScripture,scripturePresentation} from '../src/lib/scripture-lookup.js';
import {normalizeAudienceStyle} from '../src/lib/audience-style.js';
import {exportServicePackage,inspectServicePackage} from '../src/lib/service-package.js';
const appearance=motion=>normalizeAudienceStyle({background_motion:motion,background_color:'#17112e',text_color:'#ffffff',transition:'fade',font_px:48});
const item=(id,title,collection,slides,section)=>({id,title,sourceCollection:collection,sourceId:id,sourceRevision:1,detached:true,operator_notes:'',...(section?{sourceSection:section}:{}),slides});
const countdown={...newLocalSlide('countdown','beta-countdown'),content:'Service begins in',countdown_seconds:60,style:appearance('aurora')};
const song=[['Morning light fills this room\nWe gather here as one','[C] Morning light fills this room\n[F] We gather here as [C] one'],['Every voice can join the song\nHope will lead us on','[F] Every voice can join the [C] song\n[G] Hope will lead us [C] on']].map(([content,musician_text],index)=>({...newLocalSlide('text','beta-song-'+index),content,musician_text,source_song:true,label:'Morning Light • '+(index+1),style:appearance('waves')}));
const corpus=JSON.parse(await readFile('public/bibles/engwebp.json','utf8'));
const scripture=scripturePresentation(lookupScripture(corpus,'John 3:16–18')).slides.map((slide,index)=>({...slide,id:'beta-scripture-'+index,style:appearance('aurora')}));
const document=setlistDocument({...newLocalSetlist(),id:'church-beta-demo-v1',title:'Church Beta Demo — Song, Scripture & Countdown',items:[item('beta-countdown-item','Starting soon','presentations',[countdown],'animations'),item('beta-song-item','Morning Light — original demo','songs',song),item('beta-scripture-item','John 3:16–18 · WEB','presentations',scripture,'scriptures')]});
const record={key:'setlists:church-beta-demo-v1',collection:'setlists',id:'church-beta-demo-v1',revision:1,deleted:false,updatedAt:new Date().toISOString(),document};
const blob=await exportServicePackage([record],'service'),inspection=await inspectServicePackage(blob);assert.equal(inspection.records.length,1);assert.equal(inspection.media.length,0);assert.equal(inspection.records[0].document.items.length,3);
await mkdir('release',{recursive:true});await writeFile('release/Church-Beta-Demo.lucent.zip',Buffer.from(await blob.arrayBuffer()));
console.log('Created validated Church-Beta-Demo.lucent.zip: original song/chords, exact WEB verses and local animated backgrounds.');

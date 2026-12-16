import {fitSlideText,cleanImportedLyrics,proposeLyricSplit} from './slide-text-layout.js';
import {stripChordsFromLyrics,parseSongContent} from './song-import.js';

const key=text=>cleanImportedLyrics(stripChordsFromLyrics(text||'')).normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const lineKey=text=>cleanImportedLyrics(stripChordsFromLyrics(text||'')).trim();
export function songVerification(document){
 const pages=document.lyric_deck?.slides||document.sections||[];
 let playable=0,missingChords=0,layout=0,held=0;
 for(const page of pages){if(page.blank){held++;continue;}if(!page.lyrics?.trim())continue;playable++;
  if(!page.musician_text?.trim())missingChords++;
  if(!fitSlideText(page.lyrics,{font_px:document.background_style?.font_px||56}).fits||page.musician_text?.trim()&&!fitSlideText(page.musician_text,{musician:true,font_px:document.background_style?.font_px||56}).fits)layout++;
 }
 const repair=document.import_review?.repair;
 if(repair?.version===1)held=(document.import_review?.heldSlides||[]).filter(page=>!page.restored&&(page.lyrics?.trim()||/image|table|chart|embedded|no editable lyrics|hidden/i.test(page.reason||''))).length;
 const headers=repair?.uncertainHeaders||0,backgrounds=repair?.backgroundIssues||0;
 return {version:3,status:playable&&missingChords===0&&layout===0&&held===0&&!headers&&!backgrounds?'ready':'attention',playable,missingChords,layout,held,headers,backgrounds};
}
/** Match only exact lyric pages with one unique chart; never guess a chord or overwrite one. */
export function chartIndex(records,targets=records){
 const wanted=new Set(targets.flatMap(row=>(row.document.lyric_deck?.slides||[]).filter(page=>!page.blank).map(page=>key(page.lyrics))).filter(Boolean));
 if(wanted.size>20000)return new Map();
 const index=new Map();let budget=2000000;
 function add(lyrics,text){const id=key(lyrics);if(!wanted.has(id)||id.split(/\s+/).length<4||!text.trim()||text.length>2000)return;const values=index.get(id)||new Set();values.add(text);index.set(id,values);}
 for(const row of records){if(row.deleted)continue;for(const page of row.document.sections||[]){
  if(!page.musician_text?.trim()||!key(page.lyrics))continue;add(page.lyrics,page.musician_text);
  const units=alignedUnits(page.lyrics,page.musician_text);if(!units)continue;const lines=units.filter(unit=>unit.lyrics.trim());
  for(let first=0;first<lines.length;first++)for(let length=1;length<=12&&first+length<=lines.length;length++){
   if(--budget<0)return new Map();const selected=lines.slice(first,first+length),lyrics=selected.map(unit=>unit.lyrics).join('\n');
   if(lyrics.trim().split(/\s+/).length>=4)add(lyrics,selected.map(unit=>unit.musician_text).join('\n'));
  }
 }}return index;
}
function alignedUnits(lyrics,musicianText){
 const chart=musicianText.split('\n');let cursor=0;const units=[];
 for(const line of lyrics.split('\n')){
  if(!musicianText||!line.trim()){units.push({lyrics:line,musician_text:''});continue;}
  const found=chart.findIndex((value,index)=>index>=cursor&&lineKey(value)===lineKey(line));if(found<0)return null;
  units.push({lyrics:line,musician_text:chart.slice(cursor,found+1).join('\n')});cursor=found+1;
 }
 if(musicianText&&units.length&&cursor<chart.length)units[units.length-1].musician_text+='\n'+chart.slice(cursor).join('\n');return units;
}
/** Preserve authored lines and every chart character; split only at verified lyric/diagram boundaries. */
export function readablePages(lyrics,musicianText='',font=56){
 if(!lyrics.trim())return [{lyrics,musician_text:musicianText}];
 if(lyrics.length<=2000&&musicianText.length<=2000&&fitSlideText(lyrics,{font_px:font}).fits&&(!musicianText||fitSlideText(musicianText,{musician:true,font_px:font}).fits))return [{lyrics,musician_text:musicianText}];
 if(!musicianText){const pending=[lyrics],result=[];while(pending.length){if(result.length+pending.length>500)return [{lyrics,musician_text:musicianText}];const text=pending.shift();if(text.length<=2000&&fitSlideText(text,{font_px:font}).fits){result.push({lyrics:text,musician_text:''});continue;}let parts=proposeLyricSplit(text);if(!parts[1]){const letters=Array.from(text),middle=Math.floor(letters.length/2);parts=[letters.slice(0,middle).join(''),letters.slice(middle).join('')];}if(!parts[0]||!parts[1])return [{lyrics,musician_text:musicianText}];pending.unshift(...parts);}return result;}
 const units=alignedUnits(lyrics,musicianText);if(!units)return [{lyrics,musician_text:musicianText}];
 const pages=[];let words=[],rich=[];
 function fits(a,b){return a.length<=2000&&b.length<=2000&&fitSlideText(a,{font_px:font}).fits&&(!b||fitSlideText(b,{musician:true,font_px:font}).fits);}
 for(const unit of units){
  const nextWords=[...words,unit.lyrics],nextRich=unit.musician_text?[...rich,unit.musician_text]:rich;
  if(words.length&&!fits(nextWords.join('\n'),nextRich.join('\n'))){pages.push({lyrics:words.join('\n'),musician_text:rich.join('\n')});words=[];rich=[];}
  // An unaligned or single over-wide diagram remains explicitly flagged, never clipped/re-written.
  if(!fits(unit.lyrics,unit.musician_text))return [{lyrics,musician_text:musicianText}];
  words.push(unit.lyrics);if(unit.musician_text)rich.push(unit.musician_text);
 }
 if(words.length)pages.push({lyrics:words.join('\n'),musician_text:rich.join('\n')});
 return pages.length<=500?pages:[{lyrics,musician_text:musicianText}];
}
export function prepareSong(document,index=new Map(),{fitPages=true}={}){
 const next=structuredClone(document);let linked=0,split=0,recovered=0;
 if(next.import_review?.sourceChart&&!next.sections?.some(page=>page.lyrics?.trim())){
  const parsed=parseSongContent(next.import_review.sourceChart,next.title+'.txt');
  if(parsed.sections.length){const sections=parsed.sections.flatMap((section,i)=>readablePages(cleanImportedLyrics(section.lyrics),parsed.musicianSections[i].lyrics).map((page,j)=>({...section,...page,label:section.label+(j?` · continued ${j+1}`:'')})));
   if(sections.length<=500&&sections.every(page=>page.lyrics.length<=2000&&page.musician_text.length<=2000)){next.sections=sections;next.lucent_rehearsal_order='';recovered++;}}
 }
 if(next.lyric_deck){const slides=[];for(const page of next.lyric_deck.slides){
  let text=page.musician_text;if(!page.blank&&!text?.trim()){const found=index.get(key(page.lyrics));if(found?.size===1){text=[...found][0];if(text.length<=2000)linked++;else text='';}}
  const parts=fitPages&&!page.blank?readablePages(page.lyrics,text||'',next.background_style?.font_px||56):[{lyrics:page.lyrics,musician_text:text||''}];
  if(parts.length>1)split+=parts.length-1;for(const[partIndex,part]of parts.entries())slides.push({...page,...part,label:(page.label+(partIndex?` · continued ${partIndex+1}`:'')).slice(0,200)});
 }if(slides.length<=500)next.lyric_deck.slides=slides;}
 else if(fitPages){const sections=[],mapping=[];for(const section of next.sections||[]){const first=sections.length;const parts=readablePages(section.lyrics,section.musician_text||'',next.background_style?.font_px||56);split+=parts.length-1;for(const[i,part]of parts.entries())sections.push({...section,...part,label:((section.label||'Section')+(i?` · continued ${i+1}`:'')).slice(0,200)});mapping.push(Array.from({length:parts.length},(_,i)=>first+i+1));}
  if(sections.length<=500){if(next.lucent_rehearsal_order?.trim()){const order=next.lucent_rehearsal_order.split(',').map(Number);if(order.every(n=>mapping[n-1]))next.lucent_rehearsal_order=order.flatMap(n=>mapping[n-1]).join(',');}next.sections=sections;}}
 next.import_review={...next.import_review,verification:songVerification(next),preparation:{linkedChordPages:linked,additionalPages:split,recoveredCharts:recovered}};
 return {document:next,linked,split,recovered};
}

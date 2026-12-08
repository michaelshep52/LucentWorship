import {prepareSong,songVerification,readablePages} from './song-verification.js';
import {stripChordsFromLyrics,parseSongContent} from './song-import.js';
import {cleanImportedLyrics,fitSlideText} from './slide-text-layout.js';
import {backgroundFields} from './imported-backgrounds.js';
import {lyricKey,repairTitle,removeSongHeaders} from './import-headings.js';
export {lyricKey,repairTitle,sourceHeaderProof,removeSongHeaders} from './import-headings.js';
const lines=text=>text.replace(/\r\n?/g,'\n').split('\n');
/** Build a bounded exact page index, scoped to the same normalized song title. */
export function repairChartIndex(records){
 const index=new Map();let budget=2000000;
 function add(title,lyrics,chart){const key=lyricKey(lyrics);if(!key||!chart.trim()||chart.length>2000)return;const id=title+'\0'+key,values=index.get(id)||new Set();values.add(chart);index.set(id,values);}
 for(const row of records.filter(row=>!row.deleted)){const doc=row.document,title=repairTitle(doc.title);if(!title)continue;
  for(const section of doc.sections||[]){if(!section.musician_text?.trim())continue;add(title,section.lyrics,section.musician_text);
   const source=lines(section.musician_text);const units=[];let cursor=0;
   for(const line of lines(section.lyrics)){if(!line.trim())continue;const found=source.findIndex((text,i)=>i>=cursor&&lyricKey(text)===lyricKey(line));if(found<0){units.length=0;break;}units.push({lyrics:line,chart:source.slice(cursor,found+1).join('\n')});cursor=found+1;}
   for(let start=0;start<units.length;start++)for(let length=1;length<=16&&start+length<=units.length;length++){if(--budget<0)return new Map();const group=units.slice(start,start+length);add(title,group.map(item=>item.lyrics).join('\n'),group.map(item=>item.chart).join('\n'));}
  }
 }return index;
}
/** Wide charts may be reflowed only when chord positions can be anchored to the unchanged lyric line. */
export function reflowChart(lyrics,musicianText){
 if(!musicianText.trim())return null;const lyricLines=lines(lyrics).filter(line=>line.trim()),raw=lines(musicianText),result=[];let cursor=0;
 for(const lyric of lyricLines){const found=raw.findIndex((line,i)=>i>=cursor&&lyricKey(line)===lyricKey(lyric));if(found<0)return null;const body=raw[found];
  if(lyricKey(body)!==lyricKey(lyric))return null;
  const prefix=raw.slice(cursor,found).filter(line=>line.trim());cursor=found+1;
  // Non-chord diagrams, alternate lyrics and comments are ambiguous and stay for review.
  if(prefix.some(line=>stripChordsFromLyrics(line).trim()))return null;
  const plain=stripChordsFromLyrics(body);if(plain.replace(/\s+/g,' ').trim()!==lyric.replace(/\s+/g,' ').trim())return null;
  const anchors=[];let char=0;
  for(const token of body.match(/\[[^\]]+\]|[^[]/g)||[]){if(/^\[/.test(token)){if(stripChordsFromLyrics(token).trim())return null;anchors.push({at:char,chord:token});}else char+=token.length;}
  for(const line of prefix){for(const match of line.matchAll(/\S+/g)){if(stripChordsFromLyrics(match[0]).trim())return null;anchors.push({at:match.index,chord:'['+match[0]+']'});}}
  const bodyText=body.replace(/\[[^\]]+\]/g,'');if(bodyText!==lyric&&bodyText.trim()!==lyric.trim())return null;
  const offset=bodyText.length-bodyText.trimStart().length,text=bodyText.trim();for(const anchor of anchors)anchor.at=Math.max(0,Math.min(text.length,anchor.at-offset));
  if(prefix.length>1||prefix.length&&/\[[^\]]+\]/.test(body))return null;anchors.sort((a,b)=>a.at-b.at);let first=0;
  while(first<text.length){let end=Math.min(text.length,first+58);if(end<text.length){const space=text.lastIndexOf(' ',end);if(space<=first)return null;end=space;}const segment=text.slice(first,end),local=anchors.filter(anchor=>anchor.at>=first&&(anchor.at<end||end===text.length&&anchor.at===end));let rich='',at=first;
   for(const anchor of local){rich+=text.slice(at,anchor.at)+anchor.chord;at=anchor.at;}rich+=text.slice(at,end);result.push({lyrics:segment,musician_text:rich});first=end;while(text[first]===' ')first++;if(first>end&&anchors.some(anchor=>anchor.at>=end&&anchor.at<first))return null;
  }
 }
 if(raw.slice(cursor).some(line=>line.trim()))return null;
 if(lyricKey(result.map(item=>item.lyrics).join('\n'))!==lyricKey(lyrics))return null;
 return result;
}
export function repairSong(document,{source=null,index=new Map(),headers=true,fit=true,backgrounds=true}={}){
 const stripped=headers?removeSongHeaders(document,source):{document:structuredClone(document),removed:0,uncertain:0},next=stripped.document;let linked=0,reflowed=0,recovered=0,backgroundIssues=source?0:next.import_review?.repair?.backgroundIssues||0;
 if(next.import_review?.sourceChart&&!next.sections.some(page=>page.lyrics?.trim())){const original=parseSongContent(next.import_review.sourceChart,next.title+'.txt');next.sections=original.sections.map((page,i)=>({...page,lyrics:cleanImportedLyrics(page.lyrics),musician_text:original.musicianSections[i].lyrics}));recovered++;}
 if(next.lyric_deck)for(const page of next.lyric_deck.slides){if(page.blank)continue;if(!page.musician_text?.trim()){const matches=index.get(repairTitle(next.title)+'\0'+lyricKey(page.lyrics));if(matches?.size===1){page.musician_text=[...matches][0];linked++;}}
  const original=source?.slides?.find(item=>item.number===(page.source_number||Number(/^Slide (\d+)/i.exec(page.label)?.[1])));if(backgrounds&&(original?.backgroundIssue||original?.sourceBackground?.unsupported))backgroundIssues++;if(backgrounds&&original?.background_style&&!page.background_style?.background_media&&!next.background_style?.background_media)page.background_style={...backgroundFields(original.background_style),...(original.background_style.text_color?{text_color:original.background_style.text_color}:{})};
 }
 const field=next.lyric_deck?'slides':'sections',owner=next.lyric_deck||next;
 if(fit){const output=[],mapping=[];for(const page of owner[field]){const start=output.length;let parts=page.blank?[page]:readablePages(page.lyrics,page.musician_text||'',next.background_style?.font_px||56);
   if(!page.blank&&page.musician_text&&!fitSlideText(page.musician_text,{musician:true,font_px:next.background_style?.font_px||56}).fits){const reflow=reflowChart(page.lyrics,page.musician_text);if(reflow){parts=readablePages(reflow.map(unit=>unit.lyrics).join('\n'),reflow.map(unit=>unit.musician_text).join('\n'),next.background_style?.font_px||56);reflowed++;}}
   for(const[i,part]of parts.entries())output.push({...page,...part,label:((page.label||'Section')+(i?` · continued ${i+1}`:'')).slice(0,200)});mapping.push(Array.from({length:parts.length},(_,i)=>start+i+1));
  }if(output.length<=500){if(!next.lyric_deck&&next.lucent_rehearsal_order?.trim()){const order=next.lucent_rehearsal_order.split(',').map(Number);if(order.every(n=>mapping[n-1]))next.lucent_rehearsal_order=order.flatMap(n=>mapping[n-1]).join(',');}owner[field]=output;}}
 const verified=prepareSong(next,new Map(),{fitPages:false}).document;
 const held=verified.import_review?.heldSlides||[];
 // Empty intentional source cues are safe blanks, not 75 permanent music-repair failures.
 const verification=songVerification(verified);verification.held=held.filter(page=>!page.restored&&(page.lyrics?.trim()||/image|table|chart|embedded|no editable lyrics|hidden/i.test(page.reason||''))).length;verification.headers=stripped.uncertain;verification.backgrounds=backgroundIssues;verification.status=verification.playable&&!verification.missingChords&&!verification.layout&&!verification.held&&!verification.headers&&!verification.backgrounds?'ready':'attention';
 verified.import_review={...verified.import_review,verification,repair:{version:1,backgroundIssues,removedHeaders:stripped.removed,uncertainHeaders:stripped.uncertain,linkedChordPages:linked,reflowedCharts:reflowed,recoveredCharts:recovered,remaining:verification.status}};
 return {document:verified,removed:stripped.removed,uncertain:stripped.uncertain,linked,reflowed,recovered,backgrounds:verified.lyric_deck?.slides.filter(page=>page.background_style).length||0};
}

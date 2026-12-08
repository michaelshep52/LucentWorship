import {sourceHeaderProof,repairTitle,lyricKey,reflowChart} from './song-repair.js';
import {readablePages} from './song-verification.js';
import {fitSlideText} from './slide-text-layout.js';
import {normalizeAudienceStyle} from './audience-style.js';
import {localId} from './local-id.js';
/** Imported service decks contain multiple songs and readings. Remove only source-proven, known song headings. */
export function repairImportedService(document,{source=null,index=new Map(),knownTitles=new Set(),headers=true,fit=true,backgrounds=true}={}){
 const next=structuredClone(document);let removed=0,linked=0,reflowed=0,recoveredBackgrounds=0,uncertain=0,backgroundIssues=source?0:next.import_review?.repair?.backgroundIssues||0;
 for(const item of next.items){const output=[];for(const page of item.slides){const number=page.source_number||Number(/\bSlide (\d+)/i.exec(page.label)?.[1]),original=source?.slides?.find(slide=>slide.number===number),heading=original?.blocks?.[0]?.text?.trim(),known=heading&&!/\b\d{1,3}:\d/.test(heading)&&knownTitles.has(repairTitle(heading)),proof=known&&sourceHeaderProof(source,original,heading);
   let current={...page};if(!source&&headers&&current.content.includes('\n')&&knownTitles.has(repairTitle(current.content.split('\n')[0]))&&!/\b\d{1,3}:\d/.test(current.content.split('\n')[0]))uncertain++;if(number)current.source_number=number;
   if(current.type==='text'&&proof){const lines=current.content.split('\n');if(headers&&repairTitle(lines[0])===repairTitle(heading)&&lines.slice(1).some(line=>line.trim())){current.content=lines.slice(1).join('\n').replace(/^\s*\n/,'');removed++;}
    current.source_song=true;if(!current.label.startsWith(heading+' • '))current.label=(heading+' • '+current.label).slice(0,200);
    if(!current.musician_text?.trim()){const matches=index.get(repairTitle(heading)+'\0'+lyricKey(current.content));if(matches?.size===1){current.musician_text=[...matches][0];linked++;}}
   }else if(headers&&known&&repairTitle(current.content.split('\n')[0])===repairTitle(heading))uncertain++;
   if(backgrounds&&(original?.backgroundIssue||original?.sourceBackground?.unsupported))backgroundIssues++;if(backgrounds&&original?.background_style&&!next.background_style&&!current.style?.background_media){current.style=normalizeAudienceStyle({...current.style,...original.background_style});recoveredBackgrounds++;}
   let parts=[{lyrics:current.content,musician_text:current.musician_text||''}];if(fit&&current.type==='text'){parts=readablePages(current.content,current.musician_text||'',current.style?.font_px||56);if(current.musician_text&&!fitSlideText(current.musician_text,{musician:true,font_px:current.style?.font_px||56}).fits){const reflow=reflowChart(current.content,current.musician_text);if(reflow){parts=readablePages(reflow.map(p=>p.lyrics).join('\n'),reflow.map(p=>p.musician_text).join('\n'),current.style?.font_px||56);reflowed++;}}}
   for(const[i,part]of parts.entries())output.push({...current,id:i?localId():current.id,content:part.lyrics,musician_text:part.musician_text,label:(current.label+(i?` · continued ${i+1}`:'')).slice(0,200)});
  }if(output.length<=500)item.slides=output;
 }
 const pages=next.items.flatMap(item=>item.slides),held=(next.import_review?.heldSlides||[]).filter(page=>!page.restored&&(page.lyrics?.trim()||/image|table|chart|embedded|no editable lyrics|hidden/i.test(page.reason||''))).length;
 const verification={version:3,status:'ready',playable:pages.filter(page=>page.type==='text'&&page.content.trim()).length,missingChords:pages.filter(page=>page.source_song&&page.type==='text'&&!page.musician_text?.trim()).length,layout:pages.filter(page=>page.type==='text'&&(!fitSlideText(page.content,{font_px:page.style.font_px}).fits||page.musician_text&&!fitSlideText(page.musician_text,{musician:true,font_px:page.style.font_px}).fits)).length,headers:uncertain,backgrounds:backgroundIssues,held};if(!verification.playable||verification.missingChords||verification.layout||verification.headers||verification.held||verification.backgrounds)verification.status='attention';
 next.import_review={...next.import_review,verification,repair:{version:1,backgroundIssues,removedHeaders:removed,linkedChordPages:linked,reflowedCharts:reflowed,uncertainHeaders:uncertain,remaining:verification.status}};
 return {document:next,removed,uncertain,linked,reflowed,recovered:0,backgrounds:recoveredBackgrounds};
}

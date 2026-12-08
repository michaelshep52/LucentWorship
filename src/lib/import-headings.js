import {stripChordsFromLyrics} from './song-import.js';
import {cleanImportedLyrics} from './slide-text-layout.js';
export const lyricKey=text=>cleanImportedLyrics(stripChordsFromLyrics(text||'')).normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const repairTitle=title=>lyricKey((title||'').replace(/[’'`]/g,'').replace(/\s*\((?:(?:imported|takeout) copy )?\d+\)$/i,'').replace(/\s*[-–—]?\s+(?:lyrics?|chords?|chord chart|lyric deck)$/i,''));
const lines=text=>text.replace(/\r\n?/g,'\n').split('\n');
const sourceNumber=page=>page.source_number||Number(/\bSlide (\d+)/i.exec(page.label)?.[1]);
export function sourceHeaderProof(source,page,title){
 const first=page.blocks?.[0],others=page.blocks?.slice(1)||[],box=first?.box,size=source.slideSize;
 return Boolean(first&&repairTitle(first.text)===repairTitle(title)&&others.some(block=>block.text.trim())&&(first.placeholder==='title'||first.placeholder==='ctrTitle'||box&&size?.height>0&&[box.x,box.y,box.width,box.height].every(Number.isFinite)&&box.y>=0&&box.y<=size.height*.25&&box.height>0&&box.height<=size.height*.3&&others.some(block=>block.box?.y>=box.y+box.height*.6)));
}
/** Recognize an earlier text-only repair, including pages split across several cues. */
export function markSourceBodies(pages,source,content,acceptHeading){
 if(!source)return;const groups=new Map();for(const page of pages){const n=sourceNumber(page);if(!n||page.blank||page.type&&page.type!=='text')continue;const group=groups.get(n)||[];group.push(page);groups.set(n,group);}
 for(const original of source.slides||[]){const heading=original.blocks?.[0]?.text?.trim(),group=groups.get(original.number);if(!group?.length||!heading||!acceptHeading(heading)||!sourceHeaderProof(source,original,heading))continue;const body=lyricKey(original.blocks.slice(1).map(block=>block.text).join('\n'));if(body&&lyricKey(group.map(page=>page[content]).join('\n'))===body)for(const page of group)page.metadata_title_removed=true;}
}
/** Remove only repeated leading metadata or an independently positioned source title box. */
export function removeSongHeaders(document,source=null){
 const next=structuredClone(document),slides=next.lyric_deck?.slides;if(!slides)return {document:next,removed:0,uncertain:0};
 const title=repairTitle(next.title),visible=slides.filter(page=>!page.blank&&page.lyrics.trim()),matching=visible.filter(page=>repairTitle(lines(page.lyrics)[0])===title&&lines(page.lyrics).slice(1).some(line=>line.trim())),repeated=matching.length>=3&&matching.length>=visible.length*.75;
 let removed=0,uncertain=0;if(/\b\d{1,3}:\d/.test(next.title))return {document:next,removed,uncertain};
 markSourceBodies(slides,source,'lyrics',heading=>repairTitle(heading)===title);
 for(const page of slides){if(page.blank||page.metadata_title_removed===true)continue;const value=lines(page.lyrics);if(repairTitle(value[0])!==title||!value.slice(1).some(line=>line.trim()))continue;
  const original=source?.slides?.find(item=>item.number===(page.source_number||Number(/^Slide (\d+)/i.exec(page.label)?.[1])));
  const proof=original&&sourceHeaderProof(source,original,next.title);
  // A lyric can itself start with the song title. Once the source metadata is gone,
  // the unchanged source body is proof to keep that line on every later run.
  if(proof&&lyricKey(page.lyrics)===lyricKey(original.blocks.slice(1).map(block=>block.text).join('\n'))){page.metadata_title_removed=true;continue;}
  if(!source&&next.import_review?.repair?.removedHeaders>0){uncertain++;continue;}
  if(proof&&next.import_review?.repair?.removedHeaders>0&&lyricKey(page.lyrics)!==lyricKey(original.blocks.map(block=>block.text).join('\n'))){uncertain++;continue;}
  // A source single body box contradicts a guessed heading; preserve that lyric.
  const bodyOnly=original?.blocks?.length===1&&!['title','ctrTitle'].includes(original.blocks[0].placeholder);
  if(!proof&&(!repeated||bodyOnly)){uncertain++;continue;}
  const originalLyrics=page.lyrics;page.lyrics=value.slice(1).join('\n').replace(/^\s*\n/,'');page.metadata_title_removed=true;
  const chart=lines(page.musician_text||'');if(repairTitle(chart[0])===title&&lyricKey(page.musician_text)===lyricKey(originalLyrics))page.musician_text=chart.slice(1).join('\n');removed++;
 }
 return {document:next,removed,uncertain};
}

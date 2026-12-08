import {stripChordsFromLyrics} from './song-import.js';
import {cleanImportedLyrics} from './slide-text-layout.js';
export const lyricKey=text=>cleanImportedLyrics(stripChordsFromLyrics(text||'')).normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const repairTitle=title=>lyricKey((title||'').replace(/[’'`]/g,'').replace(/\s*\((?:(?:imported|takeout) copy )?\d+\)$/i,'').replace(/\s*[-–—]?\s+(?:lyrics?|chords?|chord chart|lyric deck)$/i,''));
const lines=text=>text.replace(/\r\n?/g,'\n').split('\n');
export function sourceHeaderProof(source,page,title){
 const first=page.blocks?.[0],others=page.blocks?.slice(1)||[],box=first?.box,size=source.slideSize;
 return Boolean(first&&repairTitle(first.text)===repairTitle(title)&&others.some(block=>block.text.trim())&&(first.placeholder==='title'||first.placeholder==='ctrTitle'||box&&size?.height>0&&[box.x,box.y,box.width,box.height].every(Number.isFinite)&&box.y>=0&&box.y<=size.height*.25&&box.height>0&&box.height<=size.height*.3&&others.some(block=>block.box?.y>=box.y+box.height*.6)));
}
/** Remove only repeated leading metadata or an independently positioned source title box. */
export function removeSongHeaders(document,source=null){
 const next=structuredClone(document),slides=next.lyric_deck?.slides;if(!slides)return {document:next,removed:0,uncertain:0};
 const title=repairTitle(next.title),visible=slides.filter(page=>!page.blank&&page.lyrics.trim()),matching=visible.filter(page=>repairTitle(lines(page.lyrics)[0])===title&&lines(page.lyrics).slice(1).some(line=>line.trim())),repeated=matching.length>=3&&matching.length>=visible.length*.75;
 let removed=0,uncertain=0;if(/\b\d{1,3}:\d/.test(next.title))return {document:next,removed,uncertain};
 for(const page of slides){if(page.blank)continue;const value=lines(page.lyrics);if(repairTitle(value[0])!==title||!value.slice(1).some(line=>line.trim()))continue;
  const original=source?.slides?.find(item=>item.number===(page.source_number||Number(/^Slide (\d+)/i.exec(page.label)?.[1])));
  const proof=original&&sourceHeaderProof(source,original,next.title);
  // A source single body box contradicts a guessed heading; preserve that lyric.
  const bodyOnly=original?.blocks?.length===1&&!['title','ctrTitle'].includes(original.blocks[0].placeholder);
  if(!proof&&(!repeated||bodyOnly)){uncertain++;continue;}
  page.lyrics=value.slice(1).join('\n').replace(/^\s*\n/,'');
  const chart=lines(page.musician_text||'');if(repairTitle(chart[0])===title)page.musician_text=chart.slice(1).join('\n');removed++;
 }
 return {document:next,removed,uncertain};
}

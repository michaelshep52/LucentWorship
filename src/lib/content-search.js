/** Search saved songs, scriptures, animations and services by title, artist and words on their slides. */
const cache=new WeakMap();
export function normalizeSearch(value){return String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’'`]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();}
function parts(document){
 const title=normalizeSearch(document?.title),extra=[document?.artist,document?.author,document?.ccli,document?.copyright].filter(value=>typeof value==='string');
 const lines=[];
 for(const section of Array.isArray(document?.sections)?document.sections:[])if(typeof section?.lyrics==='string')lines.push(section.lyrics);
 for(const slide of Array.isArray(document?.lyric_deck?.slides)?document.lyric_deck.slides:[])if(typeof slide?.lyrics==='string')lines.push(slide.lyrics);
 for(const slide of Array.isArray(document?.slides)?document.slides:[])if(typeof slide?.content==='string')lines.push(slide.content);
 for(const item of Array.isArray(document?.items)?document.items:[])if(typeof item?.title==='string')lines.push(item.title);
 const text=lines.join('\n').slice(0,200000);
 return {title,body:normalizeSearch(extra.join(' ')+' '+text),text};
}
function indexed(document){if(!document||typeof document!=='object')return {title:'',body:'',text:''};let value=cache.get(document);if(!value){value=parts(document);cache.set(document,value);}return value;}
/** 0 = no match, 3 = title starts with the search, 2 = title contains every word, 1 = lyrics or slide text contains every word. */
export function searchScore(document,query){
 const q=normalizeSearch(query);if(!q)return 1;
 const words=q.split(' '),{title,body}=indexed(document);
 if(title.startsWith(q))return 3;
 if(words.every(word=>title.includes(word)))return 2;
 if(words.every(word=>body.includes(word)||title.includes(word)))return 1;
 return 0;
}
/** The first line of lyrics or slide text containing the search, for showing why something matched. */
export function searchSnippet(document,query){
 const words=normalizeSearch(query).split(' ').filter(Boolean);if(!words.length)return '';
 const line=indexed(document).text.split('\n').find(value=>{const n=normalizeSearch(value);return words.some(word=>n.includes(word));});
 return line?line.trim().slice(0,90):'';
}
/** Rows in best-match order; rows that do not match are left out. */
export function rankBySearch(rows,query,documentOf=row=>row.document){
 if(!normalizeSearch(query))return rows;
 return rows.map((row,index)=>({row,index,score:searchScore(documentOf(row),query)})).filter(item=>item.score>0).sort((a,b)=>b.score-a.score||a.index-b.index).map(item=>item.row);
}

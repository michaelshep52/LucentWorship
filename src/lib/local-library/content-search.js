import {contentLabel} from './content-sections.js';
export const CONTENT_PAGE_SIZE=30;
const normalize=value=>typeof value==='string'?value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase():'';
/** Build once per library snapshot; querying never parses slides or renders the full library. */
export function indexContentSources(sources){return sources.filter(source=>!source.row.deleted).map(source=>{const doc=source.row.document;return {...source,key:source.collection+':'+source.row.id,label:contentLabel(source.collection,doc),title:normalize(doc.title),text:normalize([doc.title,doc.artist,doc.author,...(Array.isArray(doc.sections)?doc.sections:[]).map(section=>section?.lyrics),...(Array.isArray(doc.slides)?doc.slides:[]).map(slide=>slide?.content)].filter(Boolean).join('\n'))};});}
export function searchContentSources(index,{query='',filter='All',sort='recent'}={}){
 const terms=normalize(query.slice(0,200)).trim().split(/\s+/u).filter(Boolean);
 return index.filter(source=>(filter==='All'||source.label===filter)&&terms.every(term=>source.text.includes(term))).sort((a,b)=>{
  if(terms.length){const phrase=terms.join(' '),rank=source=>source.title===phrase?0:source.title.startsWith(phrase)?1:terms.every(term=>source.title.includes(term))?2:3;const difference=rank(a)-rank(b);if(difference)return difference;}
  if(sort==='recent'){const difference=(Date.parse(b.row.updatedAt)||0)-(Date.parse(a.row.updatedAt)||0);if(difference)return difference;}
  return a.title.localeCompare(b.title)||a.key.localeCompare(b.key);
 });
}

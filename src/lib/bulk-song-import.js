import {importedTitleKey} from './local-library/song-export-import.js';
export const MAX_BULK_FILES=1000;
export function bulkTitleKey(title){return importedTitleKey(title.replace(/(?:\s*[-_–—]\s*|\s+|\s*\()(?:lyrics?|chords?|chord chart|lyric deck)\)?$/i,''));}
export function importedSourceMatches(rows,sha256){if(!sha256)return [];return rows.filter(row=>Array.isArray(row.document.import_sources)&&row.document.import_sources.some(source=>source?.sha256===sha256));}
export function importedSourceMatch(rows,sha256){const matches=importedSourceMatches(rows,sha256);return matches.length===1?matches[0]:null;}
/** Suggestions never mutate a song. Duplicate bytes count once; ambiguous groups are never paired. */
export function bulkPairSuggestions(entries){const groups=new Map();for(const entry of entries){if(!entry.title||!entry.sha256||entry.duplicateOf||['error','pending','skipped','scanning'].includes(entry.status))continue;const key=bulkTitleKey(entry.title);if(!key)continue;const group=groups.get(key)||[];if(!group.some(item=>item.sha256===entry.sha256))group.push(entry);groups.set(key,group);}const pairs=[],ambiguous=[];for(const[key,group]of groups){const charts=group.filter(entry=>entry.kind==='chart'),decks=group.filter(entry=>entry.kind==='deck');if(charts.length===1&&decks.length===1)pairs.push({id:charts[0].id+':'+decks[0].id+':'+charts[0].sha256+':'+decks[0].sha256,key,chart:charts[0],deck:decks[0]});else if(charts.length&&decks.length)ambiguous.push({key,entries:group});}
 // A chart is titled by its first line and a deck by its file name, so the same song can miss above.
 // Files left over are matched once more by file name alone; only a unique chart + deck is paired.
 const used=new Set([...pairs.flatMap(pair=>[pair.chart.id,pair.deck.id]),...ambiguous.flatMap(group=>group.entries.map(entry=>entry.id))]),named=new Map();
 for(const group of groups.values())for(const entry of group){if(used.has(entry.id)||!entry.name)continue;const key=bulkTitleKey(entry.name.replace(/\.[^.]+$/,''));if(!key)continue;named.set(key,[...(named.get(key)||[]),entry]);}
 for(const[key,group]of named){const charts=group.filter(entry=>entry.kind==='chart'),decks=group.filter(entry=>entry.kind==='deck');if(charts.length===1&&decks.length===1)pairs.push({id:charts[0].id+':'+decks[0].id+':'+charts[0].sha256+':'+decks[0].sha256,key,chart:charts[0],deck:decks[0]});}
 return{pairs,ambiguous};}

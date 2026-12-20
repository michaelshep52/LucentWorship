import {bibleBook,BIBLE_BOOKS} from './bible-books.js';
import {paginateLyrics} from './presentation-slides.js';
import {newLibraryPresentation,newLocalSlide,presentationDocument,snapshotSetlistItem} from './local-library/service-documents.js';
import {localId} from './local-id.js';
export const BIBLE_PATH='/bibles/engwebp.json';
export const MAX_PASSAGE_VERSES=200;
export function lookupScripture(corpus,input){
 if(!corpus||corpus.format!=='lucent-offline-bible'||corpus.version!==1||corpus.translation?.id!=='WEBP'||corpus.bookCount!==66)throw Error('Offline Bible text is missing or unsupported. Repair the local app files and prepare offline launch again.');
 if(typeof input!=='string'||input.length>160)throw Error('Use a reference like John 3:16, John 3:16–18 or Psalm 23.');
 const match=/^(.+?)\s*(\d{1,3})(?:\s*:\s*(\d{1,3})(?:\s*[-–—]\s*(?:(\d{1,3})\s*:\s*)?(\d{1,3}))?)?$/.exec(input.trim());if(!match)throw Error('Use a reference like John 3:16, John 3:16–18 or Psalm 23.');
 const book=bibleBook(match[1]);if(!book)throw Error('That book name was not found. Use its full name or a common abbreviation, such as John or Jn.');const chapters=corpus.books?.[book.id],chapter=Number(match[2]),firstVerse=match[3]?Number(match[3]):1,endChapter=match[4]?Number(match[4]):chapter;if(!Array.isArray(chapters)||!chapters[chapter-1]||!chapters[endChapter-1])throw Error(`${book.name} has ${chapters?.length||0} chapters. Check the reference.`);const lastVerse=match[5]?Number(match[5]):match[3]?firstVerse:chapters[chapter-1].length;if(firstVerse<1||lastVerse<1||chapters[chapter-1][firstVerse-1]===undefined||chapters[endChapter-1][lastVerse-1]===undefined)throw Error('That verse does not exist in the bundled translation. Check the chapter and verse numbers.');if(endChapter<chapter||endChapter===chapter&&lastVerse<firstVerse)throw Error('The end of a passage must come after its beginning.');
 const verses=[];for(let c=chapter;c<=endChapter;c++){const lines=chapters[c-1];for(let v=c===chapter?firstVerse:1;v<=(c===endChapter?lastVerse:lines.length);v++){if(verses.length>=MAX_PASSAGE_VERSES)throw Error(`Choose at most ${MAX_PASSAGE_VERSES} verses at a time. Split a longer passage into smaller selections.`);if(typeof lines[v-1]!=='string')throw Error('This offline Bible file is incomplete. Repair the app files.');if(!lines[v-1])throw Error(`${book.name} ${c}:${v} is omitted in this edition. Choose another passage; Lucent will not invent missing verse text.`);verses.push({book:book.id,chapter:c,verse:v,reference:`${book.name} ${c}:${v}`,text:lines[v-1]});}}
 const reference=!match[3]?`${book.name} ${chapter}`:`${book.name} ${chapter}:${firstVerse}`+(endChapter!==chapter?`–${endChapter}:${lastVerse}`:lastVerse!==firstVerse?`–${lastVerse}`:'');return {reference,translation:corpus.translation,verses};
}
export function scripturePresentation(passage){
 if(!passage?.verses?.length||passage.verses.length>MAX_PASSAGE_VERSES||passage.translation?.id!=='WEBP')throw Error('Look up a passage before creating its slides.');const slides=[];for(const verse of passage.verses){const pages=paginateLyrics(verse.text);for(const [index,text]of pages.entries())slides.push({...newLocalSlide(),content:`${text}\n\n${verse.reference} · WEB`,label:`${verse.reference}${pages.length>1?` · ${index+1}/${pages.length}`:''}`,scripture:{translation:'WEBP',reference:verse.reference,text:verse.text,page:index+1,pages:pages.length}});}return presentationDocument({...newLibraryPresentation('scriptures'),title:(passage.reference+' · WEB').slice(0,200),scripture:{translation:'WEBP',reference:passage.reference,source:passage.translation.publisherPage},slides});
}
export function detachedScriptureItem(document){return {...snapshotSetlistItem('presentations',{id:localId(),revision:1,document}),detached:true};}
let biblePromise;
export function loadOfflineBible(){if(!biblePromise)biblePromise=fetch(BIBLE_PATH,{credentials:'omit',redirect:'error'}).then(async response=>{if(!response.ok)throw Error('Bundled Bible files are missing. Start the local app server and prepare offline launch again.');const bytes=await response.arrayBuffer();if(bytes.byteLength>8*1024*1024)throw Error('Unexpected offline Bible size. Repair the app files.');const data=JSON.parse(new TextDecoder().decode(bytes));if(data.verseCount!==31103||data.chapterCount!==1189||BIBLE_BOOKS.some(book=>!Array.isArray(data.books?.[book.id])))throw Error('Bundled Bible text is incomplete. Repair the local app files.');return data;}).catch(error=>{biblePromise=null;throw Error(error.message||'Could not open the bundled Bible. Restore local app files and prepare offline launch again.');});return biblePromise;}
/** True when the text reads like a reference (a book name and chapter) rather than words to search for. */
export function looksLikeReference(input){return typeof input==='string'&&/^\s*(?:[1-3]\s*)?[\p{L}][\p{L}. ]*\s*\d{1,3}(?:\s*:\s*\d{1,3}(?:\s*[-–—]\s*(?:\d{1,3}\s*:\s*)?\d{1,3})?)?\s*$/u.test(input);}
/** Find verses containing every word typed, best phrase matches first. Words are matched loosely (case, accents and punctuation ignored). */
export function searchScripture(corpus,input,{limit=60}={}){
 if(!corpus||corpus.format!=='lucent-offline-bible')throw Error('Offline Bible text is missing or unsupported. Repair the local app files and prepare offline launch again.');
 const clean=value=>value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’'`]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const query=clean(String(input||'')).slice(0,160),words=query.split(' ').filter(word=>word.length>1||/\d/.test(word));
 if(!words.length)throw Error('Type a reference like John 3:16, or two or more words to search for.');
 const phrase=[],loose=[];let total=0;
 for(const book of BIBLE_BOOKS){const chapters=corpus.books?.[book.id]||[];for(let c=0;c<chapters.length;c++)for(let v=0;v<chapters[c].length;v++){const text=chapters[c][v];if(!text)continue;const n=clean(text);if(!words.every(word=>n.includes(word)))continue;total++;const hit={book:book.id,chapter:c+1,verse:v+1,reference:`${book.name} ${c+1}:${v+1}`,text};if(n.includes(query))phrase.push(hit);else loose.push(hit);}}
 return {total,verses:[...phrase,...loose].slice(0,limit)};
}

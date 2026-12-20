/** Convert song files from other worship programs into Lucent's chord chart text:
 * a "Title:" line, section headings such as "Verse 1", and chords written inline as [G].
 * Supported: CCLI SongSelect (.usr), OpenLyrics (.xml, used by OpenLP and others), OpenSong,
 * ProPresenter 6 (.pro6) and the slide text of ProPresenter 7 (.pro). Nothing is uploaded.
 */
const SECTION_LETTERS={v:'Verse',c:'Chorus',b:'Bridge',p:'Pre-chorus',t:'Tag',i:'Intro',e:'Outro',o:'Verse'};
const KNOWN_SECTION=/^(verse|chorus|bridge|tag|intro|outro|interlude|pre-?chorus)\b\s*(\d{0,3})/i;

function decodeEntities(text){return text.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi,(match,code)=>{const lower=code.toLowerCase();if(lower==='amp')return '&';if(lower==='lt')return '<';if(lower==='gt')return '>';if(lower==='quot')return '"';if(lower==='apos')return "'";const value=lower.startsWith('#x')?parseInt(lower.slice(2),16):parseInt(lower.slice(1),10);return Number.isInteger(value)&&value>0&&value<0x110000?String.fromCodePoint(value):'';});}
function tagText(xml,name){const match=new RegExp(`<(?:[\\w-]+:)?${name}\\b[^>]*>([\\s\\S]*?)</(?:[\\w-]+:)?${name}>`,'i').exec(xml);return match?decodeEntities(match[1].replace(/<[^>]+>/g,'')).trim():'';}
function sectionName(label,index){const known=KNOWN_SECTION.exec(label.trim());if(known){const base=known[1].toLowerCase().replace(/^prechorus$/,'pre-chorus').replace(/^pre chorus$/,'pre-chorus');return base[0].toUpperCase()+base.slice(1)+(known[2]?` ${known[2]}`:'');}return `Verse ${index}`;}
function chart(title,sections,extra=[]){const lines=[`Title: ${title.replace(/\s+/g,' ').trim().slice(0,200)||'Imported song'}`,...extra];for(const section of sections){const text=section.lines.map(line=>line.replace(/\s+$/,'')).join('\n').replace(/^\n+|\n+$/g,'');if(!text.trim())continue;lines.push('',section.name,text);}return lines.join('\n');}
const fileTitle=name=>name.replace(/\.[^.]+$/,'').replace(/[_]+/g,' ').replace(/\s+/g,' ').trim();

/** CCLI SongSelect .usr: INI style, sections split by /t and lines by /n. */
function fromSongSelect(text,name){
 if(!/^\s*\[File\]/i.test(text)&&!/^\s*Title=/im.test(text))return null;
 const field=key=>{const match=new RegExp(`^${key}=(.*)$`,'im').exec(text);return match?match[1].trim():'';};
 const words=field('Words');if(!words)return null;
 const names=field('Fields').split('/t'),bodies=words.split('/t');
 const sections=bodies.map((body,index)=>({name:sectionName(names[index]||'',index+1),lines:body.split('/n').map(line=>line.trim())}));
 const author=field('Author');
 return chart(field('Title')||fileTitle(name),sections,author?[`Artist: ${author.replace(/\|/g,', ')}`]:[]);
}

/** OpenLyrics XML (OpenLP, Worship Leader, many others). Chords are <chord name="G"/> or <chord root="G" structure=".."/>. */
function fromOpenLyrics(text,name){
 if(!/<song\b[^>]*openlyrics/i.test(text)&&!/<song\b[\s\S]*<lyrics>[\s\S]*<verse\b/i.test(text))return null;
 const title=tagText(text,'title')||fileTitle(name),author=tagText(text,'author');
 const sections=[];let index=0;
 for(const match of text.matchAll(/<verse\b([^>]*)>([\s\S]*?)<\/verse>/gi)){
  index++;const label=/name="([^"]*)"/i.exec(match[1])?.[1]||'';
  const letter=label[0]?.toLowerCase(),number=label.slice(1).replace(/[^0-9]/g,'');
  const heading=SECTION_LETTERS[letter]?`${SECTION_LETTERS[letter]}${number?` ${number}`:''}`:sectionName(label,index);
  const body=match[2].replace(/<comment>[\s\S]*?<\/comment>/gi,'').replace(/<chord\b([^>]*)\/?>(?:<\/chord>)?/gi,(m,attributes)=>{const chordName=/name="([^"]+)"/i.exec(attributes)?.[1]||[/root="([^"]+)"/i.exec(attributes)?.[1],/structure="([^"]+)"/i.exec(attributes)?.[1]&&''].filter(Boolean).join('');return chordName?`[${chordName}]`:'';}).replace(/<br\s*\/?>/gi,'\n').replace(/<\/lines>\s*<lines[^>]*>/gi,'\n').replace(/<[^>]+>/g,'');
  sections.push({name:heading,lines:decodeEntities(body).split('\n').map(line=>line.trim())});
 }
 if(!sections.length)return null;
 return chart(title,sections,author?[`Artist: ${author}`]:[]);
}

/** OpenSong: <song><title/><lyrics>[V1] lines; "." lines hold chords above the next lyric line. */
function fromOpenSong(text,name){
 if(!/<song\b/i.test(text)||!/<lyrics\b/i.test(text)||/<verse\b/i.test(text))return null;
 const title=tagText(text,'title')||fileTitle(name),author=tagText(text,'author'),lyrics=decodeEntities((/<lyrics\b[^>]*>([\s\S]*?)<\/lyrics>/i.exec(text)?.[1]||'').replace(/<[^>]+>/g,''));
 const sections=[];let current=null,count=0;
 for(const raw of lyrics.replace(/\r/g,'').split('\n')){
  const marker=/^\s*\[([A-Za-z]+)\s*(\d*)\]\s*$/.exec(raw);
  if(marker){count++;const letter=marker[1][0].toLowerCase();current={name:SECTION_LETTERS[letter]?`${SECTION_LETTERS[letter]}${marker[2]?` ${marker[2]}`:''}`:sectionName(marker[1],count),lines:[]};sections.push(current);continue;}
  if(/^\s*;/.test(raw))continue;
  if(!current){current={name:'Verse 1',lines:[]};sections.push(current);count++;}
  if(raw.startsWith('.'))current.lines.push(raw.slice(1));
  else current.lines.push(raw.replace(/^ /,'').replace(/\|\|?/g,' ').replace(/_/g,''));
 }
 if(!sections.some(section=>section.lines.some(line=>line.trim())))return null;
 return chart(title,sections,author?[`Artist: ${author}`]:[]);
}

function base64Text(value){try{const binary=atob(value.replace(/\s+/g,''));const bytes=Uint8Array.from(binary,ch=>ch.charCodeAt(0));return new TextDecoder('utf-8').decode(bytes);}catch{return '';}}

/** Plain text from RTF: paragraphs and line breaks kept, formatting dropped. */
export function rtfToText(rtf){
 let out='',depth=0;const skip=[];let i=0,skipping=false;const uc=[1];
 while(i<rtf.length){
  const ch=rtf[i];
  if(ch==='{'){depth++;skip.push(skipping);uc.push(uc[uc.length-1]);i++;if(rtf.startsWith('\\*',i))skipping=true;continue;}
  if(ch==='}'){depth--;skipping=skip.pop()||false;uc.pop();i++;continue;}
  if(ch==='\\'){
   const next=rtf[i+1];
   if(next==='\\'||next==='{'||next==='}'){if(!skipping)out+=next;i+=2;continue;}
   if(next==="'"){const hex=rtf.slice(i+2,i+4);if(!skipping)out+=String.fromCharCode(parseInt(hex,16));i+=4;continue;}
   if(next==='\n'||next==='\r'){if(!skipping)out+='\n';i+=2;continue;}
   const word=/^\\([a-zA-Z]+)(-?\d+)? ?/.exec(rtf.slice(i,i+40));
   if(!word){i+=2;continue;}
   const name=word[1],arg=word[2];i+=word[0].length;
   if(['fonttbl','colortbl','stylesheet','info','pict','expandedcolortbl','listtable','listoverridetable','generator'].includes(name))skipping=true;
   else if(!skipping){if(name==='par'||name==='line')out+='\n';else if(name==='tab')out+='\t';else if(name==='uc')uc[uc.length-1]=Number(arg)||0;else if(name==='u'&&arg){let code=Number(arg);if(code<0)code+=65536;out+=String.fromCharCode(code);let left=uc[uc.length-1];while(left>0&&i<rtf.length){if(rtf[i]==='\\'&&rtf[i+1]==="'")i+=4;else i++;left--;}}else if(name==='emdash')out+='—';else if(name==='endash')out+='–';else if(name==='lquote')out+='‘';else if(name==='rquote')out+='’';else if(name==='ldblquote')out+='“';else if(name==='rdblquote')out+='”';}
   continue;
  }
  if(ch==='\r'||ch==='\n'){i++;continue;}
  if(!skipping&&depth>0)out+=ch;
  i++;
 }
 return out.replace(/\u0000/g,'').replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
}

/** ProPresenter 6 (.pro6) and 5 (.pro5): XML with slide groups and base64 text. */
function fromProPresenter6(text,name){
 if(!/<RVPresentationDocument\b/i.test(text))return null;
 const title=(/CCLISongTitle="([^"]*)"/i.exec(text)?.[1]&&decodeEntities(/CCLISongTitle="([^"]*)"/i.exec(text)[1]))||fileTitle(name),artist=decodeEntities(/CCLIAuthor="([^"]*)"/i.exec(text)?.[1]||'');
 const sections=[];let index=0;
 const groups=[...text.matchAll(/<RVSlideGrouping\b([^>]*)>([\s\S]*?)<\/RVSlideGrouping>/gi)];
 for(const group of groups.length?groups:[[text,'',text]]){
  index++;const label=decodeEntities(/name="([^"]*)"/i.exec(group[1])?.[1]||'');
  const slides=[];
  for(const slide of group[2].matchAll(/<RVDisplaySlide\b[\s\S]*?<\/RVDisplaySlide>/gi)){
   const plain=/rvXMLIvarName="PlainText"[^>]*>([^<]*)</i.exec(slide[0])?.[1]||/PlainText="([^"]*)"/i.exec(slide[0])?.[1];
   const rtf=/rvXMLIvarName="RTFData"[^>]*>([^<]*)</i.exec(slide[0])?.[1]||/RTFData="([^"]*)"/i.exec(slide[0])?.[1];
   const value=plain?base64Text(plain):rtf?rtfToText(base64Text(rtf)):'';
   if(value.trim())slides.push(value.trim());
  }
  if(slides.length)sections.push({name:sectionName(label,index),lines:slides.join('\n').split('\n')});
 }
 if(!sections.length)return null;
 return chart(title,sections,artist?[`Artist: ${artist}`]:[]);
}

/** ProPresenter 7 (.pro) stores slides in a binary format with each slide's text as RTF. */
function fromProPresenter7(bytes,name){
 const latin=new TextDecoder('latin1').decode(bytes),slides=[];let from=0;
 while(slides.length<500){const start=latin.indexOf('{\\rtf1',from);if(start<0)break;let depth=0,end=start;for(;end<latin.length;end++){if(latin[end]==='\\'){end++;continue;}if(latin[end]==='{')depth++;else if(latin[end]==='}'&&--depth===0)break;}if(depth!==0)break;const raw=latin.slice(start,end+1),text=rtfToText(new TextDecoder('utf-8').decode(Uint8Array.from(raw,ch=>ch.charCodeAt(0))));if(text.trim()&&!slides.includes(text.trim()))slides.push(text.trim());from=end+1;}
 if(!slides.length)return null;
 return chart(fileTitle(name),slides.map((slide,index)=>({name:`Verse ${index+1}`,lines:slide.split('\n')})));
}

const textOf=bytes=>{try{const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);return text.includes('\0')?null:text.replace(/^\uFEFF/,'');}catch{return null;}};

/** Returns {text, format, warning} for a song file from another program, or null when the file is plain text or ChordPro. */
export function convertSongFile(name,bytes){
 const extension=(/\.([^.]+)$/.exec(name)?.[1]||'').toLowerCase(),text=textOf(bytes);
 if(extension==='pro'){if(text!==null&&!/\{\\rtf1/.test(text))return null;const converted=fromProPresenter7(bytes,name);if(!converted)throw Error('This ProPresenter file has no slide text Lucent can read. Export the song from ProPresenter as text, or re-save it.');return {text:converted,format:'ProPresenter 7',warning:'Converted from ProPresenter 7. Slide groups were not carried over, so each slide is a verse; rename sections if needed.'};}
 if(text===null)throw Error('This file is not a song format Lucent can read.');
 /** @type {{convert:(text:string,name:string)=>string|null,format:string}[]} */
 const attempts=extension==='usr'?[{convert:fromSongSelect,format:'SongSelect'}]:extension==='pro6'||extension==='pro5'?[{convert:fromProPresenter6,format:'ProPresenter 6'}]:extension==='xml'||extension===''?[{convert:fromOpenLyrics,format:'OpenLyrics'},{convert:fromOpenSong,format:'OpenSong'},{convert:fromProPresenter6,format:'ProPresenter 6'}]:[];
 for(const{convert,format}of attempts){const converted=convert(text,name);if(converted)return {text:converted,format,warning:`Converted from ${format}. Check section names and chords.`};}
 if(attempts.length)throw Error(`This ${extension||'file'} is not a song file Lucent recognizes (SongSelect, OpenLyrics, OpenSong or ProPresenter).`);
 return null;
}
export const OTHER_SONG_EXTENSIONS=['usr','xml','pro6','pro5'];

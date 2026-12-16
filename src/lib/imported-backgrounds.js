import {removeSongHeaders,repairTitle} from './import-headings.js';
import {importLocalMedia} from './local-media.js';
import {normalizeAudienceStyle} from './audience-style.js';
export const BACKGROUND_FIELDS=['background_color','background_media','background_motion','background_palette','background_pan'];
export function backgroundFields(style){const safe=normalizeAudienceStyle(style);return Object.fromEntries(BACKGROUND_FIELDS.filter(key=>safe[key]!==undefined).map(key=>[key,safe[key]]));}
/** Own the bounded image bytes before any document is saved. Invalid assets keep a precise recovery note. */
export async function ownImportedBackgrounds(result,{cleanHeadings=true}={}){
 if(result.kind!=='deck')return result;
 const assets=new Map(),failures=[];
 for(const asset of result.backgroundAssets||[]){try{const file=new File([asset.bytes],asset.part.split('/').at(-1),{type:asset.type}),ref=await importLocalMedia(file);assets.set(asset.part,ref);}catch(error){failures.push({part:asset.part,message:error.message});}}
 const textFor=hex=>{const parts=hex.slice(1).match(/../g).map(value=>parseInt(value,16)/255);return parts.reduce((sum,value,i)=>sum+value*[.2126,.7152,.0722][i],0)>.55?'#111827':'#ffffff';};
 const slides=result.slides.map(slide=>{const source=slide.sourceBackground,ref=assets.get(source?.asset);return {...slide,...(ref?{background_style:{background_media:ref,background_pan:true,background_motion:'none'}}:source?.color?{background_style:{background_color:source.color,text_color:textFor(source.color)}}:{}),...(source?.unsupported||source?.asset&&!ref?{backgroundIssue:'The original background could not be safely recovered; choose a Lucent background or import the original image.'}:{})};});
 const headerFix=cleanHeadings?removeSongHeaders({title:result.title,lyric_deck:{slides:slides.map(page=>({...page,blank:page.decision!=='include'}))}},result):{document:{lyric_deck:{slides}},removed:0};
 const cleaned=slides.map((page,index)=>({...page,lyrics:headerFix.document.lyric_deck.slides[index].lyrics,...(headerFix.document.lyric_deck.slides[index].metadata_title_removed?{metadata_title_removed:true}:{}),blocks:page.blocks.map((block,i)=>({...block,...(page.lyrics!==headerFix.document.lyric_deck.slides[index].lyrics&&i===0&&repairTitle(block.text)===repairTitle(result.title)?{selected:false}:{})}))}));
 const {backgroundAssets:_assets,...metadata}=result;return {...metadata,slides:cleaned,backgroundFailures:failures,...(headerFix.removed?{warnings:[...metadata.warnings,`${headerFix.removed} repeated title headings were excluded from audience lyrics; source text boxes remain available in the import preview.`]}:{})};
}

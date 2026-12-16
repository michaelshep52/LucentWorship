import {readOfficeArchive} from './office-archive.js';
import {xml} from './office-song-import-core.js';
const P='http://schemas.openxmlformats.org/presentationml/2006/main',A='http://schemas.openxmlformats.org/drawingml/2006/main',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships',REL='http://schemas.openxmlformats.org/package/2006/relationships';
const all=(node,ns,name)=>Array.from(node?.getElementsByTagNameNS(ns,name)||[]),first=(node,ns,name)=>all(node,ns,name)[0];
function internalTarget(part,target){
 if(typeof target!=='string'||target.length>300||/[\\:%?#\x00-\x1f]/.test(target))return null;
 const parts=target.startsWith('/')?[]:part.split('/').slice(0,-1);for(const bit of target.split('/')){if(!bit||bit==='.')continue;if(bit==='..'){if(!parts.length)return null;parts.pop();}else parts.push(bit);}const result=parts.join('/');
 return /^ppt\/(?:slides\/slide\d+\.xml|slideLayouts\/slideLayout\d+\.xml|slideMasters\/slideMaster\d+\.xml|theme\/theme\d+\.xml|media\/[^/]{1,220}\.(?:png|jpe?g|gif|webp))$/i.test(result)?result:null;
}
function mime(bytes){if(bytes?.length>8&&[137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n))return'image/png';if(bytes?.[0]===255&&bytes?.[1]===216&&bytes?.[2]===255)return'image/jpeg';const s=new TextDecoder().decode(bytes?.slice(0,12));if(/^GIF8[79]a/.test(s))return'image/gif';if(s?.startsWith('RIFF')&&s.slice(8)==='WEBP')return'image/webp';return null;}
/** Embedded raster backgrounds only. No relationship can cause a fetch or executable content. */
export function recoverOfficeVisuals(bytes,result){
 if(result.kind!=='deck')return result;
 const {contents}=readOfficeArchive(bytes,name=>/^ppt\/(?:presentation\.xml|_rels\/presentation\.xml\.rels|(?:slides|slideLayouts|slideMasters|theme)\/(?:_rels\/)?[^/]+\.(?:xml|rels))$/.test(name)?true:/^ppt\/media\/[^/]+\.(?:png|jpe?g|gif|webp)$/i.test(name)?'bytes':false);
 const parsed=new Map(),assets=new Map(),get=part=>{if(!contents[part]||typeof contents[part]!=='string')return null;if(!parsed.has(part))parsed.set(part,xml(contents[part],part));return parsed.get(part);};
 function relations(part){const bits=part.split('/'),base=bits.pop(),file=[...bits,'_rels',base+'.rels'].join('/'),doc=get(file);return all(doc,REL,'Relationship').filter(rel=>rel.getAttribute('TargetMode')!=='External').map(rel=>({id:rel.getAttribute('Id'),type:(rel.getAttribute('Type')||'').split('/').at(-1),target:internalTarget(part,rel.getAttribute('Target'))})).filter(rel=>rel.target);}
 function image(part,id){const rel=relations(part).find(rel=>rel.id===id&&rel.type==='image'),data=rel&&contents[rel.target];if(!(data instanceof Uint8Array))return null;const type=mime(data);if(!type)return null;assets.set(rel.target,{part:rel.target,type,bytes:data});return {asset:rel.target};}
 function color(fill,part){const rgb=first(fill,A,'srgbClr')?.getAttribute('val');if(/^[a-f\d]{6}$/i.test(rgb||''))return{color:'#'+rgb};const scheme=first(fill,A,'schemeClr')?.getAttribute('val');if(!scheme)return null;const master=relations(part).find(rel=>rel.type==='slideMaster')?.target||part,theme=relations(master).find(rel=>rel.type==='theme')?.target,colors=first(get(theme),A,'clrScheme'),entry=colors&&Array.from(colors.childNodes).find(node=>node.localName===scheme);const hex=first(entry,A,'srgbClr')?.getAttribute('val')||first(entry,A,'sysClr')?.getAttribute('lastClr');return /^[a-f\d]{6}$/i.test(hex||'')?{color:'#'+hex}:null;}
 function background(part,depth=0){if(depth>3)return null;const doc=get(part);if(!doc)return null;const own=first(doc,P,'bg');if(own){if(all(own,A,'srcRect').some(node=>Array.from(node.attributes).some(attr=>Number(attr.value)!==0)))return {unsupported:true};const embed=first(own,A,'blip')?.getAttributeNS(R,'embed');if(embed)return image(part,embed)||{unsupported:true};const fill=first(own,A,'solidFill');if(fill)return color(fill,part)||{unsupported:true};return {unsupported:true};}
  const tree=first(doc,P,'spTree'),children=Array.from(tree?.childNodes||[]).filter(node=>node.nodeType===1),pictures=children.filter(node=>node.namespaceURI===P&&node.localName==='pic');
  // Only an uncropped full-frame picture behind every text box is a background.
  for(const pic of pictures){if(children.slice(0,children.indexOf(pic)).some(node=>node.localName==='sp'||node.localName==='grpSp'))continue;if(first(pic,A,'srcRect')||all(pic,A,'xfrm').some(node=>node.getAttribute('rot')||node.getAttribute('flipH')==='1'||node.getAttribute('flipV')==='1'))continue;
   const props=first(pic,P,'cNvPr');if(['1','true'].includes(props?.getAttribute('hidden')))continue;const transform=first(pic,A,'xfrm'),off=first(transform,A,'off'),ext=first(transform,A,'ext'),box=[Number(off?.getAttribute('x')),Number(off?.getAttribute('y')),Number(ext?.getAttribute('cx')),Number(ext?.getAttribute('cy'))],{width,height}=result.slideSize||{};
   if(width>0&&height>0&&box.every(Number.isFinite)&&Math.abs(box[0])<=width*.01&&Math.abs(box[1])<=height*.01&&Math.abs(box[2]-width)<=width*.02&&Math.abs(box[3]-height)<=height*.02){if(first(pic,A,'videoFile')||all(pic,'http://schemas.microsoft.com/office/powerpoint/2010/main','media').length)return {unsupported:true};const embed=first(pic,A,'blip')?.getAttributeNS(R,'embed');if(embed)return image(part,embed)||{unsupported:true};}
  }
  const parent=relations(part).find(rel=>['slideLayout','slideMaster'].includes(rel.type));return parent?background(parent.target,depth+1):null;
 }
 const presentation=get('ppt/presentation.xml'),rels=relations('ppt/presentation.xml'),ordered=all(presentation,P,'sldId').map(id=>rels.find(rel=>rel.type==='slide'&&rel.id===id.getAttributeNS(R,'id'))?.target);
 const slides=result.slides.map((slide,index)=>({...slide,sourcePart:ordered[index],sourceBackground:ordered[index]?background(ordered[index]):null}));
 return {...result,slides,backgroundAssets:[...assets.values()]};
}

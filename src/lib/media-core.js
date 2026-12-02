export const MAX_MEDIA_BYTES=100*1024*1024;
export const MEDIA_CHUNK_BYTES=384*1024;
export const MEDIA_TYPES={'image/png':'image','image/jpeg':'image','image/webp':'image','image/gif':'image','video/mp4':'video','video/webm':'video'};
export function mediaReference(value){
 if(!value||typeof value!=='object'||!/^[a-f0-9]{64}$/.test(value.id)||MEDIA_TYPES[value.type]!==value.kind||!['image','video'].includes(value.kind)||!Number.isSafeInteger(value.size)||value.size<1||value.size>MAX_MEDIA_BYTES||typeof value.name!=='string'||value.name.length>255)throw new Error('Unsupported local background. Use a PNG/JPEG/WebP/GIF image or MP4/WebM video up to 100 MiB.');
 return {id:value.id,type:value.type,kind:value.kind,size:value.size,name:value.name};
}
export function mediaReferences(value){const found=new Map();const visit=(node,depth=0)=>{if(depth>500)throw new Error('Service nesting is too deep.');if(!node||typeof node!=='object')return;if(node.background_media){const ref=mediaReference(node.background_media),previous=found.get(ref.id);if(previous&&(previous.size!==ref.size||previous.type!==ref.type))throw new Error('Service has conflicting media references.');found.set(ref.id,ref);}for(const [key,child]of Object.entries(node))if(key!=='background_media')visit(child,depth+1);};visit(value);return [...found.values()];}
// Portable SHA-256 for integrity, including HTTP LAN browsers without Web Crypto.
const K=new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
const rotate=(v,n)=>(v>>>n)|(v<<(32-n));
function* sha256Steps(bytes){
 const state=new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]),words=new Uint32Array(64),length=bytes.length,total=Math.ceil((length+9)/64)*64;
 const byte=index=>index<length?bytes[index]:index===length?128:index>=total-8?Math.floor((length*8)/2**((total-1-index)*8))&255:0;
 for(let offset=0;offset<total;offset+=64){for(let i=0;i<16;i++){const at=offset+i*4;words[i]=(byte(at)<<24)|(byte(at+1)<<16)|(byte(at+2)<<8)|byte(at+3);}for(let i=16;i<64;i++){const a=words[i-15],b=words[i-2];words[i]=(words[i-16]+(rotate(a,7)^rotate(a,18)^(a>>>3))+words[i-7]+(rotate(b,17)^rotate(b,19)^(b>>>10)))>>>0;}let[a,b,c,d,e,f,g,h]=state;for(let i=0;i<64;i++){const t1=(h+(rotate(e,6)^rotate(e,11)^rotate(e,25))+((e&f)^(~e&g))+K[i]+words[i])>>>0,t2=((rotate(a,2)^rotate(a,13)^rotate(a,22))+((a&b)^(a&c)^(b&c)))>>>0;h=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;}[a,b,c,d,e,f,g,h].forEach((v,i)=>{state[i]=(state[i]+v)>>>0;});if(offset&&offset%1048576===0)yield offset;}
 return [...state].map(v=>v.toString(16).padStart(8,'0')).join('');
}

export function sha256(bytes){const steps=sha256Steps(bytes);let result;do{result=steps.next();}while(!result.done);return result.value;}
export async function hashMedia(bytes){if(globalThis.crypto?.subtle){const digest=await crypto.subtle.digest('SHA-256',new Uint8Array(bytes).buffer);return [...new Uint8Array(digest)].map(value=>value.toString(16).padStart(2,'0')).join('');}const steps=sha256Steps(bytes);let result;do{result=steps.next();if(!result.done)await new Promise(resolve=>setTimeout(resolve,0));}while(!result.done);return result.value;}

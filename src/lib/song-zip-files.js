import {inflateSync} from 'fflate';
import {crc32} from './office-archive.js';

const SONG_FILE=/\.(docx|pptx|txt|cho|chordpro|crd|pro|usr|xml|pro6|pro5)$/i;
const MAX_ENTRY_BYTES=20*1024*1024,MAX_DIRECTORY_BYTES=32*1024*1024,MAX_ENTRIES=100000;
const read=async(blob,start,length)=>new Uint8Array(await blob.slice(start,start+length).arrayBuffer());
const view=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
const u64=(data,offset)=>{const value=data.getBigUint64(offset,true);if(value>BigInt(Number.MAX_SAFE_INTEGER))throw Error('This ZIP is too large to read.');return Number(value);};

/** List the song exports inside a downloaded folder ZIP (for example a Google Drive download) without
 * expanding it. Only the directory is read here; each returned file inflates its own bytes on demand,
 * so a large ZIP never sits in memory. Nothing is uploaded.
 * @param {Blob} blob @param {{skip?:number,limit?:number}} options
 */
export async function songFilesFromZip(blob,{skip=0,limit=Infinity}={}){
 const bad=()=>Error('This ZIP could not be read. Download it again, or unzip it and choose the files inside.');
 if(blob.size<22)throw bad();
 const tailStart=Math.max(0,blob.size-65557-20),tail=await read(blob,tailStart,blob.size-tailStart),data=view(tail);
 let end=tail.length-22;while(end>=0&&data.getUint32(end,true)!==0x06054b50)end--;
 if(end<0)throw bad();
 let count=data.getUint16(end+10,true),size=data.getUint32(end+12,true),start=data.getUint32(end+16,true);
 if(count===0xffff||size===0xffffffff||start===0xffffffff){
  if(end<20||data.getUint32(end-20,true)!==0x07064b50)throw bad();
  const record=view(await read(blob,u64(data,end-12),56));if(record.byteLength<56||record.getUint32(0,true)!==0x06064b50)throw bad();
  count=u64(record,32);size=u64(record,40);start=u64(record,48);
 }
 if(count>MAX_ENTRIES||size>MAX_DIRECTORY_BYTES||start+size>blob.size)throw Error('This ZIP has too many files to read at once. Unzip it and choose the song files inside.');
 const directory=await read(blob,start,size),entry=view(directory),decoder=new TextDecoder('utf-8'),found=[];let offset=0,ignored=0;
 for(let index=0;index<count;index++){
  if(offset+46>directory.length||entry.getUint32(offset,true)!==0x02014b50)throw bad();
  const flags=entry.getUint16(offset+8,true),method=entry.getUint16(offset+10,true),crc=entry.getUint32(offset+16,true),nameLength=entry.getUint16(offset+28,true),extraLength=entry.getUint16(offset+30,true),commentLength=entry.getUint16(offset+32,true);
  let compressed=entry.getUint32(offset+20,true),original=entry.getUint32(offset+24,true),local=entry.getUint32(offset+42,true);
  const next=offset+46+nameLength+extraLength+commentLength;if(next>directory.length)throw bad();
  const path=decoder.decode(directory.subarray(offset+46,offset+46+nameLength));
  for(let extra=offset+46+nameLength;extra+4<=next-commentLength;){const id=entry.getUint16(extra,true),length=entry.getUint16(extra+2,true);if(id===1){let at=extra+4;if(original===0xffffffff){original=u64(entry,at);at+=8;}if(compressed===0xffffffff){compressed=u64(entry,at);at+=8;}if(local===0xffffffff)local=u64(entry,at);}extra+=4+length;}
  offset=next;
  const name=path.split('/').pop();
  if(!name||path.endsWith('/'))continue;
  if(!SONG_FILE.test(name)||/^(?:\._|~\$)/.test(name)||path.split('/').includes('__MACOSX')||flags&1||![0,8].includes(method)){ignored++;continue;}
  found.push({name:name.slice(0,255),path,size:original,compressed,local,method,crc});
 }
 const files=found.slice(skip,skip+limit).map(item=>({name:item.name,path:item.path,size:item.size,async arrayBuffer(){
  if(item.size>MAX_ENTRY_BYTES)throw Error('Choose an export no larger than 20 MiB.');
  const header=view(await read(blob,item.local,30));if(header.byteLength<30||header.getUint32(0,true)!==0x04034b50)throw bad();
  const input=await read(blob,item.local+30+header.getUint16(26,true)+header.getUint16(28,true),item.compressed);
  let output;try{output=item.method===0?input:inflateSync(input,{out:new Uint8Array(item.size)});}catch{throw Error(`${item.name} is damaged inside the ZIP. Download it again.`);}
  if(output.length!==item.size||crc32(output)!==item.crc)throw Error(`${item.name} is damaged inside the ZIP. Download it again.`);
  return output.buffer.slice(output.byteOffset,output.byteOffset+output.byteLength);
 }}));
 return {files,total:found.length,ignored};
}

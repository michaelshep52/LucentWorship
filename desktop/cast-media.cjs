const {readFile,writeFile,rename,unlink,mkdir}=require('node:fs/promises');
const path=require('node:path');
const {initialization,fragment}=require('./cast-mp4.cjs');
function createMediaWriter(directory,{onError=()=>{},clock=()=>Date.now()}={}){
 let description=null,pending=[],sequence=0,segments=[],lastTimestamp=-1,lastPacket=0,chain=Promise.resolve(),closed=false,lastKeyTime=-1,queued=0;
 const atomic=async(name,data)=>{const temporary=path.join(directory,name+'.tmp');await writeFile(temporary,data,{mode:0o600});await rename(temporary,path.join(directory,name));};
 const write=task=>{if(++queued>4)throw Error('Native video storage is too slow.');chain=chain.then(()=>closed?undefined:task()).catch(error=>{onError(error.message);throw error;}).finally(()=>{queued--;});chain.catch(()=>{});};
 function flush(endTime){if(!pending.length)return;const samples=pending;pending=[];for(let i=0;i<samples.length;i++){const next=i+1<samples.length?samples[i+1].time:endTime;samples[i].duration=Math.min(90000,Math.max(1,next-samples[i].time));}const duration=samples.reduce((n,s)=>n+s.duration,0)/90000,name=`segment-${++sequence}.m4s`,data=fragment(sequence,samples);write(async()=>{
   await atomic(name,data);segments.push({name,duration,sequence});const removed=segments.splice(0,Math.max(0,segments.length-12));
   const playlist=['#EXTM3U','#EXT-X-VERSION:7','#EXT-X-TARGETDURATION:'+Math.max(1,Math.ceil(Math.max(...segments.map(s=>s.duration)))),'#EXT-X-MEDIA-SEQUENCE:'+segments[0].sequence,'#EXT-X-INDEPENDENT-SEGMENTS','#EXT-X-MAP:URI="init.mp4"',...segments.flatMap(s=>['#EXTINF:'+s.duration.toFixed(6)+',',s.name]),''].join('\n');await atomic('live.m3u8',playlist);for(const segment of removed)await unlink(path.join(directory,segment.name)).catch(()=>{});
  });}
 function packet(value){if(closed)return;if(!value||typeof value!=='object')throw Error('Invalid encoder packet.');
  if(value.type==='error')throw Error(String(value.message||'Native video encoding failed.').slice(0,200));
  if(value.type==='ready')return;
  if(value.type==='config'){if(!(value.avcC instanceof Uint8Array)||value.avcC.byteLength>65536)throw Error('Invalid encoder configuration.');const bytes=Buffer.from(value.avcC);if(description&&!description.equals(bytes))throw Error('Video configuration changed during casting.');if(!description){description=bytes;const init=initialization(bytes);write(async()=>{await mkdir(directory,{recursive:true,mode:0o700});await atomic('init.mp4',init);});}return;}
  if(value.type!=='sample'||!description||!Number.isSafeInteger(value.timestamp)||value.timestamp<0||value.timestamp<=lastTimestamp||typeof value.key!=='boolean')throw Error('Invalid encoded video timestamp or configuration.');
  if(!(value.bytes instanceof Uint8Array)||value.bytes.byteLength>4*1024*1024)throw Error('Invalid encoder sample.');const data=Buffer.from(value.bytes);if(!data.length||data.length>4*1024*1024)throw Error('Encoded video exceeds its bound.');
  const time=Math.round(value.timestamp*0.09);if(pending.length&&value.key)flush(time);
  if(!pending.length&&!value.key)return;
  if(value.key)lastKeyTime=value.timestamp;if(value.timestamp-lastKeyTime>2000000||pending.length>=40)throw Error('The video encoder stopped producing independently decodable frames.');
  pending.push({data,key:value.key,time});lastTimestamp=value.timestamp;lastPacket=clock();
 }
 return {packet,ready:()=>segments.length>=3,lastPacket:()=>lastPacket,settled:()=>chain,close:async()=>{closed=true;pending=[];await chain.catch(()=>{});}};
}
function mediaHandler(streams,{clock=()=>Date.now()}={}){return async(req,res,url)=>{
 const match=/^\/cast\/([a-f0-9]{64})\/(init\.mp4|live\.m3u8|segment-\d{1,12}\.m4s)$/.exec(url.pathname),stream=match&&streams.get(match[1]),peer=(req.socket.remoteAddress||'').replace(/^::ffff:/,'');
 if(!stream||!stream.peers.has(peer)||url.search||!['GET','HEAD','OPTIONS'].includes(req.method)){res.writeHead(404).end();return true;}
 for(const [key,value]of Object.entries({'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, HEAD, OPTIONS','Access-Control-Allow-Headers':'Range','Access-Control-Expose-Headers':'Content-Length, Content-Range, Accept-Ranges','Access-Control-Allow-Private-Network':'true','Cross-Origin-Resource-Policy':'cross-origin','Cache-Control':'no-store'}))res.setHeader(key,value);
 if(req.method==='OPTIONS'){res.writeHead(204).end();return true;}
 try{
  const data=await readFile(path.join(stream.directory,match[2]));if(!data.length||data.length>8*1024*1024)throw Error('Invalid stream file.');let start=0,end=data.length-1,status=200;
  if(req.headers.range){const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);if(!range){res.writeHead(416).end();return true;}start=Number(range[1]);end=range[2]?Number(range[2]):end;if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start<0||end>=data.length){res.writeHead(416,{'Content-Range':'bytes */'+data.length}).end();return true;}status=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${data.length}`);}
  stream.lastFetch.set(peer,clock());res.writeHead(status,{'Content-Type':match[2].endsWith('.m3u8')?'application/vnd.apple.mpegurl':'video/mp4','Content-Length':end-start+1,'Accept-Ranges':'bytes'}).end(req.method==='HEAD'?undefined:data.subarray(start,end+1));
 }catch{res.writeHead(404).end();}return true;
};}
module.exports={createMediaWriter,mediaHandler};

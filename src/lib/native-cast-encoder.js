/** Available only in the dedicated, sandboxed native-video receiver window. */
export async function startNativeCastEncoder(bridge,signal){
 const config=/** @type {VideoEncoderConfig} */({codec:'avc1.42001f',width:1280,height:720,bitrate:1600000,framerate:10,latencyMode:'realtime',hardwareAcceleration:'prefer-software',avc:{format:'avc'}});
 let closed=false,encoder,unsubscribe,lastKey=-Infinity;
 const fail=message=>{if(closed)return;closed=true;unsubscribe?.();if(encoder&&encoder.state!=='closed')encoder.close();bridge.packet({type:'error',message});};
 try{
  if(typeof VideoEncoder==='undefined'||!(await VideoEncoder.isConfigSupported(config)).supported)throw Error('This runtime cannot encode H.264. Install the supported Windows build and required media features.');
  if(signal?.aborted)return()=>{};
  encoder=new VideoEncoder({output:(chunk,metadata)=>{
   if(closed)return;
   const bytes=new Uint8Array(chunk.byteLength);chunk.copyTo(bytes);
   if(metadata.decoderConfig?.description){const raw=metadata.decoderConfig.description;const avcC=ArrayBuffer.isView(raw)?new Uint8Array(raw.buffer,raw.byteOffset,raw.byteLength):new Uint8Array(/** @type {ArrayBuffer} */(raw));bridge.packet({type:'config',avcC});}
   bridge.packet({type:'sample',timestamp:chunk.timestamp,key:chunk.type==='key',bytes});
  },error:error=>fail(error.message||'The native video encoder failed.')});
  encoder.configure(config);
  unsubscribe=bridge.frames((bytes,timestamp)=>{
   if(closed||encoder.state!=='configured'||encoder.encodeQueueSize>2)return;
   if(!(bytes instanceof Uint8Array)||bytes.byteLength!==1280*720*4||!Number.isSafeInteger(timestamp))return;
   let frame;
   try{frame=new VideoFrame(bytes,{format:'BGRA',codedWidth:1280,codedHeight:720,timestamp});const keyFrame=timestamp-lastKey>=500000;encoder.encode(frame,{keyFrame});if(keyFrame)lastKey=timestamp;}
   catch(error){fail(error.message||'A video frame could not be encoded.');}finally{frame?.close();}
  });
  bridge.packet({type:'ready'});
 }catch(error){fail(error.message||'Native video preparation failed.');}
 const stop=()=>{if(closed)return;closed=true;unsubscribe?.();if(encoder&&encoder.state!=='closed')encoder.close();};signal?.addEventListener('abort',stop,{once:true});return stop;
}

import {getLocalMedia} from './local-media.js';
/** Native outputs use a scoped IPC relay and a separate storage partition. Browsers keep their local channel. */
export function createAudienceChannel(session){
 const desktop=window['lucentDesktop'],api=desktop?.audience;if(!api)return new BroadcastChannel(`lucent-audience-${session}`);
 let closed=false,latest=null,owned=null;const channel={onmessage:null,postMessage(message){latest=message;api.post(session,message).catch(()=>{if(!closed&&channel.onmessage)channel.onmessage({data:{version:1,session,type:'media-error',error:'Audience connection failed. Reopen the audience window.'}});});},close(){closed=true;owned=null;off();offMedia?.();}};
 const off=api.listen(session,message=>{if(!closed)channel.onmessage?.({data:message});});
 const offMedia=desktop.isAudienceReceiver?null:api.onMediaRequest(session,async request=>{try{const ref=latest?.type==='state'&&!latest.blank&&latest.style?.background_media;if(!ref||ref.id!==request.reference?.id||!Number.isSafeInteger(request.offset)||request.offset<0||request.offset>=ref.size)throw Error('Background changed.');if(owned?.id!==ref.id){const result=await getLocalMedia(ref);owned={id:ref.id,blob:result.blob};}const bytes=await owned.blob.slice(request.offset,request.offset+384*1024).arrayBuffer();if(!closed)await api.replyMedia(request.requestId,{bytes});}catch{if(!closed)await api.replyMedia(request.requestId,{error:'Current audience background is unavailable.'}).catch(()=>{});}});
 return channel;
}

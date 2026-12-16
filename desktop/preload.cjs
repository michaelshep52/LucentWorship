const {contextBridge,ipcRenderer}=require('electron');
const boundedAudienceMessage=message=>{if(!message||typeof message!=='object'||Array.isArray(message)||JSON.stringify(message).length>16384)throw Error('Audience message exceeds the safe size limit.');return message;};
const boundedMediaReply=result=>{if(result?.bytes&&result.bytes.byteLength>384*1024)throw Error('Audience media chunk is too large.');return result;};
contextBridge.exposeInMainWorld('lucentDesktop',{
  isAudienceReceiver:process.argv.includes('--lucent-audience-output'),
  audience:{open:session=>ipcRenderer.invoke('lucent:audience-open',session),onWindowState:(session,callback)=>{const listener=(_event,value)=>{if(value?.session===session&&typeof value.closed==='boolean')callback(value.closed);};ipcRenderer.on('lucent:audience-window-state',listener);return()=>ipcRenderer.removeListener('lucent:audience-window-state',listener);},post:(session,message)=>ipcRenderer.invoke('lucent:audience-post',{session,message:boundedAudienceMessage(message)}),listen:(session,callback)=>{const listener=(_event,message)=>{if(message?.session===session)callback(message);};ipcRenderer.on('lucent:audience-deliver',listener);return()=>ipcRenderer.removeListener('lucent:audience-deliver',listener);},onMediaRequest:(session,callback)=>{const listener=(_event,request)=>{if(request?.session===session)callback(request);};ipcRenderer.on('lucent:audience-media-request',listener);return()=>ipcRenderer.removeListener('lucent:audience-media-request',listener);},replyMedia:(requestId,result)=>ipcRenderer.invoke('lucent:audience-media-reply',{requestId,result:boundedMediaReply(result)}),mediaChunk:(session,id,offset)=>ipcRenderer.invoke('lucent:audience-media',{session,id,offset})},
  isVideoEncoder:process.argv.includes('--lucent-video-encoder'),
  nativeCast:(operation,args)=>ipcRenderer.invoke('lucent:native-cast',{operation,args}),
  castEncoder:process.argv.includes('--lucent-cast-encoder')?{frames:callback=>{const listener=(_event,bytes,timestamp)=>callback(new Uint8Array(bytes),timestamp);ipcRenderer.on('lucent:cast-frame',listener);return()=>ipcRenderer.removeListener('lucent:cast-frame',listener);},packet:value=>ipcRenderer.send('lucent:cast-packet',value)}:null,
  nativeAirPlay:(operation,args)=>ipcRenderer.invoke('lucent:native-airplay',{operation,args}),
  savePhoneCertificate:kind=>ipcRenderer.invoke('lucent:save-phone-certificate',kind),
  deviceAccess:(operation,args)=>ipcRenderer.invoke('lucent:device-access',{operation,args}),
  updates:(operation,args)=>ipcRenderer.invoke('lucent:updates',{operation,args}),
  displaySetup:(operation,args)=>ipcRenderer.invoke('lucent:display-setup',{operation,args}),
  assistantRequest:(operation,args)=>ipcRenderer.invoke('lucent:assistant',{operation,args}),
  hubRequest:(url,token,operation,args)=>ipcRenderer.invoke('lucent:hub-request',{url,token,operation,args}),
  enableHub:options=>ipcRenderer.invoke('lucent:enable-hub',options),
  disableHub:()=>ipcRenderer.invoke('lucent:disable-hub'),
  rememberPhoneAccess:value=>ipcRenderer.invoke('lucent:remember-phone-access',value),
  systemDisplays:()=>ipcRenderer.invoke('lucent:system-displays'),
  openBrowserDisplay:url=>ipcRenderer.invoke('lucent:open-browser-display',url),
  offlineStatus:()=>ipcRenderer.invoke('lucent:offline-status'),
  networkStatus:()=>ipcRenderer.invoke('lucent:network-status'),
  openTV:(url,name)=>ipcRenderer.invoke('lucent:open-tv',{url,name}),
  displays:()=>ipcRenderer.invoke('lucent:displays'),
  placeDisplay:(name,id)=>ipcRenderer.invoke('lucent:place-display',{name,id}),
});

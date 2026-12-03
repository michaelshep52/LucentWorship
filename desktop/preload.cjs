const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('lucentDesktop',{
  updates:(operation,args)=>ipcRenderer.invoke('lucent:updates',{operation,args}),
  displaySetup:(operation,args)=>ipcRenderer.invoke('lucent:display-setup',{operation,args}),
  assistantRequest:(operation,args)=>ipcRenderer.invoke('lucent:assistant',{operation,args}),
  hubRequest:(url,token,operation,args)=>ipcRenderer.invoke('lucent:hub-request',{url,token,operation,args}),
  enableHub:options=>ipcRenderer.invoke('lucent:enable-hub',options),
  disableHub:()=>ipcRenderer.invoke('lucent:disable-hub'),
  rememberPhoneAccess:value=>ipcRenderer.invoke('lucent:remember-phone-access',value),
  openBrowserDisplay:url=>ipcRenderer.invoke('lucent:open-browser-display',url),
  offlineStatus:()=>ipcRenderer.invoke('lucent:offline-status'),
  networkStatus:()=>ipcRenderer.invoke('lucent:network-status'),
  openTV:(url,name)=>ipcRenderer.invoke('lucent:open-tv',{url,name}),
  displays:()=>ipcRenderer.invoke('lucent:displays'),
  placeDisplay:(name,id)=>ipcRenderer.invoke('lucent:place-display',{name,id}),
});

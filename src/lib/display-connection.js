/** Keep automatically managed links aligned with the chosen LAN adapter. */
export function selectLocalNetwork(networks, previous='') {
 const candidates=Array.isArray(networks)?networks.filter(network=>typeof network?.url==='string'):[];
 return candidates.find(network=>network.url===previous)?.url||candidates.find(network=>network.kind==='lan')?.url||candidates[0]?.url||'';
}
export function displayConnectionCounts(viewers, role, elapsedMs=0) {
 const elapsed=Number.isFinite(elapsedMs)?Math.max(0,elapsedMs):Infinity;
 const recent=(Array.isArray(viewers)?viewers:[]).filter(viewer=>viewer?.role===role&&Number.isFinite(viewer.ageMs)&&viewer.ageMs>=0&&viewer.ageMs+elapsed<2000);
 return {ready:recent.filter(viewer=>viewer.ready&&viewer.visible&&viewer.current).length,waiting:recent.filter(viewer=>!viewer.ready||!viewer.visible||!viewer.current).length};
}
/** The hub counts real native routes separately from its hidden video encoders. */
export function presenterDisplayConnections(viewers, nativeDisplays, role, elapsedMs=0) {
 const elapsed=Number.isFinite(elapsedMs)?Math.max(0,elapsedMs):Infinity;
 const browser=displayConnectionCounts(viewers,role,elapsed),seen=new Set();
 const outputs=(Array.isArray(nativeDisplays?.outputs)?nativeDisplays.outputs:[]).slice(0,6).filter(output=>{
  if(nativeDisplays.available!==true||!['airplay','chromecast'].includes(output?.transport)||!Number.isInteger(output.display)||output.display<1||output.display>3||output.role!==(output.display===3?'aux':'audience')||output.role!==role)return false;
  const id=output.transport+':'+output.display;if(seen.has(id))return false;seen.add(id);return true;
 });
 const connected=outputs.filter(output=>elapsed<2000&&output.connected===true&&output.state==='playing'&&Number.isFinite(output.ageMs)&&output.ageMs>=0&&output.ageMs+elapsed<5000).length;
 return {ready:browser.ready+connected,waiting:browser.waiting+outputs.length-connected,browserReady:browser.ready,nativeReady:connected,nativeWaiting:outputs.length-connected,fresh:elapsed<2000&&nativeDisplays?.unavailable!==true};
}

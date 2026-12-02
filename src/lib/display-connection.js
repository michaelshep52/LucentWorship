/** Keep automatically managed links aligned with the chosen LAN adapter. */
export function selectLocalNetwork(networks, previous='') {
 const candidates=Array.isArray(networks)?networks.filter(network=>typeof network?.url==='string'):[];
 return candidates.find(network=>network.url===previous)?.url||candidates.find(network=>network.kind==='lan')?.url||candidates[0]?.url||'';
}
export function displayConnectionCounts(viewers, role) {
 const recent=(viewers||[]).filter(viewer=>viewer.role===role&&viewer.ageMs<2000);
 return {ready:recent.filter(viewer=>viewer.ready&&viewer.visible&&viewer.current).length,waiting:recent.filter(viewer=>!viewer.ready||!viewer.visible||!viewer.current).length};
}

// Native encoders are not receivers. Only fresh per-output transport evidence
// enters the operator's connection count; capabilities and device IDs stay local.
const states=new Set(['preparing','choosing','connecting','authenticating','loading','waiting','playing','stalled','disconnected','failed']);
function readNativeDisplayStatus(provider){
 if(typeof provider!=='function')return {available:false,outputs:[]};
 try{
  const sources=provider(),outputs=[];let available=false;
  for(const transport of ['airplay','chromecast']){
   const source=sources?.[transport];if(source?.supported!==true)continue;available=true;
   if(!Array.isArray(source.outputs))continue;
   const seen=new Set();
   for(const value of source.outputs.slice(0,3)){
    if(!Number.isInteger(value?.display)||value.display<1||value.display>3||seen.has(value.display)||!states.has(value.state))continue;
    seen.add(value.display);
    const ageMs=Number.isFinite(value.statusAgeMs)&&value.statusAgeMs>=0?value.statusAgeMs:null;
    const progressing=transport==='airplay'?value.active===true&&value.playbackReady===true&&Number.isFinite(value.progressAgeMs)&&value.progressAgeMs>=0&&value.progressAgeMs<=8000:value.fetching===true;
    const connected=source.state==='ready'&&value.state==='playing'&&ageMs!==null&&ageMs<5000&&progressing;
    outputs.push({transport,display:value.display,role:value.display===3?'aux':'audience',state:value.state,connected,ageMs,buffered:true});
   }
  }
  return {available,outputs};
 }catch{return {available:false,outputs:[],unavailable:true};}
}
module.exports={readNativeDisplayStatus};

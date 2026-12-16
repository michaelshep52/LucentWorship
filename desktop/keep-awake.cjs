// A sleeping host drops every wireless display and the phone connection. Hold
// the display awake only while a service could be on screen, and release it
// as soon as nothing is live or connected.
function createKeepAwake({blocker,isNeeded,interval=5000}){
 let id=null;
 const release=()=>{if(id===null)return;try{blocker.stop(id);}catch{}id=null;};
 const check=()=>{let needed=false;try{needed=isNeeded()===true;}catch{}if(needed&&id===null){try{id=blocker.start('prevent-display-sleep');}catch{id=null;}}else if(!needed)release();};
 const timer=setInterval(check,interval);timer.unref?.();check();
 return {active:()=>id!==null,check,stop(){clearInterval(timer);release();}};
}
module.exports={createKeepAwake};

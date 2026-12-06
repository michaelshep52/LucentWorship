import {unpackBoundedArchive} from './service-archive-core.js';
/** Browser archive decompression is isolated and terminable; Node tests use the bounded pure parser. */
export async function unpackServiceArchive(bytes){
 if(typeof window==='undefined')return unpackBoundedArchive(bytes);
 if(typeof Worker==='undefined')throw Error('This browser cannot inspect service packages safely. Update the browser or use the desktop app.');
 return new Promise((resolve,reject)=>{let worker,timer;const done=(error,result)=>{clearTimeout(timer);worker?.terminate();error?reject(error):resolve(result);};try{worker=new Worker(new URL('./service-archive-worker.js',import.meta.url),{type:'module'});worker.onmessage=event=>event.data?.ok?done(null,event.data.contents):done(Error(event.data?.error||'Package could not be inspected.'));worker.onerror=()=>done(Error('Package inspection failed. Your saved library was not changed.'));timer=setTimeout(()=>done(Error('This package took too long to inspect. Use a smaller service package; your saved library was not changed.')),30000);worker.postMessage(bytes,[bytes.buffer]);}catch{done(Error('Package inspection could not start safely. Update the app or browser and retry.'));}});
}

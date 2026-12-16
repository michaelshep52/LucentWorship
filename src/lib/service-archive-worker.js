import {unpackBoundedArchive} from './service-archive-core.js';
self.onmessage=event=>{try{const contents=unpackBoundedArchive(event.data),buffers=[...new Set(Object.values(contents).map(bytes=>bytes.buffer))];self.postMessage({ok:true,contents},buffers);}catch(error){self.postMessage({ok:false,error:error.message||'Package could not be read safely.'});}};

// Test-only adapter. Never contacts Supabase or changes production data.
const initial={id:'synthetic-builder',title:'Synthetic active builder',status:'draft',slides:[{id:'synthetic-slide',type:'text',content:'Synthetic builder lyric',background_color:'#000000'}]};
window.builderFixture={writes:[],pending:[],saved:structuredClone(initial),finish(index,failed=false){const job=this.pending[index];if(failed)job.reject(new Error('Synthetic uncertain save'));else{this.saved=structuredClone(this.writes[index]);job.resolve(this.saved);}}};
export const Presentation={filter:async()=>[structuredClone(initial)],update:async(_id,snapshot)=>{window.builderFixture.writes.push(structuredClone(snapshot));return new Promise((resolve,reject)=>window.builderFixture.pending.push({resolve,reject}));}};
export const Song={list:async()=>[]};
export const ScriptureBookmark={list:async()=>[]};
export const MediaAsset={list:async()=>[],filter:async()=>[]};
export const getErrorMessage=error=>error.message;
export const uploadFile=async()=>{throw new Error('Uploads disabled in synthetic fixture');};

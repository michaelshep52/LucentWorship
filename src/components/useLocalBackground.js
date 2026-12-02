import {useEffect,useState} from 'react';
import {fetchMedia} from '../lib/local-media';
const urls=new Map();
function acquire(ref){let item=urls.get(ref.id);if(!item){item={refs:0,promise:null};item.promise=fetchMedia(ref).then(record=>({url:URL.createObjectURL(record.blob),record})).catch(error=>{if(urls.get(ref.id)===item)urls.delete(ref.id);throw error;});urls.set(ref.id,item);}item.refs++;return {promise:item.promise,release:()=>{item.refs--;if(item.refs===0)item.promise.then(({url})=>setTimeout(()=>{if(item.refs===0){URL.revokeObjectURL(url);if(urls.get(ref.id)===item)urls.delete(ref.id);}},0)).catch(()=>{});}};}
export default function useLocalBackground(reference){const [state,setState]=useState({id:null,url:'',error:'',loading:false}),[revision,setRevision]=useState(0);
 useEffect(()=>{const changed=event=>{if(event.detail?.id===reference?.id)setRevision(value=>value+1);};window.addEventListener('lucent-media-committed',changed);return()=>window.removeEventListener('lucent-media-committed',changed);},[reference?.id]);
 useEffect(()=>{if(!reference){setState({id:null,url:'',error:'',loading:false});return;}let valid=true;setState({id:reference.id,url:'',error:'',loading:true});const entry=acquire(reference);entry.promise.then(({url})=>{if(valid)setState({id:reference.id,url,error:'',loading:false});}).catch(error=>{if(valid)setState({id:reference.id,url:'',error:error.message,loading:false});});return()=>{valid=false;entry.release();};},[reference?.id,revision]);
 useEffect(()=>{if(!reference||!state.error)return;const timer=setTimeout(()=>setRevision(value=>value+1),5000);return()=>clearTimeout(timer);},[reference?.id,state.error]);
 return state.id===reference?.id?state:{id:reference?.id,url:'',error:'',loading:Boolean(reference)};
}

import {serviceDateTitle} from '../lib/service-date';
import LiveContentPicker from './LiveContentPicker';
import { useEffect, useMemo, useRef, useState } from 'react';
import { appendLiveItem, liveSetlistDocument } from '../lib/local-library/service-documents';
import {ensureHubMedia,ensureLocalMedia} from '../lib/local-media';
import {hubConnection} from '../lib/hub-client';
import { localId } from '../lib/local-id';

export default function LiveQueue({ library, rehearsal, onAppend, disabled, onDirtyChange, openRequest=0 }) {
  const [pickerOpen,setPickerOpen]=useState(false);
  useEffect(()=>{if(openRequest)setPickerOpen(true);},[openRequest]);
  const [sources,setSources]=useState([]),[loading,setLoading]=useState(false),[reload,setReload]=useState(0),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
  const [name,setName]=useState(rehearsal.title),[saved,setSaved]=useState(''),[added,setAdded]=useState(false);
  const active=useRef(true),working=useRef(false),attempt=useRef(null);
  const fingerprint=useMemo(()=>JSON.stringify([name,rehearsal.slides,rehearsal.items]),[name,rehearsal]);
  const unsaved=added&&saved!==fingerprint;
  useEffect(()=>{onDirtyChange?.(unsaved);},[unsaved,onDirtyChange]);
  useEffect(()=>{const protect=event=>{if(unsaved){event.preventDefault();event.returnValue='';}};window.addEventListener('beforeunload',protect);return()=>window.removeEventListener('beforeunload',protect);},[unsaved]);
  useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  useEffect(()=>{let valid=true;if(!pickerOpen||!library)return;setLoading(true);setError('');Promise.all([library.list('songs'),library.list('presentations')]).then(([songs,decks])=>{if(valid)setSources([...songs.filter(row=>!serviceDateTitle(row.document.title)).map(row=>({collection:'songs',row})),...decks.filter(row=>row.document.kind==='local-presentation').map(row=>({collection:'presentations',row}))]);}).catch(()=>{if(valid)setError('Saved content could not be loaded. Your live service is unchanged.');}).finally(()=>{if(valid)setLoading(false);});return()=>{valid=false;};},[library,pickerOpen,reload]);
  async function add(source){
    if(working.current||disabled||loading||!source)return;
    working.current=true;setBusy(true);setError('');
    try{const record=await library.get(source.collection,source.row.id);if(!record||record.deleted)throw Error('This item is no longer available. Refresh the library; your live service is unchanged.');if(record.revision!==source.row.revision)throw Error('This item changed after you previewed it. Refresh the library and review it before adding.');await ensureHubMedia(record.document,hubConnection(),message=>{if(active.current)setMessage(message);});const next=appendLiveItem(rehearsal,source.collection,record);if(active.current){onAppend(next);setPickerOpen(false);setAdded(true);setMessage('Added to the live service. Save the full service to reopen it later.');}}
    catch(error){if(active.current)setError(error.message||'Could not add saved content. The live service is unchanged.');}
    finally{working.current=false;if(active.current)setBusy(false);}
  }
  async function save(){
    if(working.current||disabled||saved===fingerprint)return;
    working.current=true;setBusy(true);setError('');
    try{
      // Reuse this identity after a failed/ambiguous write; a retry never creates duplicates.
      if(attempt.current?.fingerprint!==fingerprint)attempt.current={fingerprint,id:localId(),document:liveSetlistDocument(rehearsal,name)};
      await ensureLocalMedia(attempt.current.document,hubConnection());
      const {id,document}=attempt.current,existing=await library.get('setlists',id);
      if(existing){if(existing.deleted||JSON.stringify(existing.document)!==JSON.stringify({...document,id}))throw new Error('This save changed in another window. Your live queue is retained; change the service name to save a separate copy.');}
      else await library.save('setlists',id,document,{expectedRevision:0});
      if(active.current){setSaved(fingerprint);setMessage(`Saved “${document.title}” in Services on this device. The complete queue, lyrics, chords and notes are ready to reopen.`);}
    }catch(error){if(active.current)setError((error.message||'Service could not be saved.')+' Your live service is still here; retry Save.');}
    finally{working.current=false;if(active.current)setBusy(false);}
  }
  return <section className="operator-queue" aria-label="Live service queue">
    <header><h2>Live service <span>{rehearsal.items?.length||1} items</span></h2><p>Queue songs, scriptures and animations, then save the whole service for next time.</p></header>
    <ol>{(rehearsal.items||[{title:rehearsal.title,index:0}]).map((item,index)=><li key={index}><span>{index+1}</span>{item.title}</li>)}</ol>
    <div className="operator-queue-actions"><button className="operator-button" disabled={busy||disabled} onClick={()=>setPickerOpen(true)}>Add content to live service</button>{pickerOpen&&<LiveContentPicker sources={sources} loading={loading} busy={busy||disabled} error={error} message={message} onClose={()=>setPickerOpen(false)} onRetry={()=>setReload(value=>value+1)} onAdd={add}/>}

    <div><label>Save live service as<input aria-label="Live service name" maxLength={200} value={name} disabled={busy||disabled} onChange={event=>setName(event.target.value)} /></label><button className="operator-button primary" disabled={!library||busy||disabled||!name.trim()||saved===fingerprint} onClick={save}>{saved===fingerprint?'Service saved':'Save live service'}</button><p>Saves a named copy of the entire queue, including lyrics, chords and private notes.</p></div></div>
    {unsaved&&<p className="operator-unsaved">Live queue has unsaved additions.</p>}<p role="status">{message}</p>{error&&<p role="alert" className="operator-error">{error}</p>}
  </section>;
}

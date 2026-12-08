import {useEffect,useState} from 'react';
import {Check,Monitor} from 'lucide-react';
import ContentPickerDialog from './ContentPickerDialog';
import {saveDisplaySetup,useDisplaySetup} from '../lib/display-setup';
const layouts=[
 [1,'One display','One lyrics screen.'],
 [2,'Two matching displays','The same lyrics on both screens.'],
 [3,'Three displays','Two lyrics screens, plus one with chords.'],
];
export default function DisplaySetup({firstLaunch=false,disabled=false,compact=false}){
 const setup=useDisplaySetup(),[open,setOpen]=useState(false),[count,setCount]=useState(2),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const required=firstLaunch&&!setup.loading&&!setup.count&&!setup.error&&!setup.requiresPair;
 useEffect(()=>{if(setup.count)setCount(setup.count);},[setup.count]);
 async function save(){setBusy(true);setError('');try{await saveDisplaySetup(count,setup.revision);setOpen(false);}catch(reason){setError(reason.message);}finally{setBusy(false);}}
 return <><button className="composer-button" disabled={disabled||setup.loading} aria-label={`Display settings${setup.count?` · ${setup.count} ${setup.count===1?'display':'displays'}`:''}`} onClick={()=>{setCount(setup.count||2);setError('');setOpen(true);}}>{compact?<><Monitor size={16}/>Displays{setup.count?` · ${setup.count}`:''}</>:<>Display settings{setup.count?` · ${setup.count} ${setup.count===1?'display':'displays'}`:''}</>}</button>
 {(open||required)&&<ContentPickerDialog eyebrow="YOUR DISPLAY LAYOUT" title={required?'Set up your displays':'Display settings'} busy={busy} locked={required} onClose={()=>setOpen(false)}>
 <p className="display-setup-intro">How many displays will show your service? Your choice is saved for next time.</p>
 <div className="display-setup-choices" role="group" aria-label="Display layout">{layouts.map(([value,title,description])=><button key={value} className="composer-button display-setup-choice" aria-pressed={count===value} onClick={()=>setCount(Number(value))}>
 <span className="display-setup-diagram" aria-hidden="true">{Array.from({length:Number(value)},(_,index)=><span key={index} className={index===2?'is-chords':''}><Monitor size={25}/><small>{index===2?'Chords':'Lyrics'}</small></span>)}</span>
 <strong>{title}</strong><span className="display-setup-description">{description}</span><span className="display-setup-selected" aria-hidden="true">{count===value&&<Check size={15}/>}</span>
 </button>)}</div>
 {(error||setup.error)&&<p role="alert" className="composer-error">{error||setup.error}</p>}
 <div className="display-setup-footer"><p>One set of controls keeps every display in step. Chords remain saved in every layout.</p><button className="composer-button composer-save" onClick={save}>Save display setup</button></div>
 </ContentPickerDialog>}</>;
}

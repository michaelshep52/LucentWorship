import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {presenterDisplayConnections} from '../src/lib/display-connection.js';
const require=createRequire(import.meta.url);
const {readNativeDisplayStatus}=require('../server/native-display-status.cjs');
const {createHub}=require('../server/hub.cjs');
const airplay=(display,extra={})=>({display,role:display===3?'aux':'audience',state:'playing',active:true,playbackReady:true,statusAgeMs:0,progressAgeMs:500,...extra});
const source=outputs=>({airplay:{supported:true,state:'ready',outputs}});
const count=(value,role='audience',elapsed=0,viewers=[])=>presenterDisplayConnections(viewers,value,role,elapsed);

test('two healthy route reports count separately while sharing one lyric encoder; chords remain separate',()=>{
 const status=readNativeDisplayStatus(()=>source([airplay(1),airplay(2),airplay(3)]));
 assert.equal(count(status).ready,2);assert.equal(count(status,'aux').ready,1);
 assert.equal(count(status).nativeReady,2);assert.equal(count(status).browserReady,0);
});
test('prepared local players, failed routes, stale heartbeats and stalled playback never become connected displays',()=>{
 for(const extra of [{active:false},{playbackReady:false},{state:'choosing'},{state:'failed'},{state:'disconnected'},{state:'stalled'},{statusAgeMs:5000},{statusAgeMs:null},{progressAgeMs:8001},{progressAgeMs:null}]){
  const status=readNativeDisplayStatus(()=>source([airplay(1),airplay(2,extra)]));assert.equal(count(status).ready,1,JSON.stringify(extra));
 }
 const preparing=source([airplay(1),airplay(2)]);preparing.airplay.state='preparing';assert.equal(count(readNativeDisplayStatus(()=>preparing)).ready,0);
 assert.equal(count(readNativeDisplayStatus(()=>({airplay:{supported:true,state:'idle',outputs:[]}}))).ready,0);
});
test('Cast counts require recent receiver playback and media fetches, and stop immediately on disconnect',()=>{
 const cast={supported:true,state:'ready',outputs:[{display:1,state:'playing',fetching:true,statusAgeMs:0},{display:2,state:'playing',fetching:true,statusAgeMs:0}]};
 const status=()=>readNativeDisplayStatus(()=>({chromecast:cast}));assert.equal(count(status()).ready,2);
 cast.outputs[1].fetching=false;assert.equal(count(status()).ready,1);
 cast.outputs[1].fetching=true;cast.outputs[1].statusAgeMs=5000;assert.equal(count(status()).ready,1);
 cast.outputs[0].state='disconnected';assert.equal(count(status()).ready,0);
});
test('native status is bounded, ignores duplicate slots, derives roles and never exposes device data or capabilities',()=>{
 const status=readNativeDisplayStatus(()=>source([airplay(1,{role:'aux',url:'http://private/capability',receiver:'private-id',processId:123,error:'private-error'}),airplay(1),airplay(3)]));
 assert.equal(status.outputs.length,2);assert.equal(status.outputs[0].role,'audience');assert.doesNotMatch(JSON.stringify(status),/private|123/);
 const unavailable=readNativeDisplayStatus(()=>{throw Error('private capability');});assert.deepEqual(unavailable,{available:false,outputs:[],unavailable:true});assert.equal(count(unavailable).fresh,false);
 assert.deepEqual(readNativeDisplayStatus(null),{available:false,outputs:[]});
});
test('client aging removes native and browser connections even if a status request stops completing',()=>{
 const status=readNativeDisplayStatus(()=>source([airplay(1),airplay(2)]));
 const browser={id:'receiver',role:'audience',ageMs:0,ready:true,visible:true,current:true};
 assert.equal(count(status,'audience',0,[browser]).ready,3);
 assert.equal(count(status,'audience',2001,[browser]).ready,0);
 assert.equal(count(status,'audience',Infinity,[browser]).fresh,false);
 assert.equal(count(undefined,'audience',0,[browser]).ready,1);
 assert.equal(count({...status,outputs:[...status.outputs,status.outputs[0]]}).ready,2);
});
test('authenticated Mac and phone operators receive native counts; encoder viewers and read-only display keys do not',()=>{
 const directory=mkdtempSync(join(tmpdir(),'lucent-native-counter-'));let raw=source([airplay(1),airplay(2)]),calls=0;
 const hub=createHub({directory,setupCode:'SYNTHETIC-COUNTER',nativeDisplays:()=>{calls++;return raw;}});
 try{
  const host=hub.command('pair',{code:'SYNTHETIC-COUNTER',label:'Synthetic host'}).token;
  const phone=hub.command('pair',{code:hub.command('pair.create',{},host).code,label:'Synthetic phone'}).token;
  const native=hub.createNativeViewerKeys(host);hub.command('display.read',{viewerId:'encoder',ready:true,visible:true},native.audience);
  const value=hub.command('live.status',{},phone);assert.equal(value.viewers.length,0);assert.equal(count(value.nativeDisplays).ready,2);
  const before=calls;assert.throws(()=>hub.command('live.status',{},native.audience),/cannot edit/);assert.throws(()=>hub.command('live.status',{}),/pair|credential|code/i);assert.equal(calls,before);
  raw=source([airplay(1),airplay(2,{state:'failed'})]);assert.equal(count(hub.command('live.status',{},host).nativeDisplays).ready,1);
 }finally{hub.close();rmSync(directory,{recursive:true,force:true});}
});

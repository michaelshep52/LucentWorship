import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {createKeepAwake}=createRequire(import.meta.url)('../desktop/keep-awake.cjs');
test('the display is held awake only while a service could be on screen, and released exactly once',()=>{
 const calls=[];let needed=false,next=7;const blocker={start:type=>{calls.push('start:'+type);return next++;},stop:id=>calls.push('stop:'+id)};
 const keep=createKeepAwake({blocker,isNeeded:()=>needed,interval:60000});
 try{assert.equal(keep.active(),false);needed=true;keep.check();keep.check();assert.equal(keep.active(),true);needed=false;keep.check();keep.check();assert.equal(keep.active(),false);needed=true;keep.check();}
 finally{keep.stop();keep.stop();}
 assert.deepEqual(calls,['start:prevent-display-sleep','stop:7','start:prevent-display-sleep','stop:8']);
});
test('a failing status check or blocker never throws into the app and never leaves the display held',()=>{
 const stops=[];const keep=createKeepAwake({blocker:{start:()=>{throw Error('unavailable');},stop:id=>stops.push(id)},isNeeded:()=>true,interval:60000});
 try{assert.equal(keep.active(),false);}finally{keep.stop();}
 const other=createKeepAwake({blocker:{start:()=>1,stop:id=>stops.push(id)},isNeeded:()=>{throw Error('status failed');},interval:60000});
 try{assert.equal(other.active(),false);}finally{other.stop();}assert.deepEqual(stops,[]);
});

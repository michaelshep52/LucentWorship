import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const {displayURL,browserCastURL,systemDisplayURL,chromeLaunch}=createRequire(import.meta.url)('../desktop/display-connections.cjs');
const output='http://192.168.1.10:47832/local-display#key='+'a'.repeat(64);
test('casting handoff accepts only clean read-only outputs, never an operator route or arbitrary protocol',()=>{assert.equal(displayURL(output),output);for(const value of ['javascript:alert(1)','file:///etc/passwd',output.replace('local-display','local-library'),output+'&token=secret',output.replace('/local-display','/local-display?x=y'),output.replace('192.168','user:password@192.168')])assert.throws(()=>displayURL(value));});
test('system wireless controls are fixed platform destinations, with a clear unsupported-platform error',()=>{assert.match(systemDisplayURL('darwin'),/^x-apple.systempreferences:/);assert.equal(systemDisplayURL('win32'),'ms-settings:display');assert.throws(()=>systemDisplayURL('linux'),/display settings/);});
test('Google Cast output opens specifically in Chrome with argument arrays, including actionable missing-Chrome recovery',()=>{assert.deepEqual(chromeLaunch(output,{platform:'darwin'}),{file:'/usr/bin/open',args:['-a','Google Chrome',output]});const launch=chromeLaunch(output,{platform:'linux',exists:p=>p==='/usr/bin/google-chrome'});assert.deepEqual(launch,{file:'/usr/bin/google-chrome',args:[output]});assert.throws(()=>chromeLaunch(output,{platform:'linux',exists:()=>false}),/Install Chrome/);assert.throws(()=>chromeLaunch(output,{platform:'win32',env:{},exists:()=>false}),/Install Chrome/);});

test('Chrome output uses loopback on its own host without trusting the phone CA and starts read-only output armed',()=>{
 const origin='http://127.0.0.1:47831',lan='https://192.168.1.10:47833';
 const local=browserCastURL(output.replace('http://192.168.1.10:47832',lan),{origin,localOrigins:[lan]});
 assert.equal(local,origin+'/local-display#key='+'a'.repeat(64)+'&start=1');
 assert.equal(displayURL(local),local);
 const remote=browserCastURL(output,{origin,localOrigins:[lan]});assert.equal(new URL(remote).origin,'http://192.168.1.10:47832');
 for(const suffix of ['&start=0','&hub=https://bad.example','&start=1&token=secret','&key='+'b'.repeat(64)])assert.throws(()=>displayURL(output+suffix));
 assert.throws(()=>browserCastURL(output,{origin:'https://bad.example'}));
});

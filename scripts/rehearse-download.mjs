import assert from 'node:assert/strict';
import {assertPortableBundle} from './portable-bundle.mjs';
import {createAssistant} from '../server/assistant.cjs';
import {verifyDesktopFuses} from './desktop-fuses.mjs';
/** Run the native rehearsal from the actual extracted download, not its packaging folder. */
import {execFileSync,spawn} from 'node:child_process';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
// Before the AirPlay rehearsal: report Lucent processes the earlier phases left
// running (a leak would be a real bug) and the busiest processes, then let a
// small CI machine settle. Process names only, never arguments.
async function settleMachine(){
 const {execFileSync}=await import('node:child_process'),os=await import('node:os');
 const list=()=>{try{return execFileSync('ps',['-Ao','pid=,pcpu=,comm='],{encoding:'utf8'}).trim().split('\n').map(line=>{const m=/^\s*(\d+)\s+([\d.]+)\s+(.*)$/.exec(line);return m&&{pid:Number(m[1]),cpu:Number(m[2]),name:m[3].split('/').pop()};}).filter(Boolean);}catch{return [];}};
 const leftover=list().filter(p=>/lucent/i.test(p.name)&&p.pid!==process.pid);
 console.log('INFO leftover Lucent processes before AirPlay rehearsal',JSON.stringify(leftover.map(p=>p.name)));
 console.log('INFO busiest processes',JSON.stringify(list().sort((a,b)=>b.cpu-a.cpu).slice(0,8).map(p=>p.name+' '+p.cpu+'%')));
 const limit=os.cpus().length*1.5,deadline=Date.now()+90000;while(os.loadavg()[0]>limit&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,5000));
 console.log('INFO load before AirPlay rehearsal',os.loadavg()[0].toFixed(1),'on',os.cpus().length,'cores');
}

const platform=process.platform,arch=process.arch;
const extension=platform==='darwin'?'dmg':platform==='win32'?'zip':'tar.gz';
const archive=resolve(`release/Lucent Worship Local-${platform}-${arch}.${extension}`);
const temporary=await mkdtemp(join(tmpdir(),'lucent-download-rehearsal-'));
let mounted=false,installedDirectory=null;
try{
 let executablePath;
 if(platform==='darwin'){
  execFileSync('/usr/bin/hdiutil',['verify',archive],{stdio:'inherit'});
  execFileSync('/usr/bin/hdiutil',['attach','-readonly','-nobrowse','-mountpoint',temporary,archive],{stdio:'inherit'});mounted=true;
  const installed=await mkdtemp(join(tmpdir(),'lucent-installed-rehearsal-'));installedDirectory=installed;
  execFileSync('/usr/bin/ditto',[join(temporary,'Lucent Worship Local.app'),join(installed,'Lucent Worship Local.app')],{stdio:'inherit'});
  await assertPortableBundle(join(installed,'Lucent Worship Local.app'));
  executablePath=join(installed,'Lucent Worship Local.app/Contents/MacOS/Lucent Worship Local');
  execFileSync('/usr/bin/hdiutil',['detach',temporary],{stdio:'inherit'});mounted=false;
 }else{
  if(platform==='win32')execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','Expand-Archive -LiteralPath $env:LUCENT_TEST_ARCHIVE -DestinationPath $env:LUCENT_TEST_EXTRACTION -Force'],{env:{...process.env,LUCENT_TEST_ARCHIVE:archive,LUCENT_TEST_EXTRACTION:temporary},stdio:'inherit'});
  else execFileSync('tar',['-xzf',archive,'-C',temporary],{stdio:'inherit'});
  executablePath=join(temporary,`Lucent Worship Local-${platform}-${arch}`,platform==='win32'?'Lucent Worship Local.exe':'Lucent Worship Local');
 }
 await verifyDesktopFuses(executablePath,platform,arch);
 const child=spawn(process.execPath,['scripts/library-desktop.mjs'],{env:{...process.env,LUCENT_EXECUTABLE:executablePath},stdio:'inherit'});
 const status=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',code=>resolve(code));});
 if(status!==0)throw Error('The extracted download failed its native service rehearsal.');
 if(platform==='win32'){
  const phone=spawn(process.execPath,['scripts/phone-desktop.mjs'],{env:{...process.env,LUCENT_EXECUTABLE:executablePath},stdio:'inherit'});
  const phoneStatus=await new Promise((resolve,reject)=>{phone.once('error',reject);phone.once('exit',resolve);});if(phoneStatus!==0)throw Error('The extracted download failed secure phone checks.');
  const cast=spawn(process.execPath,['scripts/native-cast-desktop.mjs'],{env:{...process.env,LUCENT_EXECUTABLE:executablePath},stdio:'inherit'});
  const castStatus=await new Promise((resolve,reject)=>{cast.once('error',reject);cast.once('exit',resolve);});if(castStatus!==0)throw Error('The extracted download failed native Cast video/recovery checks.');
 }
 if(platform==='darwin'){
  await settleMachine();
  const native=spawn(process.execPath,['scripts/secure-native-desktop.mjs'],{env:{...process.env,LUCENT_EXECUTABLE:executablePath},stdio:'inherit'});
  const nativeStatus=await new Promise((resolve,reject)=>{native.once('error',reject);native.once('exit',resolve);});if(nativeStatus!==0)throw Error('The extracted download failed secure phone/native pipeline checks.');
 }
 if(platform==='darwin'&&arch==='arm64'){const assistant=createAssistant({directory:join(installedDirectory,'Lucent Worship Local.app/Contents/Resources/local-assistant'),isLive:()=>false});try{assert.equal((await assistant.status()).available,true);const plan=await assistant.plan({prompt:'A 10 second countdown.',purpose:'animation',catalog:[]});assert.equal(plan.items.length,1);assert.equal(plan.items[0].type,'countdown');assert.equal(plan.items[0].seconds,10);await writeFile('evidence/assistant-download-smoke.json',JSON.stringify({status:'passed',sourceCommit:process.env.GITHUB_SHA||null,checks:['All bundled model/runtime/license hashes verified.','Real 10-second countdown plan generated using the installed bundle after copying from the DMG.'],limits:['One synthetic inference request; not a general model quality benchmark.']},null,2)+'\n');}finally{assistant.stop();}}
}finally{
 if(mounted)execFileSync('/usr/bin/hdiutil',['detach',temporary],{stdio:'inherit'});
 await rm(temporary,{recursive:true,force:true});
 if(installedDirectory)await rm(installedDirectory,{recursive:true,force:true});
}

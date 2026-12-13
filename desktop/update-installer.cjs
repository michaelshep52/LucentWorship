// App updates replace executable files only. A verified cold copy protects recovery;
// the existing profile is never restored, cleared, renamed or overwritten here.
const fs=require('node:fs');
const fsp=require('node:fs/promises');
const path=require('node:path');
const crypto=require('node:crypto');
const {spawn,execFile}=require('node:child_process');
const {promisify}=require('node:util');
const {getCurrentFuseWire,FuseV1Options,FuseState}=require('@electron/fuses');
const {compareVersions}=require('./updates.cjs');
const execute=promisify(execFile),idPattern=/^[a-f0-9]{32}$/;
const running=pid=>{if(!Number.isInteger(pid)||pid<1)return false;try{process.kill(pid,0);return true;}catch(error){return error.code==='EPERM';}};
const json=file=>{if(fs.lstatSync(file).size>1024*1024)throw Error('Update recovery record exceeds its size limit.');return JSON.parse(fs.readFileSync(file,'utf8'));};
async function atomicJSON(file,value){await fsp.writeFile(file+'.tmp',JSON.stringify(value),{mode:0o600});await fsp.rename(file+'.tmp',file);}
async function digest(file){const hash=crypto.createHash('sha256');for await(const chunk of fs.createReadStream(file))hash.update(chunk);return hash.digest('hex');}
function jobPath(base,id){if(!idPattern.test(id||''))throw Error('Invalid update recovery identity.');return path.join(base,'job-'+id);}
function updateSibling(plan,platform){return path.join(path.dirname(plan.installed),'.Lucent-update-'+plan.id+(platform==='darwin'?'.app':''));}
function installedRoot(executable,platform){return platform==='darwin'?path.dirname(path.dirname(path.dirname(executable))):path.dirname(executable);}

async function downloadVerified(asset,file,{request=fetch,signal,onProgress=()=>{}}={}){
 const initial=new URL(asset.url);
 if(initial.protocol!=='https:'||initial.hostname!=='github.com'||initial.username||initial.password||initial.search||initial.hash||!/^\/michaelshep52\/LucentWorship\/releases\/download\/v?[0-9A-Za-z.-]+\/Lucent-[0-9A-Za-z.-]+\.(zip|tar\.gz)$/.test(initial.pathname)||!Number.isSafeInteger(asset.bytes)||asset.bytes<1||asset.bytes>=2*1024**3||!/^([a-f0-9]{64})$/.test(asset.sha256))throw Error('The release does not include a verified update for this computer. Use the download instructions.');
 const handle=await fsp.open(file,'wx',0o600);
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15*60*1000),abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 let response,url=initial;
 try{
  for(let redirects=0;redirects<=3;redirects++){
   response=await request(url.toString(),{redirect:'manual',headers:{'User-Agent':'Lucent-Worship-Update','Accept-Encoding':'identity'},signal:controller.signal});
   if(![301,302,303,307,308].includes(response.status))break;
   const location=response.headers.get('location');await response.body?.cancel();url=new URL(location,url);
   if(redirects===3||url.protocol!=='https:'||url.port&&url.port!=='443'||url.username||url.password||url.hash||!['release-assets.githubusercontent.com','objects.githubusercontent.com'].includes(url.hostname))throw Error('The update download redirected outside GitHub.');
  }
  if(response.status!==200||!response.body)throw Error('The download could not finish. Keep using the current version.');
  const length=response.headers.get('content-length');if(length&&Number(length)!==asset.bytes)throw Error('The update size does not match GitHub.');
  let received=0;const hash=crypto.createHash('sha256');
  for await(const value of response.body){if(controller.signal.aborted)throw Error('Update cancelled.');const chunk=Buffer.from(value);received+=chunk.length;if(received>asset.bytes)throw Error('The update exceeds its verified size.');hash.update(chunk);await handle.writeFile(chunk);onProgress(received,asset.bytes);}
  if(received!==asset.bytes||hash.digest('hex')!==asset.sha256)throw Error('The update checksum did not match GitHub. Your current app and saved data were retained.');
  await handle.sync();
 }finally{clearTimeout(timeout);signal?.removeEventListener('abort',abort);controller.abort();await handle.close();}
}
async function verifyCandidate(root,platform){
 const executable=platform==='darwin'?root:platform==='win32'?path.join(root,'Lucent Worship Local.exe'):path.join(root,'Lucent Worship Local');
 const fuses=await getCurrentFuseWire(executable);
 for(const name of ['RunAsNode','EnableNodeOptionsEnvironmentVariable','EnableNodeCliInspectArguments','GrantFileProtocolExtraPrivileges'])if(fuses[FuseV1Options[name]]!==FuseState.DISABLE)throw Error('The update is missing a desktop security restriction.');
 if(fuses[FuseV1Options.OnlyLoadAppFromAsar]!==FuseState.ENABLE||['darwin','win32'].includes(platform)&&fuses[FuseV1Options.EnableEmbeddedAsarIntegrityValidation]!==FuseState.ENABLE)throw Error('The update is missing app archive integrity protection.');
 if(platform==='darwin')await execute('/usr/bin/codesign',['--verify','--deep','--strict',root],{timeout:120000,maxBuffer:16384});
}

// Runs before a profile is opened. Prevent a second launch racing the cold backup.
function updateStartup({base,installed,profile,version,args=process.argv}){
 let active;try{active=json(path.join(base,'active.json'));}catch(error){if(error.code==='ENOENT')return null;throw Error('Update recovery could not be read. Keep the recovery folder and reopen Lucent.');}
 if(active.schema!==1||!idPattern.test(active.id||'')||active.installed!==installed||active.profile!==profile)throw Error('The update recovery record does not match this installation. No library files were changed.');
 const job=jobPath(base,active.id),status=json(path.join(job,'status.json'));
 let heartbeat;try{heartbeat=fs.statSync(path.join(job,'helper-alive'));}catch{}
 if(['complete','failed'].includes(status.phase)||!running(active.helperPID)||!heartbeat||Date.now()-heartbeat.mtimeMs>20000){return null;}
 const expected=args.includes('--lucent-update-job='+active.id),plan=json(path.join(job,'plan.json'));
 if(!expected||version!==plan.version||!['installing','restarting'].includes(status.phase))throw Error('Lucent is finishing an update and backing up your library. Wait a moment, then reopen it.');
 return {ready:async()=>{await fsp.writeFile(path.join(job,'library-ready'),active.id,{mode:0o600,flag:'wx'}).catch(error=>{if(error.code!=='EEXIST')throw error;});}};
}

function createUpdateInstaller({base,profile,installed,helper,helperSHA256,version,platform=process.platform,arch=process.arch,isBlocked=()=>false,quit,request=fetch,verify=verifyCandidate}){
 const supported=['darwin','win32'].includes(platform)&&Boolean(helperSHA256);
 let state={phase:'idle'},working=null,controller=null,job=null,plan=null,applying=false;
 try{const previous=json(path.join(base,'active.json'));if(previous.schema===1&&previous.installed===fs.realpathSync(installed)&&previous.profile===fs.realpathSync(profile)){job=jobPath(base,previous.id);const saved=json(path.join(job,'status.json'));if(['complete','failed'].includes(saved.phase))state={phase:saved.phase,message:saved.message,version:saved.version};}}catch{/* No previous update, or an incomplete recovery record. Startup validates an active install separately. */}
 const status=()=>({...state,supported,recoveryAvailable:Boolean(job)});
 const publish=value=>{state={...state,...value};};
 async function checkedHelper(){if(!/^[a-f0-9]{64}$/.test(helperSHA256||'')||await digest(helper)!==helperSHA256)throw Error('The bundled update helper is missing or damaged. Reinstall a complete Lucent download; your library stays in place.');}
 async function launch(mode,detached=false){await checkedHelper();const copy=path.join(job,platform==='win32'?'LucentUpdate.exe':'LucentUpdate');if(!fs.existsSync(copy)){await fsp.copyFile(helper,copy,fs.constants.COPYFILE_EXCL);await fsp.chmod(copy,0o700);}if(await digest(copy)!==helperSHA256)throw Error('The update helper copy did not verify.');
  const child=spawn(copy,[mode,path.join(job,'plan.json')],{detached,stdio:detached?'ignore':['ignore','ignore','pipe'],windowsHide:true});
  await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject);});
  if(detached){const deadline=Date.now()+5000;while(Date.now()<deadline){let stored;try{stored=json(path.join(job,'status.json'));}catch{}if(stored?.phase==='waiting'){child.unref();return child.pid;}if(stored?.phase==='failed')throw Error(stored.message);await new Promise(resolve=>setTimeout(resolve,50));}child.kill();throw Error('The update helper did not confirm it is ready. The current app stays open.');}
  let diagnostic='';child.stderr?.on('data',chunk=>{diagnostic=(diagnostic+chunk).slice(-2000);});const timeout=setTimeout(()=>child.kill(),10*60*1000);let code;try{code=await new Promise(resolve=>child.once('exit',resolve));}finally{clearTimeout(timeout);}if(code!==0){let stored;try{stored=json(path.join(job,'status.json'));}catch{}throw Error(stored?.message||diagnostic||'The update could not be verified. The current version was retained.');}
 }
 return {status,
  prepare(candidate){if(working)return working;if(isBlocked())return Promise.reject(Error('Finish live presentation and save your edits before updating.'));if(!supported)return Promise.reject(Error('Use the manual download for this installation. Automatic replacement is verified separately for each desktop platform.'));if(!candidate?.install||compareVersions(candidate.version,version)<=0)return Promise.reject(Error('Check for a verified newer update first.'));
   working=(async()=>{try{publish({phase:'downloading',message:'Downloading the update. You can keep this version.',received:0,total:candidate.install.bytes});controller=new AbortController();await fsp.mkdir(base,{recursive:true,mode:0o700});if(await fsp.realpath(base)!==base)throw Error('The update recovery folder must be a local folder.');await checkedHelper();const id=crypto.randomBytes(16).toString('hex');job=jobPath(base,id);await fsp.mkdir(job,{mode:0o700});
    plan={schema:1,id,installed:await fsp.realpath(installed),profile:await fsp.realpath(profile),currentVersion:version,version:candidate.version,platform:platform==='win32'?'windows':platform,arch:arch==='x64'?'amd64':arch,archive:path.join(job,'download'),archiveRoot:platform==='darwin'?'Lucent Worship Local.app':`Lucent Worship Local-${platform}-${arch}`,sha256:candidate.install.sha256,bytes:candidate.install.bytes,parentPID:process.pid};
    await atomicJSON(path.join(job,'plan.json'),plan);
    await downloadVerified(candidate.install,plan.archive,{request,signal:controller.signal,onProgress:(received,total)=>publish({received,total})});publish({phase:'verifying',message:'Verifying the app and preparing a recovery copy…'});await launch('update-stage');await verify(path.join(job,'staged',plan.archiveRoot),platform);publish({phase:'ready',version:candidate.version,message:'Verified and ready. Save your work, then choose Install and restart. Your songs, services, media and settings will be backed up.'});
   }catch(error){publish({phase:'failed',message:error.name==='AbortError'?'Update cancelled. Your current version and library are intact.':error.code==='ENOSPC'||/no space left|disk.*full/i.test(error.message)?'Not enough disk space to prepare the update. Keep this version and make room before retrying; your saved library was retained.':error.message});}finally{working=null;controller=null;}return status();})();return working;},
  async cancel(){if(state.phase==='downloading'){controller?.abort();return status();}if(!working&&!applying&&(state.phase==='ready'||state.phase==='failed')){if(job&&plan){await fsp.rm(updateSibling(plan,platform),{recursive:true,force:true});await fsp.rm(path.join(job,'staged'),{recursive:true,force:true});await fsp.rm(path.join(job,'download'),{force:true});}plan=null;publish({phase:'idle',message:'Kept the current version. No saved data was changed.'});}return status();},
  async install(){if(applying||working||state.phase!=='ready'||!plan)throw Error('Download and verify the update first.');if(isBlocked())throw Error('Finish live presentation and save your edits before updating.');
   applying=true;try{await verify(updateSibling(plan,platform),platform);const helperPID=await launch('update-apply',true);await atomicJSON(path.join(base,'active.json'),{schema:1,id:plan.id,installed:plan.installed,profile:plan.profile,helperPID});publish({phase:'restarting',message:'Closing Lucent to back up your library and install the update…'});quit();return status();}catch(error){applying=false;publish({phase:'failed',message:error.message});throw error;}
  },
  recovery(){return job;},
 };
}
module.exports={createUpdateInstaller,downloadVerified,updateStartup,installedRoot,verifyCandidate};

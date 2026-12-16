// Main-process inspection is deliberately disabled in downloads. Tests that
// need Playwright's Electron driver use a disposable copy with ONLY that fuse
// enabled. The real download is separately exercised without this adapter.
import {_electron as driver} from 'playwright';
import {getCurrentFuseWire,flipFuses,FuseVersion,FuseV1Options,FuseState} from '@electron/fuses';
import {mkdtemp,cp,rm,realpath} from 'node:fs/promises';
import {constants} from 'node:fs';
import {tmpdir,homedir} from 'node:os';
import {join,dirname,relative,resolve,sep} from 'node:path';

export const _electron={async launch(options){
 const executable=resolve(options.executablePath),wire=await getCurrentFuseWire(executable);
 if(wire[FuseV1Options.EnableNodeCliInspectArguments]!==FuseState.DISABLE)return driver.launch(options);
 const profile=options.env?.LUCENT_TEST_PROFILE;
 if(!profile||!(await realpath(profile)).startsWith((await realpath(tmpdir()))+sep))throw Error('Native inspection rehearsals require a disposable temporary profile.');
 const userProfiles=[join(homedir(),'Library/Application Support/Lucent Worship Local'),join(homedir(),'AppData/Roaming/Lucent Worship Local')];
 if(userProfiles.some(root=>resolve(profile)===resolve(root)))throw Error('Never inspect the installed user profile.');
 const source=process.platform==='darwin'?executable.slice(0,executable.indexOf('.app')+4):dirname(executable),temporary=await mkdtemp(join(tmpdir(),'lucent-inspection-copy-')),destination=join(temporary,process.platform==='darwin'?'Lucent Rehearsal.app':'Lucent Rehearsal');
 try{
  await cp(source,destination,{recursive:true,verbatimSymlinks:true,mode:constants.COPYFILE_FICLONE});
  const copied=join(destination,relative(source,executable));
  await flipFuses(process.platform==='darwin'?destination:copied,{version:FuseVersion.V1,resetAdHocDarwinSignature:process.platform==='darwin'&&process.arch==='arm64',[FuseV1Options.EnableNodeCliInspectArguments]:true});
  const after=await getCurrentFuseWire(copied);
  for(const [key,value] of Object.entries(wire))if(key!==String(FuseV1Options.EnableNodeCliInspectArguments)&&after[key]!==value)throw Error('Unexpected change to a rehearsal security fuse.');
  console.log('TEST ONLY: isolated inspection copy; original download fuses unchanged.');
  const app=await driver.launch({...options,executablePath:copied}),close=app.close.bind(app);
  // Windows can retain the exited executable briefly. Retry only deletion of
  // this owned test copy; persistent locks still fail the rehearsal.
  app.close=async()=>{try{await close();}finally{await rm(temporary,{recursive:true,force:true,maxRetries:20,retryDelay:100});}};
  return app;
 }catch(error){await rm(temporary,{recursive:true,force:true,maxRetries:20,retryDelay:100});throw error;}
}};

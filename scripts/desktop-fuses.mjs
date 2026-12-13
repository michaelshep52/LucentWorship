import {flipFuses,getCurrentFuseWire,FuseVersion,FuseV1Options,FuseState} from '@electron/fuses';
import {cp,rm,mkdtemp} from 'node:fs/promises';
import {constants,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

export function desktopFuseConfig(platform,arch){
 return {
  version:FuseVersion.V1,strictlyRequireAllFuses:true,
  resetAdHocDarwinSignature:platform==='darwin',
  [FuseV1Options.RunAsNode]:false,
  // Lucent stores no cookies. This does not encrypt IndexedDB or backups;
  // enabling it on an unsigned Mac app can also cause Keychain prompts.
  [FuseV1Options.EnableCookieEncryption]:false,
  [FuseV1Options.EnableNodeOptionsEnvironmentVariable]:false,
  [FuseV1Options.EnableNodeCliInspectArguments]:false,
  [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]:['darwin','win32'].includes(platform),
  [FuseV1Options.OnlyLoadAppFromAsar]:true,
  [FuseV1Options.LoadBrowserProcessSpecificV8Snapshot]:false,
  [FuseV1Options.GrantFileProtocolExtraPrivileges]:false,
  [FuseV1Options.WasmTrapHandlers]:true,
 };
}
export async function verifyDesktopFuses(app,platform,arch){
 const expected=desktopFuseConfig(platform,arch),actual=await getCurrentFuseWire(app);
 for(const [key,value] of Object.entries(expected))if(/^\d+$/.test(key)&&actual[key]!== (value?FuseState.ENABLE:FuseState.DISABLE))throw Error('Desktop security fuse mismatch: '+FuseV1Options[key]);
 if(Object.keys(actual).filter(key=>/^\d+$/.test(key)).length!==Object.keys(expected).filter(key=>/^\d+$/.test(key)).length)throw Error('Unreviewed desktop security fuse.');
 return actual;
}
export async function hardenDesktop(app,platform,arch){
 // File-provider folders can reattach Finder metadata during codesign. Sign
 // a clean, private build copy outside that folder; never strip quarantine or
 // change OS policy to make a build pass. Node's copy preserves the app bytes
 // and internal links without transferring Finder's decorative attributes.
 if(platform==='darwin'&&process.platform==='darwin'){
  const temporary=await mkdtemp(join(tmpdir(),'lucent-finalize-')),staged=join(temporary,'Lucent Worship Local.app');
  try{
   await cp(app,staged,{recursive:true,verbatimSymlinks:true,mode:constants.COPYFILE_FICLONE});
   const nativeHelper=join(staged,'Contents/Resources/Lucent Native.app');
   if(existsSync(nativeHelper)){
    // swiftc signs the Mach-O file. Seal its app's Info.plist/resources as well
    // before the parent app records them; an executable-only seal is incomplete.
    execFileSync('/usr/bin/codesign',['--force','--sign','-','--timestamp=none',nativeHelper],{stdio:'pipe'});
    execFileSync('/usr/bin/codesign',['--verify','--deep','--strict',nativeHelper],{stdio:'pipe'});
   }
   await flipFuses(staged,desktopFuseConfig(platform,arch));await verifyDesktopFuses(staged,platform,arch);
   if(existsSync(nativeHelper))execFileSync('/usr/bin/codesign',['--verify','--deep','--strict',nativeHelper],{stdio:'pipe'});
   execFileSync('/usr/bin/codesign',['--verify','--deep','--strict',staged],{stdio:'pipe'});
   await rm(app,{recursive:true,force:true});await cp(staged,app,{recursive:true,verbatimSymlinks:true,mode:constants.COPYFILE_FICLONE});
  }finally{await rm(temporary,{recursive:true,force:true});}
 }else await flipFuses(app,desktopFuseConfig(platform,arch));
 await verifyDesktopFuses(app,platform,arch);
 console.log('Desktop launch restrictions and archive integrity settings verified.');
}

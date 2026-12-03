/** Run the native rehearsal from the actual extracted download, not its packaging folder. */
import {execFileSync,spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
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
  executablePath=join(installed,'Lucent Worship Local.app/Contents/MacOS/Lucent Worship Local');
  execFileSync('/usr/bin/hdiutil',['detach',temporary],{stdio:'inherit'});mounted=false;
 }else{
  if(platform==='win32')execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','Expand-Archive -LiteralPath $env:LUCENT_TEST_ARCHIVE -DestinationPath $env:LUCENT_TEST_EXTRACTION -Force'],{env:{...process.env,LUCENT_TEST_ARCHIVE:archive,LUCENT_TEST_EXTRACTION:temporary},stdio:'inherit'});
  else execFileSync('tar',['-xzf',archive,'-C',temporary],{stdio:'inherit'});
  executablePath=join(temporary,`Lucent Worship Local-${platform}-${arch}`,platform==='win32'?'Lucent Worship Local.exe':'Lucent Worship Local');
 }
 const child=spawn(process.execPath,['scripts/library-desktop.mjs'],{env:{...process.env,LUCENT_EXECUTABLE:executablePath},stdio:'inherit'});
 const status=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',code=>resolve(code));});
 if(status!==0)throw Error('The extracted download failed its native service rehearsal.');
}finally{
 if(mounted)execFileSync('/usr/bin/hdiutil',['detach',temporary],{stdio:'inherit'});
 await rm(temporary,{recursive:true,force:true});
 if(installedDirectory)await rm(installedDirectory,{recursive:true,force:true});
}

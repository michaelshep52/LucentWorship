import './third-party-notices.mjs';
import {build as bundle} from 'esbuild';
import {makePortableBundle,assertPortableBundle} from './portable-bundle.mjs';
import {hardenDesktop} from './desktop-fuses.mjs';
import { packager } from '@electron/packager';
import { mkdir, cp, writeFile, readFile, rm, symlink, access,mkdtemp } from 'node:fs/promises';
import { resolve, basename, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
const {version:releaseVersion}=JSON.parse(await readFile('distribution/version.json','utf8'));
const appVersion=process.argv.includes('--upgrade-fixture')?'0.0.0-upgrade-fixture':releaseVersion;
if(!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(appVersion))throw Error('Invalid release version.');
const argument=name=>process.argv.find(value=>value.startsWith('--'+name+'='))?.slice(name.length+3);
const platform=argument('platform')||process.platform,arch=argument('arch')||process.arch;
const appOnly=process.argv.includes('--app-only');
if(!['darwin','win32','linux'].includes(platform)||!['arm64','x64'].includes(arch))throw Error('Choose darwin/win32/linux and arm64/x64.');
if(platform==='darwin'&&process.platform!=='darwin')throw Error('Build macOS packages on macOS so native helpers and security signatures can be verified.');
if(platform==='darwin'&&arch==='arm64'){try{await access('release/local-assistant/manifest.json');}catch{throw Error('The Mac assistant bundle is missing. Run npm run assistant:fetch before packaging.');}}
const stage=resolve(`release/desktop-source-${platform}-${arch}`);
await rm(stage,{recursive:true,force:true});await mkdir(stage,{recursive:true});
await cp('dist',stage+'/dist',{recursive:true});
for(const file of ['main','server','preload','renderer-policy','native-audience','network','settings','integrity','updates','display-connections','http-security','secure-phone','native-airplay','keep-awake','native-chromecast','cast-client','cast-media','cast-mp4'])await cp(`desktop/${file}.cjs`,`${stage}/${file}.cjs`);
await cp('server/hub.cjs',stage+'/hub.cjs');await cp('server/native-display-status.cjs',stage+'/native-display-status.cjs');await cp('server/assistant.cjs',stage+'/assistant.cjs');await cp('public/icon-512.png',stage+'/icon.png');
for(const file of ['LICENSE','THIRD-PARTY-NOTICES.md','THIRD-PARTY-LICENSES.txt'])try{await access(file);await cp(file,stage+'/'+file);}catch{/* License selection may still be pending in a private working copy. */}
await writeFile(stage+'/package.json',JSON.stringify({name:'lucent-worship-local',productName:'Lucent Worship Local',version:appVersion,license:'MIT',main:'main.cjs',private:true}));
await bundle({entryPoints:['desktop/cast-discovery.cjs'],bundle:true,platform:'node',format:'cjs',target:'node24',outfile:stage+'/cast-discovery.cjs',external:['./secure-phone.cjs'],legalComments:'eof'});
await bundle({entryPoints:['desktop/update-installer.cjs'],bundle:true,platform:'node',format:'cjs',target:'node24',outfile:stage+'/update-installer.cjs',external:['./updates.cjs'],legalComments:'eof'});
const electron=JSON.parse(await readFile('node_modules/electron/package.json','utf8'));
let nativeResource=[];
execFileSync(process.execPath,['scripts/build-cast-helper.mjs','--platform='+platform,'--arch='+arch],{stdio:'inherit'});nativeResource.push(resolve(`release/cast-resources/${platform}-${arch}/native-cast`));
await writeFile(stage+'/update-helper.json',JSON.stringify({sha256:createHash('sha256').update(await readFile(`release/cast-resources/${platform}-${arch}/native-cast/${platform==='win32'?'LucentCast.exe':'LucentCast'}`)).digest('hex')}));
if(platform==='darwin'&&process.platform==='darwin'){
 const helper=resolve('release/native/Lucent Native.app');await mkdir(helper+'/Contents/MacOS',{recursive:true});await cp('desktop/native/Info.plist',helper+'/Contents/Info.plist');execFileSync('xcrun',['swiftc','-O','-module-cache-path',resolve('release/native/module-cache'),'-target',(arch==='x64'?'x86_64':arch)+'-apple-macosx13.0','desktop/native/LucentCast.swift','-o',helper+'/Contents/MacOS/LucentNative'],{stdio:'inherit'});nativeResource.push(helper);
}
const paths=await packager({dir:stage,out:resolve('release'),name:'Lucent Worship Local',platform,arch,electronVersion:electron.version,...(platform==='darwin'?{icon:resolve('desktop/assets/lucent.icns')}:platform==='win32'?{icon:resolve('desktop/assets/lucent.ico')}:{ }),asar:true,overwrite:true,...((platform==='darwin'&&arch==='arm64')||nativeResource.length?{extraResource:[...(platform==='darwin'&&arch==='arm64'?[resolve('release/local-assistant')]:[]),...nativeResource]}:{}),appBundleId:'org.lucentworship.local',appCategoryType:'public.app-category.music',...(platform==='darwin'?{extendInfo:{NSLocalNetworkUsageDescription:'Lucent connects your phone, tablet and displays on your local network to share saved services and control lyrics without internet access.'}}:{})});
for(const path of paths){
 console.log(path);
 if(platform!=='darwin')await hardenDesktop(path+(platform==='win32'?'/Lucent Worship Local.exe':'/Lucent Worship Local'),platform,arch);
 if(platform==='win32'){
  for(const [source,name]of [['release/START-HERE.html','START-HERE.html'],['docs/CHURCH-BETA.md','CHURCH-BETA.md'],['release/Church-Beta-Demo.lucent.zip','Church-Beta-Demo.lucent.zip']])await cp(source,path+'/'+name);
 }
 if(platform==='darwin'&&process.platform==='darwin'){
  const appBundle=path+'/Lucent Worship Local.app';await makePortableBundle(appBundle,arch==='arm64'?[{source:resolve('release/local-assistant'),target:appBundle+'/Contents/Resources/local-assistant'}]:[]);
  await hardenDesktop(appBundle,platform,arch);
  if(appOnly){console.log('App-only build ready; ZIP/DMG creation skipped.');continue;}
  // Archive a clean build copy outside file-provider folders. Finder decoration
  // can reappear there after signing; it must not become sealed app resources.
  const cleanRoot=await mkdtemp(resolve(tmpdir(),'lucent-archive-')),cleanApp=cleanRoot+'/Lucent Worship Local.app';await cp(appBundle,cleanApp,{recursive:true,verbatimSymlinks:true});execFileSync('/usr/bin/codesign',['--verify','--deep','--strict',cleanApp],{stdio:'inherit'});
  const zip=path+'.zip';execFileSync('/usr/bin/ditto',['-c','-k','--sequesterRsrc','--keepParent',cleanApp,zip]);console.log(zip);
  const imageRoot=cleanRoot+'/image';await mkdir(imageRoot,{recursive:true});await cp(cleanApp,imageRoot+'/Lucent Worship Local.app',{recursive:true,verbatimSymlinks:true});await assertPortableBundle(imageRoot+'/Lucent Worship Local.app');await symlink('/Applications',imageRoot+'/Applications');const image=path+'.dmg';execFileSync('/usr/bin/hdiutil',['create','-volname','Lucent Worship','-srcfolder',imageRoot,'-ov','-format','UDZO',image],{stdio:'inherit'});console.log(image);await rm(cleanRoot,{recursive:true,force:true});
 }else if(platform==='linux'){
  if(appOnly)continue;
  const archive=path+'.tar.gz';execFileSync('tar',['-czf',archive,'-C',dirname(path),basename(path)],{env:{...process.env,COPYFILE_DISABLE:'1'}});console.log(archive);
 }else if(platform==='win32'){
  if(appOnly)continue;
  const archive=path+'.zip';await rm(archive,{force:true});if(process.platform==='win32')execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','Compress-Archive -LiteralPath $env:LUCENT_ARCHIVE_SOURCE -DestinationPath $env:LUCENT_ARCHIVE_DESTINATION -Force'],{env:{...process.env,LUCENT_ARCHIVE_SOURCE:path,LUCENT_ARCHIVE_DESTINATION:archive}});else execFileSync('zip',['-q','-r',archive,basename(path)],{cwd:dirname(path)});console.log(archive);
 }
}

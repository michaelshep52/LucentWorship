import {copyFile,mkdir,readFile,writeFile,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import os from 'node:os';import {createHash} from 'node:crypto';
import {verifyDesktopFuses} from './desktop-fuses.mjs';
const {version}=JSON.parse(await readFile('distribution/version.json','utf8'));
const platform=process.platform,arch=process.arch;
const names={darwin:{arm64:'macOS-Apple-Silicon',x64:'macOS-Intel'},win32:{arm64:'Windows-ARM64',x64:'Windows-x64'},linux:{arm64:'Linux-ARM64',x64:'Linux-x64'}};
const label=names[platform]?.[arch];if(!label)throw Error('Unsupported package target.');
const packaged=`release/Lucent Worship Local-${platform}-${arch}`;
const fuses=await verifyDesktopFuses(platform==='darwin'?packaged+'/Lucent Worship Local.app':packaged+(platform==='win32'?'/Lucent Worship Local.exe':'/Lucent Worship Local'),platform,arch);
const extension=platform==='darwin'?'dmg':platform==='win32'?'zip':'tar.gz';
const source=`release/Lucent Worship Local-${platform}-${arch}.${extension}`;
const file=`Lucent-${version}-${label}.${extension}`;
const results=JSON.parse(await readFile(`evidence/library-desktop-${platform}-${arch}.json`,'utf8'));
if(results.status!=='passed'||results.results.length!==4)throw Error('The native service rehearsal must pass before staging a download.');
let modelSmoke=null;if(platform==='darwin'&&arch==='arm64'){modelSmoke=JSON.parse(await readFile('evidence/assistant-download-smoke.json','utf8'));if(modelSmoke.status!=='passed')throw Error('The installed model must pass before publishing.');}
let secureNative=null,airplayIsolation=null;
if(platform==='darwin'){
 secureNative=JSON.parse(await readFile(`evidence/secure-native-desktop-darwin-${arch}.json`,'utf8'));
 const resources=`release/Lucent Worship Local-darwin-${arch}/Lucent Worship Local.app/Contents/Resources`;
 const asarHash=createHash('sha256').update(await readFile(resources+'/app.asar')).digest('hex'),helperHash=createHash('sha256').update(await readFile(resources+'/Lucent Native.app/Contents/MacOS/LucentNative')).digest('hex');
 if(secureNative.status!=='passed'||secureNative.validationVersion!==4||secureNative.routeWorkerIsolationVerified!==true||secureNative.routeRecoveryVerified!==true||secureNative.videoPresentationVerified!==true||!Array.isArray(secureNative.results)||secureNative.results.length<15||secureNative.appVersion!==version||secureNative.appAsarSha256!==asarHash||secureNative.helperSha256!==helperHash||secureNative.encodedPixelsVerified!==true)throw Error('This exact Mac build must pass secure phone, native recovery and decoded-video checks before staging.');
 const isolation=airplayIsolation=JSON.parse(await readFile(`evidence/airplay-player-isolation-darwin-${arch}.json`,'utf8'));
 if(isolation.status!=='passed'||isolation.validationVersion!==1||isolation.nativeBoundaryVerified!==true||isolation.bundleSignatureVerified!==true||isolation.helperSHA256!==helperHash||isolation.results?.length<5||new Set(isolation.initialWorkerIDs).size!==3||isolation.initialWorkerIDs[0]!==isolation.recoveredWorkerIDs?.[0]||isolation.initialWorkerIDs[1]===isolation.recoveredWorkerIDs?.[1]||isolation.initialWorkerIDs[2]!==isolation.recoveredWorkerIDs?.[2])throw Error('This exact native helper must pass independent player recovery before staging.');
}
let phone=null,nativeCast=null;
if(platform==='win32'){
 phone=JSON.parse(await readFile(`evidence/phone-desktop-${platform}-${arch}.json`,'utf8'));
 const asarHash=createHash('sha256').update(await readFile(`release/Lucent Worship Local-${platform}-${arch}/resources/app.asar`)).digest('hex');
 if(phone.status!=='passed'||phone.validationVersion!==1||phone.appVersion!==version||phone.appAsarSha256!==asarHash||!Array.isArray(phone.results)||phone.results.length<9)throw Error('This exact Windows build must pass the secure phone and three-output checks.');
 nativeCast=JSON.parse(await readFile(`evidence/native-cast-desktop-${platform}-${arch}.json`,'utf8'));
 const helperHash=createHash('sha256').update(await readFile(`release/Lucent Worship Local-${platform}-${arch}/resources/native-cast/LucentCast.exe`)).digest('hex');
 if(nativeCast.status!=='passed'||nativeCast.validationVersion!==2||nativeCast.appVersion!==version||nativeCast.appAsarSha256!==asarHash||nativeCast.helperSha256!==helperHash||!nativeCast.encodedPixelsVerified||nativeCast.results.length<9)throw Error('This exact Windows native Cast renderer/helper build must pass before publication.');

}
let automaticUpdate=null;
if(['darwin','win32'].includes(platform)){
 automaticUpdate=JSON.parse(await readFile(`evidence/automatic-update-${platform}-${arch}.json`,'utf8'));
 const resources=platform==='darwin'?packaged+'/Lucent Worship Local.app/Contents/Resources':packaged+'/resources';
 const asarHash=createHash('sha256').update(await readFile(resources+'/app.asar')).digest('hex'),helperHash=createHash('sha256').update(await readFile(resources+'/native-cast/'+(platform==='win32'?'LucentCast.exe':'LucentCast'))).digest('hex');
 if(automaticUpdate.status!=='passed'||automaticUpdate.validationVersion!==1||automaticUpdate.version!==version||automaticUpdate.appAsarSha256!==asarHash||automaticUpdate.helperSHA256!==helperHash||automaticUpdate.results?.length<2)throw Error('This exact app must pass automatic upgrade and saved-library preservation before staging.');
}
await mkdir('release/public',{recursive:true});await copyFile(source,resolve('release/public',file));
if(platform==='darwin')await copyFile(`release/Lucent Worship Local-${platform}-${arch}.zip`,resolve('release/public',`Lucent-${version}-${label}.zip`));
if((await stat('release/public/'+file)).size>=2*1024**3)throw Error('Release download exceeds GitHub’s per-file limit.');
await writeFile(`release/public/verification-${label}.json`,JSON.stringify({version,sourceCommit:process.env.GITHUB_SHA||null,platform,arch,node:process.version,os:process.env.RUNNER_OS||platform,osRelease:os.release(),osVersion:os.version(),fuses,nativeServiceRehearsal:results,secureNative,airplayIsolation,securePhone:phone,nativeCast,automaticUpdate,modelSmoke,assistantIncluded:platform==='darwin'&&arch==='arm64'},null,2)+'\n');
console.log('Staged '+file);

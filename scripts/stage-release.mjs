import {copyFile,mkdir,readFile,writeFile,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import os from 'node:os';
const {version}=JSON.parse(await readFile('distribution/version.json','utf8'));
const platform=process.platform,arch=process.arch;
const names={darwin:{arm64:'macOS-Apple-Silicon',x64:'macOS-Intel'},win32:{arm64:'Windows-ARM64',x64:'Windows-x64'},linux:{arm64:'Linux-ARM64',x64:'Linux-x64'}};
const label=names[platform]?.[arch];if(!label)throw Error('Unsupported package target.');
const extension=platform==='darwin'?'dmg':platform==='win32'?'zip':'tar.gz';
const source=`release/Lucent Worship Local-${platform}-${arch}.${extension}`;
const file=`Lucent-${version}-${label}.${extension}`;
const results=JSON.parse(await readFile(`evidence/library-desktop-${platform}-${arch}.json`,'utf8'));
if(results.status!=='passed'||results.results.length!==4)throw Error('The native service rehearsal must pass before staging a download.');
let modelSmoke=null;if(platform==='darwin'&&arch==='arm64'){modelSmoke=JSON.parse(await readFile('evidence/assistant-download-smoke.json','utf8'));if(modelSmoke.status!=='passed')throw Error('The installed model must pass before publishing.');}
await mkdir('release/public',{recursive:true});await copyFile(source,resolve('release/public',file));
if((await stat('release/public/'+file)).size>=2*1024**3)throw Error('Release download exceeds GitHub’s per-file limit.');
await writeFile(`release/public/verification-${label}.json`,JSON.stringify({version,sourceCommit:process.env.GITHUB_SHA||null,platform,arch,node:process.version,os:process.env.RUNNER_OS||platform,osRelease:os.release(),osVersion:os.version(),nativeServiceRehearsal:results,modelSmoke,assistantIncluded:platform==='darwin'&&arch==='arm64'},null,2)+'\n');
console.log('Staged '+file);

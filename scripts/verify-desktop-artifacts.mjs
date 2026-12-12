import assert from 'node:assert/strict';
import {extractFile} from '@electron/asar';
import {readFile,writeFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {verifyDesktopFuses} from './desktop-fuses.mjs';
const results=[];
for(const platform of ['darwin','win32','linux'])for(const arch of ['arm64','x64']){
 const base=`release/Lucent Worship Local-${platform}-${arch}`;
 await verifyDesktopFuses(platform==='darwin'?base+'/Lucent Worship Local.app':base+(platform==='win32'?'/Lucent Worship Local.exe':'/Lucent Worship Local'),platform,arch);
 const resources=platform==='darwin'?base+'/Lucent Worship Local.app/Contents/Resources':base+'/resources',archive=resources+'/app.asar';
 const read=name=>extractFile(archive,name);
 for(const file of ['main','server','preload','network','settings','integrity'])assert.deepEqual(read(file+'.cjs'),await readFile('desktop/'+file+'.cjs'),`${platform}/${arch} ${file}`);
 assert.deepEqual(read('hub.cjs'),await readFile('server/hub.cjs'));
 for(const file of ['LICENSE','THIRD-PARTY-NOTICES.md','THIRD-PARTY-LICENSES.txt'])assert.deepEqual(read(file),await readFile(file));
 assert.deepEqual(read('icon.png'),await readFile('public/icon-512.png'));
 const worker=read('dist/lucent-local-sw.js').toString(),integrity=JSON.parse(worker.match(/const INTEGRITY = (.*);/)[1]);
 for(const[name,hash]of Object.entries(integrity)){const bytes=read('dist'+name);assert.equal(createHash('sha256').update(bytes).digest('hex'),hash);assert.deepEqual(bytes,await readFile('dist'+name));}
 const manifest=JSON.parse(read('dist/manifest.json'));assert.equal(manifest.start_url,'/local-library');assert.equal(manifest.id,'/local-library');
 if(platform==='darwin')assert.ok((await stat(resources+'/electron.icns')).size>1000);
 results.push({platform,arch,verifiedLaunchFiles:Object.keys(integrity).length,runtimeFilesMatchSource:true,licenseNoticesIncluded:true,localManifestEntry:true});
}
await writeFile('evidence/desktop-artifact-integrity.json',JSON.stringify({date:new Date().toISOString(),results,limits:['Byte integrity does not prove an operating system can run the artifact.']},null,2)+'\n');
console.log('All six native packages contain current runtime, verified local launch files, icons and license notices.');

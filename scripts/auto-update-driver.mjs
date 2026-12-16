// Separate parent process for a true cold upgrade. Only synthetic fixture profiles
// created by auto-update-desktop.mjs are accepted by that rehearsal.
import {readFile} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createRequire} from 'node:module';
import {Readable} from 'node:stream';
const {createUpdateInstaller}=createRequire(import.meta.url)('../desktop/update-installer.cjs');
const fixture=JSON.parse(await readFile(process.argv[2],'utf8'));
const installer=createUpdateInstaller({...fixture,request:async()=>new Response(Readable.toWeb(createReadStream(fixture.archive)),{headers:{'content-length':String(fixture.candidate.install.bytes)}}),quit:()=>setTimeout(()=>process.exit(0),20)});
const ready=await installer.prepare(fixture.candidate);if(ready.phase!=='ready')throw Error(ready.message);console.log('PASS downloaded app identity, launch restrictions and staging verified');await installer.install();

/** Development comparison only; not installed startup or app code. */
import {configurations,downloads} from './assistant-model-candidates.mjs';
import {mkdir,rename,rm} from 'node:fs/promises';
import {createReadStream,createWriteStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {Readable} from 'node:stream';import {pipeline} from 'node:stream/promises';
async function digest(path){const hash=createHash('sha256');for await(const bytes of createReadStream(path))hash.update(bytes);return hash.digest('hex');}
await mkdir('release/assistant-downloads',{recursive:true});
const names=process.argv.slice(2).length?process.argv.slice(2):['compact','large'];
for(const name of names){const config=configurations[name];if(!downloads[name])throw Error('Choose compact or large; the original is fetched by assistant:fetch.');try{if(await digest(config.file)===config.sha256){console.log('Verified',config.name);continue;}}catch{}const part=config.file+'.part';console.log('Downloading',config.name);try{const response=await fetch(downloads[name],{signal:AbortSignal.timeout(3600000)});if(!response.ok)throw Error('Download failed: '+response.status);await pipeline(Readable.fromWeb(response.body),createWriteStream(part));if(await digest(part)!==config.sha256)throw Error('Publisher checksum mismatch.');await rename(part,config.file);console.log('Verified',config.name);}catch(error){await rm(part,{force:true});throw error;}}

import {readFile,readdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const directory=process.argv[2]||'release/local-assistant';const files={};
async function walk(prefix){for(const entry of await readdir(directory+'/'+prefix,{withFileTypes:true})){const file=prefix+entry.name;if(entry.isDirectory())await walk(file+'/');else if(entry.isFile()&&file!=='manifest.json')files[file]=createHash('sha256').update(await readFile(directory+'/'+file)).digest('hex');}}
await walk('');if(!files['model.gguf']||!files['runtime/llama-server']||!files['QWEN-LICENSE.txt'])throw Error('Model, runtime and licenses must all be present.');
await writeFile(directory+'/manifest.json',JSON.stringify({platform:'darwin',arch:'arm64',model:'Qwen/Qwen2.5-1.5B-Instruct-GGUF',revision:'91cad51170dc346986eccefdc2dd33a9da36ead9',runtime:'ggml-org/llama.cpp b12909',runtimeArchiveSha256:'13b33f7ce475c97b9030c3873a8d1d0bbbfee70544ea2d177395fb962edddd73',files},null,2));console.log('Staged assistant with '+Object.keys(files).length+' verified files.');

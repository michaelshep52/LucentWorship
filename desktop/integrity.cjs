const {readFileSync}=require('node:fs');
const {resolve,sep}=require('node:path');
const {createHash}=require('node:crypto');
exports.verifyBundledShell=directory=>{
 const base=resolve(directory),worker=readFileSync(resolve(base,'lucent-local-sw.js'),'utf8'),match=worker.match(/const INTEGRITY = (.*);/);
 if(!match)throw new Error('Bundled file integrity is missing. Reinstall a complete Lucent package.');
 const integrity=JSON.parse(match[1]),manifest=JSON.parse(readFileSync(resolve(base,'manifest.json'),'utf8'));
 if(manifest.start_url!=='/local-library'||!integrity['/index.html']||!integrity['/manifest.json']||!manifest.icons?.every(icon=>integrity[icon.src]))throw new Error('Bundled local launch entry is incomplete.');
 for(const [name,expected]of Object.entries(integrity)){const file=resolve(base,'.'+name);if(!name.startsWith('/')||!file.startsWith(base+sep)||typeof expected!=='string'||createHash('sha256').update(readFileSync(file)).digest('hex')!==expected)throw new Error('A bundled app file is missing or damaged. Reinstall Lucent; local library data was not changed.');}
 return {verified:true,files:Object.keys(integrity).length};
};

import {readFile,readdir,writeFile} from 'node:fs/promises';
const lock=JSON.parse(await readFile('package-lock.json','utf8')),notices=['Lucent Worship — bundled production dependency notices\n\nEach dependency retains its own license. Electron/Chromium runtime licenses are supplied separately in desktop bundles.\n'];let copied=0;const missing=[];
for(const [directory,metadata]of Object.entries(lock.packages).sort()){
 if(!directory.startsWith('node_modules/')||metadata.dev===true)continue;
 let pkg,files;try{pkg=JSON.parse(await readFile(directory+'/package.json','utf8'));files=await readdir(directory);}catch{continue;}
 const licenses=files.filter(file=>/^licen[cs]e(?:$|[._-])|^copying(?:$|[._-])|^notice(?:$|[._-])/i.test(file));
 notices.push('\n'+'='.repeat(72)+'\n'+pkg.name+'@'+pkg.version+'\nDeclared license: '+JSON.stringify(pkg.license||metadata.license||'not declared')+'\n');
 if(!licenses.length&&pkg.name==='qrcode-generator'){notices.push(await readFile('distribution/licenses/qrcode-generator.txt','utf8'));copied++;continue;}
 if(!licenses.length){missing.push(pkg.name);notices.push('No standalone license file was installed. Refer to this package’s upstream source for its license.\n');}
 for(const file of licenses){try{const contents=await readFile(directory+'/'+file,'utf8');notices.push('\n'+file+'\n'+contents+'\n');copied++;}catch{/* A matching directory is not a notice file. */}}
}
await writeFile('THIRD-PARTY-LICENSES.txt',notices.join(''));
console.log(`Collected ${copied} dependency license/notice files; ${missing.length} packages do not ship a standalone notice.`);
await writeFile('evidence/dependency-license-summary.json',JSON.stringify({noticeFiles:copied,withoutStandaloneNotice:missing},null,2)+'\n');

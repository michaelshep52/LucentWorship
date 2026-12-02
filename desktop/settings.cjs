const {readFileSync,writeFileSync,renameSync}=require('node:fs');
const path=require('node:path');
exports.readHubSettings=directory=>{try{const value=JSON.parse(readFileSync(path.join(directory,'hub-settings.json'),'utf8'));return {rememberPhoneAccess:value.rememberPhoneAccess===true};}catch{return {rememberPhoneAccess:false};}};
exports.writeHubSettings=(directory,value)=>{const file=path.join(directory,'hub-settings.json'),temporary=file+'.tmp';writeFileSync(temporary,JSON.stringify({rememberPhoneAccess:value.rememberPhoneAccess===true}),{mode:0o600});renameSync(temporary,file);};

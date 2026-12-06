import {mkdtemp,writeFile,copyFile,rm} from 'node:fs/promises';import {spawn} from 'node:child_process';import {resolve} from 'node:path';
const directory=await mkdtemp('/private/tmp/lucent-native-layout-');let child;
try{
 await writeFile(directory+'/routes.json',JSON.stringify({outputs:[0,1,2].map(index=>({url:'http://127.0.0.1:47834/cast/'+(index===2?'b':'a').repeat(64)+'/live.m3u8'}))}),{mode:0o600});
 child=spawn(resolve(process.env.LUCENT_NATIVE_HELPER||'release/native/Lucent Native.app/Contents/MacOS/LucentNative'),['routes-snapshot',directory+'/routes.json'],{stdio:['ignore','pipe','pipe']});let output='',diagnostics='';child.stdout.on('data',bytes=>output+=bytes);child.stderr.on('data',bytes=>{diagnostics=(diagnostics+bytes).slice(-2000);});
 const timer=setTimeout(()=>child.kill('SIGKILL'),15000);let status;try{status=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',resolve);});}finally{clearTimeout(timer);}if(status!==0)throw Error('Native layout preview failed: '+diagnostics);
 await copyFile(directory+'/routes-preview.png','evidence/native-airplay-picker-layout.png');console.log(output.trim());
}finally{child?.kill();await rm(directory,{recursive:true,force:true});}

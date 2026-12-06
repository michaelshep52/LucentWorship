const {request}=require(process.env.LUCENT_TLS_CERT?'node:https':'node:http');
const {readFileSync}=require('node:fs');
const port=Number(process.env.PORT||8080),host=(process.env.LUCENT_ALLOWED_HOSTS||'localhost:8080').split(',')[0].trim();
const options={host:'127.0.0.1',port,path:'/healthz',headers:{Host:host},timeout:3000,...(process.env.LUCENT_TLS_CERT?{servername:new URL('https://'+host).hostname,rejectUnauthorized:true,...(process.env.LUCENT_TLS_CA?{ca:readFileSync(process.env.LUCENT_TLS_CA)}:{})}:{})};
const req=request(options,res=>{res.resume();if(res.statusCode!==200)process.exitCode=1;});req.on('timeout',()=>req.destroy());req.on('error',()=>{process.exitCode=1;});req.end();

const {Bonjour}=require('bonjour-service');
const {isIP}=require('node:net');
const {privateIP}=require('./secure-phone.cjs');
function receiverRecord(service){
 const address=(Array.isArray(service?.addresses)?service.addresses:[]).find(ip=>typeof ip==='string'&&isIP(ip)===4&&privateIP(ip)&&!ip.startsWith('127.'));
 const txt=service?.txt||{},id=String(txt.id||''),capabilities=Number(txt.ca);
 if(!address||service.port!==8009||!/^[-a-zA-Z0-9]{8,100}$/.test(id)||!Number.isSafeInteger(capabilities)||(capabilities&1)!==1)return null;
 const label=String(txt.fn||service.name||'Cast display').replace(/[\x00-\x1f\x7f]/g,'').slice(0,100);
 return {id,host:address,port:8009,label:label||'Cast display',model:String(txt.md||'Google Cast').replace(/[\x00-\x1f\x7f]/g,'').slice(0,100),lastSeen:Date.now()};
}
async function discoverReceivers({duration=6000,createBonjour=onError=>new Bonjour({},onError)}={}){
 const records=new Map();let bonjour,browser,discoveryError;
 try{
  bonjour=createBonjour(error=>{discoveryError=error;});await new Promise((resolve,reject)=>{
   const timer=setTimeout(resolve,duration);
   try{browser=bonjour.find({type:'googlecast'},service=>{let record;try{record=receiverRecord(service);}catch{return;}if(record&&(records.has(record.id)||records.size<64))records.set(record.id,record);});}
   catch(error){clearTimeout(timer);reject(error);}
  });
 }finally{browser?.stop();await new Promise(resolve=>{if(bonjour){const timer=setTimeout(resolve,1000);bonjour.destroy(()=>{clearTimeout(timer);resolve();});}else resolve();});}
 if(discoveryError)throw discoveryError;
 return [...records.values()].sort((a,b)=>a.label.localeCompare(b.label));
}
module.exports={receiverRecord,discoverReceivers};

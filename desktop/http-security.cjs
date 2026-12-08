const os=require('node:os');
const securityHeaders={
 'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin',
 'Cross-Origin-Opener-Policy':'same-origin','X-Permitted-Cross-Domain-Policies':'none',
 'Permissions-Policy':'camera=(), microphone=(), geolocation=(), display-capture=(), usb=(), serial=(), payment=()',
 'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; font-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};
function allowedRequestHost(value,port,allowedHosts=null){
 if(typeof value!=='string'||value.length>255||/[\s/@\\?#]/.test(value))return false;
 let parsed;try{parsed=new URL('http://'+value);if(parsed.pathname!=='/'||parsed.username||parsed.password)return false;}catch{return false;}
 const host=parsed.host.toLowerCase(),configured=(allowedHosts||[]).map(item=>String(item).toLowerCase());
 if(configured.includes(host))return true;
 const names=new Set(['localhost','127.0.0.1','[::1]']);
 if(configured.includes('*')){const hostname=os.hostname().toLowerCase();names.add(hostname);names.add(hostname.endsWith('.local')?hostname:hostname+'.local');for(const network of Object.values(os.networkInterfaces()).flat())if(network?.address){names.add(network.family==='IPv6'?'['+network.address+']':network.address);}}
 return (configured.includes('*')||!allowedHosts)&&names.has(parsed.hostname.toLowerCase())&&Number(parsed.port||80)===port;
}
function isLocalPeer(value=''){const ip=value.replace(/^::ffff:/,'').split('%')[0].toLowerCase();if(ip==='::1'||/^(fc|fd)[a-f0-9]{2}:/.test(ip)||ip.startsWith('fe80:'))return true;const parts=ip.split('.').map(Number);if(parts.length!==4||parts.some(part=>!Number.isInteger(part)||part<0||part>255))return false;return parts[0]===127||parts[0]===10||parts[0]===192&&parts[1]===168||parts[0]===172&&parts[1]>=16&&parts[1]<=31||parts[0]===169&&parts[1]===254||parts[0]===100&&parts[1]>=64&&parts[1]<=127;}
module.exports={securityHeaders,allowedRequestHost,isLocalPeer};

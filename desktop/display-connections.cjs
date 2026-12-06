const {existsSync}=require('node:fs');
const path=require('node:path');
function displayURL(value){const url=new URL(value);const hash=new URLSearchParams(url.hash.slice(1));if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.pathname!=='/local-display'||url.search||(hash.size!==1&&!(hash.size===2&&hash.get('start')==='1'))||!/^[a-f0-9]{64}$/.test(hash.get('key')||''))throw Error('Use a read-only Lucent display link.');return url.toString();}
function browserCastURL(value,{origin,localOrigins=[]}={}){
 const target=new URL(displayURL(value)),local=new URL(origin);
 if(local.protocol!=='http:'||local.hostname!=='127.0.0.1'||local.port!=='47831'||local.pathname!=='/')throw Error('Use the local Lucent host.');
 // Only this host's own advertised origins can be moved to loopback. Remote hubs retain their origin.
 if(target.origin===local.origin||localOrigins.includes(target.origin)){target.protocol=local.protocol;target.host=local.host;}
 target.hash=new URLSearchParams({key:new URLSearchParams(target.hash.slice(1)).get('key'),start:'1'}).toString();
 return target.toString();
}
function systemDisplayURL(platform){if(platform==='darwin')return 'x-apple.systempreferences:com.apple.Displays-Settings.extension';if(platform==='win32')return 'ms-settings:display';throw Error('Open your desktop’s display settings to connect a supported wireless receiver.');}
function chromeLaunch(url,{platform=process.platform,env=process.env,exists=existsSync}={}){
 const target=displayURL(url);
 if(platform==='darwin')return {file:'/usr/bin/open',args:['-a','Google Chrome',target]};
 const choices=platform==='win32'?[env.LOCALAPPDATA&&path.join(env.LOCALAPPDATA,'Google','Chrome','Application','chrome.exe'),env.PROGRAMFILES&&path.join(env.PROGRAMFILES,'Google','Chrome','Application','chrome.exe'),env['PROGRAMFILES(X86)']&&path.join(env['PROGRAMFILES(X86)'],'Google','Chrome','Application','chrome.exe')]:['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/opt/google/chrome/google-chrome'];
 const file=choices.find(value=>value&&exists(value));if(!file)throw Error('Google Chrome is needed for Google Cast. Install Chrome, then try again, or use a browser receiver.');return {file,args:[target]};
}
module.exports={displayURL,browserCastURL,systemDisplayURL,chromeLaunch};

const path = require('node:path');
const {readFileSync}=require('node:fs');
if(Boolean(process.env.LUCENT_TLS_CERT)!==Boolean(process.env.LUCENT_TLS_KEY))throw Error('Configure both LUCENT_TLS_CERT and LUCENT_TLS_KEY.');
const tlsOptions=process.env.LUCENT_TLS_CERT?{cert:readFileSync(process.env.LUCENT_TLS_CERT),key:readFileSync(process.env.LUCENT_TLS_KEY)}:null;
const {createHub,hubHttpHandler}=require('./hub.cjs');
const {startLocalServer} = require('../desktop/server.cjs');
const port = Number(process.env.PORT || 8080);
const allowedHosts = (process.env.LUCENT_ALLOWED_HOSTS || 'localhost:8080,127.0.0.1:8080').split(',').map(value=>value.trim()).filter(Boolean);
if (!Number.isInteger(port) || port < 1 || port > 65535 || !allowedHosts.length) throw new Error('Set a valid PORT and LUCENT_ALLOWED_HOSTS.');
const hub=createHub({directory:process.env.LUCENT_DATA_DIR || '/data'});
const trustedProxyPeers=(process.env.LUCENT_TRUSTED_PROXY_IPS||'').split(',').map(value=>value.trim()).filter(Boolean);
const loopbackProxy=allowedHosts.every(value=>/^(localhost|127(?:\.\d{1,3}){3}|\[::1\])(?::\d+)?$/i.test(value));
startLocalServer(path.join(__dirname, '../dist'), port, {host:'0.0.0.0',allowedHosts,tlsOptions,requestHandler:hubHttpHandler(hub,{trustedProxyPeers,loopbackProxy})}).then(server=>{
  console.log('Lucent local app listening on port '+port);
  const stop=()=>server.close(()=>{hub.close();process.exit(0);});
  process.on('SIGTERM',stop);process.on('SIGINT',stop);
}).catch(error=>{console.error(error.message);process.exit(1);});

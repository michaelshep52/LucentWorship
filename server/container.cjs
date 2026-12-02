const path = require('node:path');
const {createHub,hubHttpHandler}=require('./hub.cjs');
const {startLocalServer} = require('../desktop/server.cjs');
const port = Number(process.env.PORT || 8080);
const allowedHosts = (process.env.LUCENT_ALLOWED_HOSTS || 'localhost:8080,127.0.0.1:8080').split(',').map(value=>value.trim()).filter(Boolean);
if (!Number.isInteger(port) || port < 1 || port > 65535 || !allowedHosts.length) throw new Error('Set a valid PORT and LUCENT_ALLOWED_HOSTS.');
const hub=createHub({directory:process.env.LUCENT_DATA_DIR || '/data'});
startLocalServer(path.join(__dirname, '../dist'), port, {host:'0.0.0.0',allowedHosts,requestHandler:hubHttpHandler(hub)}).then(server=>{
  console.log('Lucent local app listening on port '+port);
  const stop=()=>server.close(()=>{hub.close();process.exit(0);});
  process.on('SIGTERM',stop);process.on('SIGINT',stop);
}).catch(error=>{console.error(error.message);process.exit(1);});

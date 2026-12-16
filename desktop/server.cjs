const { createServer } = require('node:http');
const {createServer:createSecureServer}=require('node:https');
const {securityHeaders,allowedRequestHost,isLocalPeer}=require('./http-security.cjs');
const { readFile,realpath } = require('node:fs/promises');
const { resolve, extname, sep } = require('node:path');

exports.startLocalServer = async function(root, port = 47831, { host = '127.0.0.1', allowedHosts = null, requestHandler = null, localPeersOnly=false, tlsOptions=null } = {}) {
  const base = await realpath(resolve(root));
  const server = (tlsOptions?createSecureServer:createServer)({...tlsOptions,minVersion:'TLSv1.2',handshakeTimeout:10000,maxHeaderSize:16384},async (req, res) => {
    // Headers have arrived. Hub bodies have their own deadline; a completed
    // request may legitimately wait for local inference before its response.
    req.setTimeout(0);
    for(const [key,value]of Object.entries(securityHeaders))res.setHeader(key,value);if(req.socket.encrypted)res.setHeader('Strict-Transport-Security','max-age=86400');
    if(localPeersOnly&&!isLocalPeer(req.socket.remoteAddress)){res.writeHead(403).end();return;}
    // A request already accepted on a keep-alive/partial socket may finish
    // after close() removes the listening address. Fail closed during shutdown.
    const address=server.address();
    if(!address||!server.listening){res.writeHead(503,{Connection:'close'}).end('Lucent is closing. Reconnect after it reopens.');return;}
    const origin = `http://127.0.0.1:${address.port}`;
    if (!allowedRequestHost(req.headers.host,address.port,allowedHosts)) { res.writeHead(403).end(); return; }
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, origin).pathname); }
    catch { res.writeHead(400).end(); return; }
    if (requestHandler) { try { if (await requestHandler(req, res, new URL(req.url, origin))) return; } catch { res.writeHead(503, { 'Content-Type':'application/json' }).end(JSON.stringify({error:'Hub unavailable. Local documents were retained.'})); return; } }
    if (!['GET','HEAD'].includes(req.method)) { res.writeHead(403).end(); return; }
    if (pathname === '/healthz') { res.writeHead(200, { 'Content-Type':'text/plain', 'Cache-Control':'no-store' }).end('ok'); return; }
    if (pathname === '/') { res.writeHead(302, { Location: '/local-library' }).end(); return; }
    const local = /^\/local-(library|audience|display)\/*$/.test(pathname);
    const file = resolve(base, local ? 'index.html' : '.' + pathname);
    if (!file.startsWith(base + sep)) { res.writeHead(403).end(); return; }
    try {
      const actual=await realpath(file);if(!actual.startsWith(base+sep)){res.writeHead(403).end();return;}
      const bytes = await readFile(actual);
      res.writeHead(200, {
        'Content-Type': ({ '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.svg':'image/svg+xml' })[extname(file)] || 'application/octet-stream',
        'Cache-Control':'no-store',
        'X-Content-Type-Options':'nosniff',
        'Content-Security-Policy': securityHeaders['Content-Security-Policy'],
      });
      res.end(req.method === 'HEAD' ? undefined : bytes);
    } catch { res.writeHead(404).end('Local app file not found. Restore matching app files or rebuild this package; library data is stored separately.'); }
  });
  server.headersTimeout=10000;server.requestTimeout=15000;server.keepAliveTimeout=5000;server.maxRequestsPerSocket=1000;server.maxConnections=256;
  // Includes idle/partial headers and unfinished TLS sockets, not only parsed requests.
  server.setTimeout(15000,socket=>socket.destroy());
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, host, resolve); });
  return server;
};

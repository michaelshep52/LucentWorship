const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const { resolve, extname, sep } = require('node:path');

exports.startLocalServer = async function(root, port = 47831, { host = '127.0.0.1', allowedHosts = null, requestHandler = null } = {}) {
  const base = resolve(root);
  const server = createServer(async (req, res) => {
    const origin = `http://127.0.0.1:${server.address().port}`;
    if (!(allowedHosts || [new URL(origin).host]).includes('*') && !(allowedHosts || [new URL(origin).host]).includes(req.headers.host)) { res.writeHead(403).end(); return; }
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
      const bytes = await readFile(file);
      res.writeHead(200, {
        'Content-Type': ({ '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.svg':'image/svg+xml' })[extname(file)] || 'application/octet-stream',
        'Cache-Control':'no-store',
        'X-Content-Type-Options':'nosniff',
        'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      });
      res.end(req.method === 'HEAD' ? undefined : bytes);
    } catch { res.writeHead(404).end('Local app file not found. Restore matching app files or rebuild this package; library data is stored separately.'); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, host, resolve); });
  return server;
};

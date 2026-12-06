import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

/** Cache only the entry's static graph and the two explicitly local route graphs. */
export function localShellPlugin() {
  return {
    name: 'lucent-local-shell',
    apply: 'build',
    enforce: 'post',
    generateBundle: { order: 'post', handler(_options, bundle) {
      const chunks = Object.values(bundle).filter(item => item.type === 'chunk');
      const entry = chunks.find(item => item.isEntry);
      const roots = chunks.filter(item => /\/pages\/Local(?:Library|Audience|Display)\.jsx$/.test(item.facadeModuleId || ''));
      if (!entry || roots.length !== 3) throw new Error('Local shell route graph is incomplete');
      const files = new Set(['index.html', 'manifest.json', 'icon-192.png', 'icon-512.png', 'lucent-mark.svg', 'bibles/engwebp.json', 'bibles/WEB-NOTICE.txt', 'songs/free-catalog.json', 'songs/FREE-SONGS-NOTICE.txt']);
      function visit(chunk) {
        if (files.has(chunk.fileName)) return;
        files.add(chunk.fileName);
        for (const css of chunk.viteMetadata?.importedCss || []) files.add(css);
        for (const name of chunk.imports) {
          const dependency = bundle[name];
          if (!dependency || dependency.type !== 'chunk') throw new Error('Unexpected external local-shell import');
          visit(dependency);
        }
        // Deliberately do not follow dynamic imports into the cloud application.
      }
      [entry, ...roots].forEach(visit);
      // Vite emits explicit local workers as assets, outside static imports.
      for (const [name, label] of [['service-archive-worker', 'archive'], ['office-song-import-worker', 'Office import']]) {
        const workers = Object.values(bundle).filter(item => item.fileName?.startsWith(`assets/${name}-`) && item.fileName.endsWith('.js'));
        if (workers.length !== 1) throw new Error(`The offline ${label} inspection worker is missing.`);
        workers.forEach(worker => files.add(worker.fileName));
      }
      const paths = [...files].sort().map(file => '/' + file);
      const publicFiles = new Set(['manifest.json', 'icon-192.png', 'icon-512.png', 'lucent-mark.svg', 'bibles/engwebp.json', 'bibles/WEB-NOTICE.txt', 'songs/free-catalog.json', 'songs/FREE-SONGS-NOTICE.txt']);
      const integrity = {};
      // Version the complete shell and worker policy, not just hashed asset names.
      // Otherwise an HTML-only update can reuse/overwrite the active cache.
      const hash = createHash('sha256').update(localShellWorker(paths, 'VERSION'));
      for (const file of [...files].sort()) {
        const asset = bundle[file] || (publicFiles.has(file) ? { type: 'asset', source: readFileSync(new URL('../public/' + file, import.meta.url)) } : null);
        if (!asset) throw new Error('Missing offline shell asset: ' + file);
        const source = asset.type === 'chunk' ? asset.code : asset.source;
        integrity['/' + file] = createHash('sha256').update(source).digest('hex');
        hash.update(file).update('\0').update(source);
      }
      const digest = hash.digest('hex').slice(0, 20);
      this.emitFile({ type: 'asset', fileName: 'lucent-local-sw.js', source: localShellWorker(paths, digest, integrity) });
    } },
  };
}

export function localShellWorker(paths, version, integrity = {}) {
  return `const CACHE = ${JSON.stringify('lucent-local-shell-' + version)};
const PATHS = ${JSON.stringify(paths)};
const INTEGRITY = ${JSON.stringify(integrity)};
const allowed = new Set(PATHS);
async function valid(path, response) {
  if (!response || !response.ok) return false;
  if (!INTEGRITY[path]) return true;
  const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('') === INTEGRITY[path];
}
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  try {
    // A partial installation must never become an active offline shell.
    await cache.addAll(PATHS.map(path => new Request(path, {cache:'reload', credentials:'omit', redirect:'error'})));
    for (const path of PATHS) if (!await valid(path, await cache.match(path))) throw new Error('Offline file version mismatch');
  } catch (error) { await caches.delete(CACHE); throw error; }
})()));
// No skipWaiting: an update must not replace assets under an active rehearsal.
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const name of await caches.keys()) {
    if (name.startsWith('lucent-local-shell-') && name !== CACHE) await caches.delete(name);
  }
  await self.clients.claim();
})()));
async function inspect() {
  const cache = await caches.open(CACHE);
  const missing = [];
  for (const path of PATHS) if (!await valid(path, await cache.match(path))) missing.push(path);
  return missing;
}
self.addEventListener('message', event => {
  if (!['lucent-check', 'lucent-repair'].includes(event.data?.type) || !event.ports[0]) return;
  event.waitUntil((async () => {
    try {
      let missing = await inspect();
      if (event.data.type === 'lucent-repair' && missing.length) {
        const cache = await caches.open(CACHE);
        for (const path of missing) {
          const response = await fetch(new Request(path, {cache:'reload', credentials:'omit', redirect:'error'}));
          if (!await valid(path, response)) throw new Error('Offline file version changed. Close Lucent windows and reopen with the local server running to install the update.');
          await cache.put(path, response);
        }
        missing = await inspect();
      }
      event.ports[0].postMessage({ missing, version: CACHE });
    } catch (error) { event.ports[0].postMessage({ error: error.message || 'Offline files could not be checked.' }); }
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.search) return;
  const local = /^\\/local-(library|audience|display)\\/*$/.test(url.pathname);
  const path = request.mode === 'navigate' ? (local ? '/index.html' : null) : (allowed.has(url.pathname) && url.pathname !== '/index.html' ? url.pathname : null);
  if (!path) return;
  // Only preinstalled public static assets. Never store runtime or cloud responses.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(path);
    if (await valid(path, cached)) return cached;
    // Recover exact installed bytes when the local server is available. Never
    // replace an active shell with files from a different build.
    try {
      const response = await fetch(new Request(path, {cache:'reload', credentials:'omit', redirect:'error'}));
      if (await valid(path, response)) { await cache.put(path, response.clone()); return response; }
    } catch { /* Show a usable recovery entry even if no React files remain. */ }
    const navigation = request.mode === 'navigate';
    const message = navigation
      ? '<!doctype html><html lang="en"><meta charset="utf-8"><title>Lucent offline recovery</title><body style="background:#0b0b0f;color:white;font:20px system-ui;padding:2rem"><h1>Offline app files are missing or damaged.</h1><p>Start the local server, then use the recovery link below. Prepare offline launch again after the library opens. Local songs have not been overwritten; restore a backup if browser data was also removed.</p><a style="color:#93c5fd" href="/local-library?recover=1">Recover local launch</a></body></html>'
      : 'Offline app files are missing. Start the local server, reopen /local-library?recover=1 and prepare offline launch again.';
    return new Response(message, {status:503, headers:{'Content-Type':navigation ? 'text/html' : 'text/plain'}});
  })());
});
`;
}

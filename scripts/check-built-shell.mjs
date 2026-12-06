import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const sw=await readFile('dist/lucent-local-sw.js','utf8');
const integrity=JSON.parse(sw.match(/const INTEGRITY = (.*);/)[1]);
for(const [path,expected] of Object.entries(integrity)) {
  const actual=createHash('sha256').update(await readFile('dist'+path)).digest('hex');
  assert.equal(actual,expected,'Offline integrity must match FINAL emitted bytes: '+path);
}
const manifest=JSON.parse(await readFile('dist/manifest.json','utf8'));
assert.equal(manifest.start_url,'/local-library');
for(const file of ['/index.html','/manifest.json',...manifest.icons.map(icon=>icon.src)])assert.ok(integrity[file],'Required launch asset missing: '+file);
assert.ok(Object.keys(integrity).some(file => /^\/assets\/office-song-import-worker-.*\.js$/.test(file)), 'Office import worker must be available after offline preparation');
console.log('Verified final offline shell integrity and local manifest entry:',Object.keys(integrity).length,'files');

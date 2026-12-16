import { localId } from './local-id.js';
const canonical = value => value && typeof value === 'object' ? Array.isArray(value) ? '[' + value.map(canonical).join(',') + ']' : '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}' : JSON.stringify(value);
const same = (a, b) => a && b && a.deleted === b.deleted && canonical(a.document) === canonical(b.document);
/** Persist only sync cursors; documents remain in revision-protected IndexedDB. */
export function createLibrarySync({ library, request, storage, onState = (_state) => {} }) {
  let busy = false, conflicts = [], hubId = '', stopped = false;
  const cursors = () => { try { return JSON.parse(storage.getItem('lucent-sync:' + hubId) || '{}'); } catch { throw new Error('Sync progress cannot be read. Local records were preserved.'); } };
  const remember = (key, localRevision, serverVersion) => { const state = cursors(); state[key] = { localRevision, serverVersion }; storage.setItem('lucent-sync:' + hubId, JSON.stringify(state)); };
  const notify = state => { if (!stopped) onState(state); };
  async function sync() {
    if (busy || stopped) return; busy = true; conflicts = [];
    try {
      const inventory = await request('inventory');
      if (!/^[a-f0-9]{64}$/.test(inventory?.hubId) || !Array.isArray(inventory.records) || inventory.records.length > 10000 || inventory.records.some(record => !record || !['songs','presentations','setlists','scripture'].includes(record.collection) || typeof record.id !== 'string' || record.id.length > 200 || record.key !== `${record.collection}:${record.id}` || !Number.isSafeInteger(record.version) || record.version < 1)) throw new Error('Unsupported hub inventory. Local records were preserved.');
      hubId = inventory.hubId; let needsRetry = false;
      const remote = new Map(inventory.records.map(record => [record.key, record]));
      const local = new Map((await library.snapshot()).filter(record=>record.collection!=='restorepoints').map(record => [record.key, record]));
      const state = cursors();
      for (const key of new Set([...local.keys(), ...remote.keys()])) {
        if (stopped) return;
        const here = local.get(key), there = remote.get(key), base = state[key] || { localRevision: 0, serverVersion: 0 };
        const changedHere = (here?.revision || 0) !== base.localRevision;
        const changedThere = (there?.version || 0) !== base.serverVersion;
        if (!changedHere && !changedThere) continue;
        try {
          if (!here && there) { const incoming = await request('document.get', { collection: there.collection, id: there.id }); const applied = await library.applyRemote(incoming, { expectedRevision: 0 }); remember(key, applied.revision, incoming.version); }
          else if (changedHere && !changedThere) {
            const saved = await request('document.put', { collection: here.collection, id: here.id, document: here.document, deleted: here.deleted, expectedVersion: base.serverVersion });
            remember(key, here.revision, saved.version);
          } else {
            if (!there) throw new Error('Hub history is missing. Local documents were retained; check the hub backup.');
            const incoming = await request('document.get', { collection: there.collection, id: there.id });
            if (same(here, incoming)) remember(key, here.revision, incoming.version);
            else if (changedHere) conflicts.push({ key, local: here, remote: incoming });
            else { const applied = await library.applyRemote(incoming, { expectedRevision: here?.revision || 0 }); remember(key, applied.revision, incoming.version); }
          }
        } catch (error) {
          if (error.status === 409 || error.name === 'RevisionConflictError') { needsRetry = true; notify({ phase: 'retry', message: 'A document changed during sync. Retrying without overwriting edits.' }); continue; }
          throw error;
        }
      }
      const latest = cursors(); needsRetry = needsRetry || (await library.snapshot()).some(record => record.collection!=='restorepoints'&&latest[record.key]?.localRevision !== record.revision);
      notify({ phase: conflicts.length ? 'conflict' : needsRetry ? 'retry' : 'synced', conflicts: [...conflicts], message: conflicts.length ? 'Some documents changed on both devices. Choose how to preserve them.' : needsRetry ? 'New or concurrent saves are waiting for the next sync check.' : 'Saved documents checked with the hub. Unsaved drafts stay on this device.' });
    } catch (error) { notify({ phase: 'offline', conflicts: [...conflicts], message: (error.message || 'Hub unavailable.') + ' Local saved edits are retained and will retry.' }); }
    finally { busy = false; }
  }
  return { sync, stop() { stopped = true; }, async resolve(key, keepBoth) {
    if (busy) throw new Error('Wait for the current sync check.');
    const conflict = conflicts.find(item => item.key === key); if (!conflict) throw new Error('That conflict changed. Check sync again.');
    const latest = await request('document.get', { collection: conflict.remote.collection, id: conflict.remote.id });
    if (latest.version !== conflict.remote.version) throw new Error('The hub copy changed again. Check sync before choosing a version.');
    const result = await library.applyRemote(latest, { expectedRevision: conflict.local?.revision || 0, copyId: keepBoth ? localId() : null });
    remember(key, result.revision, latest.version); await sync();
  } };
}

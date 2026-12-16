import {MAX_BACKUP_BYTES,MAX_BACKUP_RECORDS,assertBackupTextSizes} from './backup-limits.js';
export {MAX_BACKUP_BYTES,MAX_BACKUP_SET_BYTES} from './backup-limits.js';
import {sha256} from '../media-core.js';
import { localId } from '../local-id.js';
/** Local-first document repository. No account, network, or Supabase dependency.
 * Driver transactions must serialize read/write work and roll back on failure.
 * Media bytes are deliberately outside this document-only foundation.
 */
const fingerprint=value=>sha256(new TextEncoder().encode(JSON.stringify(value)));
const COLLECTIONS = new Set(['songs', 'presentations', 'scripture', 'setlists', 'restorepoints']);
export class RevisionConflictError extends Error {
  constructor() { super('This item changed. Reload it before saving.'); this.name = 'RevisionConflictError'; }
}
export class DuplicateImportError extends Error {
  constructor(record){super('This exact file was already imported. The saved song was kept.');this.name='DuplicateImportError';this.record=structuredClone(record);}
}
function keyFor(collection, id) {
  if (!COLLECTIONS.has(collection)) throw new Error('Unsupported local collection.');
  if (typeof id !== 'string' || !id.trim() || id.length > 200) throw new Error('A valid local item ID is required.');
  return `${collection}:${id}`;
}
function documentCopy(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('A document object is required.');
  // Reject non-JSON values rather than silently losing fields during backup.
  const seen = new Set();
  const check = (v,depth=0) => {
    if(depth>500)throw new Error('Document nesting exceeds the local safety limit.');
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return;
    if (typeof v === 'number' && Number.isFinite(v)) return;
    if (typeof v !== 'object' || seen.has(v) || (!Array.isArray(v) && Object.getPrototypeOf(v) !== Object.prototype && Object.getPrototypeOf(v) !== null)) throw new Error('Document must contain finite, acyclic JSON data only.');
    if (Object.getOwnPropertySymbols(v).length) throw new Error('Symbol fields cannot be backed up as JSON.');
    if (Array.isArray(v) && Array.from({ length: v.length }, (_, index) => index).some(index => !Object.hasOwn(v, index))) throw new Error('Sparse arrays cannot be backed up without loss.');
    seen.add(v);
    for (const field of Object.values(v)) check(field,depth+1);
    seen.delete(v);
  };
  check(value);
  const text = JSON.stringify(value);
  if (new TextEncoder().encode(text).byteLength > 2 * 1024 * 1024) throw new Error('Document exceeds the 2 MiB local limit; store media separately.');
  return JSON.parse(text);
}
function requireRevision(revision) {
  if (!Number.isSafeInteger(revision) || revision < 0 || revision >= Number.MAX_SAFE_INTEGER) throw new Error('An explicit non-negative expected revision is required.');
}
const BACKUP_FORMAT = 'lucent-local-library';
const BACKUP_VERSION = 1;

function parseBackup(text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).byteLength > MAX_BACKUP_BYTES) throw new Error('Backup must be JSON text no larger than 16 MiB.');
  let backup;
  try { backup = JSON.parse(text); } catch { throw new Error('Backup is not valid JSON.'); }
  if (!backup || backup.format !== BACKUP_FORMAT || ![1, 2].includes(backup.version) || backup.scope !== 'documents-only') throw new Error('Unsupported Lucent backup format, version, or scope.');
  if (backup.version === 2 && (typeof backup.backupId !== 'string' || !backup.backupId || !Number.isSafeInteger(backup.partCount) || backup.partCount < 2 || backup.partCount > 1024 || !Number.isSafeInteger(backup.partIndex) || backup.partIndex < 1 || backup.partIndex > backup.partCount)) throw new Error('Invalid multipart backup metadata.');
  if (!Array.isArray(backup.records) || backup.records.length > 10000) throw new Error('Backup must contain at most 10,000 document records.');
  const keys = new Set();
  for (const record of backup.records) {
    if (!record || typeof record !== 'object' || Array.isArray(record)) throw new Error('Invalid backup record.');
    const key = keyFor(record.collection, record.id);
    if (record.key !== key || keys.has(key)) throw new Error('Backup contains inconsistent or duplicate identities.');
    keys.add(key);
    if (!Number.isSafeInteger(record.revision) || record.revision < 1) throw new Error('Backup contains an invalid revision.');
    if (typeof record.deleted !== 'boolean' || typeof record.updatedAt !== 'string' || !Number.isFinite(Date.parse(record.updatedAt))) throw new Error('Backup contains invalid state metadata.');
    const document = documentCopy(record.document);
    if (document.id !== record.id) throw new Error('Backup document identity does not match its record.');
  }
  return backup;
}
function parseBackupFiles(input) {
  const texts = typeof input === 'string' ? [input] : input;
  if (!Array.isArray(texts) || !texts.length || texts.length > 1024) throw new Error('Select one complete backup, including all of its parts.');
  assertBackupTextSizes(texts);
  const parts = texts.map(parseBackup);
  const first = parts[0];
  if (first.version === 1) {
    if (parts.length !== 1) throw new Error('Select only one backup set at a time.');
    return first;
  }
  const indices = new Set(), keys = new Set(), records = [];
  for (const part of parts) {
    if (part.version !== 2 || part.backupId !== first.backupId || part.partCount !== first.partCount || part.exportedAt !== first.exportedAt || indices.has(part.partIndex)) throw new Error('Backup parts are mixed or duplicated. Select all files from one backup set.');
    indices.add(part.partIndex);
    for (const record of part.records) {
      if (keys.has(record.key)) throw new Error('Backup contains duplicate document identities across parts.');
      if(records.length>=MAX_BACKUP_RECORDS)throw new Error('Backup set exceeds 50,000 records. Nothing was restored.');
      keys.add(record.key); records.push(record);
    }
  }
  if (indices.size !== first.partCount) throw new Error(`Backup is incomplete: select all ${first.partCount} parts before restoring.`);
  return { ...first, records };
}
export function inspectLocalLibraryBackup(text) {
  const { records, version } = parseBackupFiles(text);
  const collections = Object.fromEntries([...COLLECTIONS].map(collection => [collection, { active: 0, deleted: 0 }]));
  for (const record of records) collections[record.collection][record.deleted ? 'deleted' : 'active']++;
  return { version, scope: 'documents-only', includesMediaBytes: false, totalRecords: records.length, collections };
}

export function createLocalLibrary(driver, { now = () => new Date().toISOString(), onCommit = (_detail) => {} } = {}) {
  const commit = async (work, reason = 'local') => { const result = await driver.transaction('readwrite', work); try { onCommit({ reason }); } catch {} return result; };
  const remoteCopy = remote => {
    const key = keyFor(remote?.collection, remote?.id);
    if (!Number.isSafeInteger(remote.version) || remote.version < 1 || typeof remote.deleted !== 'boolean' || typeof remote.updatedAt !== 'string' || !Number.isFinite(Date.parse(remote.updatedAt))) throw new Error('Invalid hub document metadata.');
    const document = documentCopy(remote.document); if (document.id !== remote.id) throw new Error('Hub document identity does not match.'); return { key, document };
  };
  return {
    /** An original and its replacement commit together; quota errors and stale edits change neither. */
    async saveWithRestorePoint(collection,id,document,{expectedRevision,batchId}) {
      if(!['songs','presentations','setlists'].includes(collection)||typeof batchId!=='string'||!batchId||batchId.length>100)throw Error('Choose a supported local batch.');
      requireRevision(expectedRevision);if(document?.id!==undefined&&document.id!==id)throw Error('Document ID does not match its local ID.');const key=keyFor(collection,id),stored=documentCopy({...document,id}),backupId=localId();
      return commit(async tx=>{
        const previous=await tx.get(key);if(!previous||previous.deleted||previous.revision!==expectedRevision)throw new RevisionConflictError();
        const backup=documentCopy({id:backupId,kind:'local-restore-point',schemaVersion:1,batchId,sourceCollection:collection,sourceId:id,afterRevision:expectedRevision+1,afterFingerprint:fingerprint(stored),original:previous});
        const point={key:keyFor('restorepoints',backupId),collection:'restorepoints',id:backupId,revision:1,deleted:false,updatedAt:now(),document:backup};
        const record={...previous,document:stored,revision:expectedRevision+1,updatedAt:now()};await tx.put(point);await tx.put(record);return {record,restorePoint:point};
      },'maintenance');
    },
    /** Later edits must never be overwritten by undoing an older repair. */
    async restorePoint(id) {
      const key=keyFor('restorepoints',id);return commit(async tx=>{
        const point=await tx.get(key),data=point?.document;if(!point||point.deleted||data?.kind!=='local-restore-point'||data.schemaVersion!==1)throw Error('This restore point is no longer available.');
        if(!['songs','presentations','setlists'].includes(data.sourceCollection))throw Error('Unsupported restore point.');
        const sourceKey=keyFor(data.sourceCollection,data.sourceId),current=await tx.get(sourceKey);
        if(!current||current.deleted||current.revision!==data.afterRevision&&(!data.afterFingerprint||fingerprint(current.document)!==data.afterFingerprint))throw new RevisionConflictError();
        if(data.original?.key!==sourceKey||data.original.id!==data.sourceId||data.original.collection!==data.sourceCollection)throw Error('Invalid restore point identity.');
        const document=documentCopy(data.original.document);if(document.id!==data.sourceId)throw Error('Invalid original document identity.');
        const restored={...current,document,revision:current.revision+1,updatedAt:now()};await tx.put(restored);await tx.put({...point,deleted:true,revision:point.revision+1,updatedAt:now()});return restored;
      },'maintenance');
    },
    /** Create a service and archive its misclassified song in one atomic transaction. */
    /** @param {string} songId @param {string} serviceId @param {any} document @param {{expectedRevision:number}} options */
    async moveSongToService(songId,serviceId,document,{expectedRevision}) {
      requireRevision(expectedRevision);
      const sourceKey=keyFor('songs',songId),targetKey=keyFor('setlists',serviceId);
      const stored=documentCopy({...document,id:serviceId});
      if(stored.kind!=='local-setlist'||stored.imported_song_id!==songId)throw Error('A matching imported service is required.');
      return commit(async tx=>{
        const source=await tx.get(sourceKey),existing=await tx.get(targetKey);
        if(!source)throw Error('The source song is no longer available.');
        if(existing&&existing.document.imported_song_id!==songId)throw new RevisionConflictError();
        if(existing?.deleted)throw Error('The previous service is archived. Restore it before moving this source again.');
        if(source.deleted&&existing)return {service:structuredClone(existing),source:structuredClone(source)};
        if(source.deleted||source.revision!==expectedRevision)throw new RevisionConflictError();
        const target=existing||{key:targetKey,collection:'setlists',id:serviceId,revision:1,deleted:false,updatedAt:now(),document:stored};
        const archived={...source,revision:source.revision+1,deleted:true,updatedAt:now()};
        await tx.put(target);await tx.put(archived);
        return {service:structuredClone(target),source:structuredClone(archived)};
      },'classification');
    },
    async snapshot() { return driver.transaction('readonly', async tx => structuredClone(await tx.getAll())); },
    async applyRemote(remote, { expectedRevision, copyId = null }) {
      requireRevision(expectedRevision); const { key, document } = remoteCopy(remote);
      return commit(async tx => {
        const previous = await tx.get(key); if ((previous?.revision ?? 0) !== expectedRevision) throw new RevisionConflictError();
        if (copyId) {
          if (!previous) throw new Error('There is no local copy to preserve.');
          const copyKey = keyFor(remote.collection, copyId); if (copyKey === key || await tx.get(copyKey)) throw new RevisionConflictError();
          const copyDocument = documentCopy({ ...previous.document, id: copyId, ...(typeof previous.document.title === 'string' ? { title: previous.document.title.slice(0, 180) + ' (device copy)' } : {}) });
          await tx.put({ ...structuredClone(previous), key: copyKey, id: copyId, revision: 1, updatedAt: now(), document: copyDocument });
        }
        const record = { key, collection: remote.collection, id: remote.id, revision: expectedRevision + 1, deleted: remote.deleted, updatedAt: remote.updatedAt, document }; await tx.put(record); return structuredClone(record);
      }, 'sync');
    },
    async exportBackup() {
      const records = await driver.transaction('readonly', async tx => structuredClone(await tx.getAll()));
      records.sort((a, b) => a.key.localeCompare(b.key));
      const text = JSON.stringify({ format: BACKUP_FORMAT, version: BACKUP_VERSION, scope: 'documents-only', exportedAt: now(), records });
      // Validate our own export before returning a purported backup.
      try { parseBackup(text); }
      catch (error) { throw new Error(error.message + ' Use Download document backup to export a complete multipart backup.'); }
      return text;
    },
    async exportBackupFiles() {
      // One transaction gives every file the same consistent library snapshot.
      const records = await driver.transaction('readonly', async tx => structuredClone(await tx.getAll()));
      if(records.length>MAX_BACKUP_RECORDS)throw new Error('Backup set exceeds 50,000 records. Export individual services or keep a full profile backup.');
      records.sort((a, b) => a.key.localeCompare(b.key));
      const exportedAt = now(), backupId = localId();
      const groups = [[]]; let bytes = 1024;
      for (const record of records) {
        const size = new TextEncoder().encode(JSON.stringify(record)).byteLength + 1;
        if (size + 1024 > MAX_BACKUP_BYTES) throw new Error('A backup record exceeds 16 MiB; it was not exported.');
        if (bytes + size > MAX_BACKUP_BYTES || groups.at(-1).length === 10000) { groups.push([]); bytes = 1024; }
        groups.at(-1).push(record); bytes += size;
      }
      if (groups.length > 1024) throw new Error('Backup exceeds 1024 files. Nothing was exported.');
      const texts = groups.map((group, index) => JSON.stringify({ format: BACKUP_FORMAT, version: groups.length === 1 ? 1 : 2, scope: 'documents-only', exportedAt, ...(groups.length > 1 ? { backupId, partIndex: index + 1, partCount: groups.length } : {}), records: group }));
      parseBackupFiles(texts);
      return texts;
    },
    async restoreIntoEmptyLibrary(text) {
      const backup = parseBackupFiles(text);
      const summary = inspectLocalLibraryBackup(text);
      return commit(async tx => {
        if ((await tx.getAll()).length) throw new Error('Restore requires an empty local library. Existing records, including deleted items, will not be overwritten.');
        for (const record of backup.records) await tx.put(structuredClone(record));
        return summary;
      }, 'restore');
    },
    async get(collection, id) {
      const key = keyFor(collection, id);
      return driver.transaction('readonly', async tx => {
        const record = await tx.get(key);
        return record && !record.deleted ? structuredClone(record) : null;
      });
    },
    async list(collection, { includeDeleted = false } = {}) {
      keyFor(collection, '_validate_');
      return driver.transaction('readonly', async tx => (await tx.getAll())
        .filter(record => record.collection === collection && (includeDeleted || !record.deleted))
        .sort((a, b) => a.id.localeCompare(b.id)).map(record => structuredClone(record)));
    },
    /**
     * @param {string} collection
     * @param {string} id
     * @param {Record<string, unknown>} document
     * @param {{ expectedRevision?: number, uniqueImportHash?: string }} options
     */
    async save(collection, id, document, { expectedRevision, uniqueImportHash } = {}) {
      const key = keyFor(collection, id);
      requireRevision(expectedRevision);
      if(uniqueImportHash!==undefined&&!/^[a-f0-9]{64}$/.test(uniqueImportHash))throw new Error('A valid import fingerprint is required.');
      const data = documentCopy(document);
      if (data.id !== undefined && data.id !== id) throw new Error('Document ID does not match its local ID.');
      // The durable document includes its identity. Enforce the same byte limit
      // here that backup inspection/restore uses, including that added field.
      const storedDocument = documentCopy({ ...data, id });
      if(uniqueImportHash&&(!Array.isArray(storedDocument.import_sources)||!storedDocument.import_sources.some(source=>source?.sha256===uniqueImportHash)))throw new Error('The song does not contain its expected import fingerprint.');
      return commit(async tx => {
        if(uniqueImportHash){const duplicate=(await tx.getAll()).find(record=>record.collection===collection&&record.document.lucent_library_section===storedDocument.lucent_library_section&&Array.isArray(record.document.import_sources)&&record.document.import_sources.some(source=>source?.sha256===uniqueImportHash));if(duplicate)throw new DuplicateImportError(duplicate);}
        const previous = await tx.get(key);
        if ((previous?.revision ?? 0) !== expectedRevision) throw new RevisionConflictError();
        if (previous?.deleted) throw new Error('This item is deleted. Restore it explicitly before editing.');
        const record = { key, collection, id, revision: expectedRevision + 1, deleted: false, updatedAt: now(), document: storedDocument };
        await tx.put(record);
        return structuredClone(record);
      });
    },
    /**
     * @param {string} collection
     * @param {string} id
     * @param {boolean} deleted
     * @param {{ expectedRevision?: number }} options
     */
    async setDeleted(collection, id, deleted, { expectedRevision } = {}) {
      const key = keyFor(collection, id);
      requireRevision(expectedRevision);
      if (typeof deleted !== 'boolean') throw new Error('Deletion state must be boolean.');
      return commit(async tx => {
        const previous = await tx.get(key);
        if (!previous) throw new Error('Local item was not found.');
        if (previous.revision !== expectedRevision) throw new RevisionConflictError();
        if (previous.deleted === deleted) return structuredClone(previous);
        const record = { ...previous, deleted, revision: expectedRevision + 1, updatedAt: now() };
        await tx.put(record);
        return structuredClone(record);
      });
    },
  };
}

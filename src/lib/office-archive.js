import { inflateSync } from 'fflate';

export const MAX_OFFICE_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_OFFICE_EXPANDED_BYTES = 64 * 1024 * 1024;
const MAX_XML_BYTES = 4 * 1024 * 1024;
const decoder = new TextDecoder('utf-8', { fatal: true });
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let bit = 0; bit < 8; bit++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
  return n >>> 0;
});
export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Only selected XML is inflated. Validate all directory entries, including ignored media.
 * Fixed output buffers, CRC checks and a terminable worker also cover dishonest ZIP sizes.
 * ZIP64/encrypted archives are unnecessary for the bounded Office export import path.
 */
export function readOfficeArchive(bytes, select) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength < 22 || bytes.byteLength > MAX_OFFICE_FILE_BYTES) throw Error('Choose an Office export no larger than 20 MiB.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = n => view.getUint16(n, true), u32 = n => view.getUint32(n, true);
  let end = bytes.length - 22;
  while (end >= Math.max(0, bytes.length - 65557) && u32(end) !== 0x06054b50) end--;
  if (end < 0 || end < bytes.length - 65557 || end + 22 + u16(end + 20) !== bytes.length) throw Error('This is not a complete DOCX or PPTX export. Download the file again.');
  const count = u16(end + 10), size = u32(end + 12), start = u32(end + 16);
  if (u16(end + 4) || u16(end + 6) || count !== u16(end + 8) || !count || count > 3000 || start + size !== end) throw Error('Split, ZIP64 or unusually large Office archives are not supported.');
  const contents = Object.create(null), names = new Set();
  let offset = start, expanded = 0, xmlTotal = 0;
  for (let index = 0; index < count; index++) {
    if (offset + 46 > end || u32(offset) !== 0x02014b50) throw Error('The Office archive directory is damaged.');
    const flags = u16(offset + 8), method = u16(offset + 10), crc = u32(offset + 16), compressed = u32(offset + 20), original = u32(offset + 24);
    const nameLength = u16(offset + 28), extraLength = u16(offset + 30), commentLength = u16(offset + 32), local = u32(offset + 42);
    const next = offset + 46 + nameLength + extraLength + commentLength;
    if (next > end || !nameLength || nameLength > 300) throw Error('The Office archive has an invalid entry.');
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    if (names.has(name) || /[\\\x00-\x1f]/.test(name) || name.startsWith('/') || name.split('/').some(part => part === '..' || part === '.') || flags & 65 || ![0, 8].includes(method) || u16(offset + 34)) throw Error('The Office archive contains duplicate, unsafe or encrypted entries.');
    names.add(name);
    expanded += original;
    if (expanded > MAX_OFFICE_EXPANDED_BYTES || compressed > bytes.length || original === 0xffffffff || local + 30 > start || u32(local) !== 0x04034b50) throw Error('Office exports may expand to at most 64 MiB. Use a smaller export.');
    const data = local + 30 + u16(local + 26) + u16(local + 28);
    if (u16(local + 6) !== flags || u16(local + 8) !== method || data + compressed > start || u16(local + 26) !== nameLength || !bytes.subarray(local + 30, local + 30 + nameLength).every((byte, i) => byte === bytes[offset + 46 + i])) throw Error('The Office archive has inconsistent file headers.');
    const selection=select(name);
    if (selection) {
      const binary=selection==='bytes';if(!binary)xmlTotal += original;
      if (!binary&&(original > MAX_XML_BYTES || xmlTotal > 16 * 1024 * 1024)) throw Error('The Office export contains too much XML text. Split it into smaller files.');
      const input = bytes.subarray(data, data + compressed);
      const output = method === 0 ? input : inflateSync(input, { out: new Uint8Array(original) });
      if (output.length !== original || crc32(output) !== crc) throw Error(`The Office export has a damaged part: ${name}. Download it again.`);
      contents[name] = binary?output.slice():decoder.decode(output);
    }
    offset = next;
  }
  if (offset !== end) throw Error('The Office archive directory is inconsistent.');
  return { contents, names: [...names] };
}

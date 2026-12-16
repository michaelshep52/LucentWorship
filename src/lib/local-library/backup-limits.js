/** Whole-set limits apply before reading files and again before parsing/restoring. */
export const MAX_BACKUP_BYTES=16*1024*1024;
export const MAX_BACKUP_SET_BYTES=256*1024*1024;
export const MAX_BACKUP_FILES=1024;
export const MAX_BACKUP_RECORDS=50000;
export function assertBackupFileSizes(files){
 if(!Array.isArray(files)||!files.length||files.length>MAX_BACKUP_FILES)throw Error('Select one complete backup, with at most 1,024 parts.');
 let total=0;for(const file of files){if(!Number.isSafeInteger(file?.size)||file.size<1||file.size>MAX_BACKUP_BYTES)throw Error('Each document backup part must be no larger than 16 MiB.');total+=file.size;if(total>MAX_BACKUP_SET_BYTES)throw Error('The complete document backup exceeds 256 MiB. Use smaller service packages or a full profile backup; nothing was restored.');}
}
export function assertBackupTextSizes(texts){
 let total=0;for(const text of texts){if(typeof text!=='string'||text.length>MAX_BACKUP_BYTES)throw Error('Each document backup part must be JSON text no larger than 16 MiB.');total+=text.length;if(total>MAX_BACKUP_SET_BYTES)throw Error('The complete document backup exceeds 256 MiB. Nothing was restored.');}
 total=0;for(const text of texts){total+=new TextEncoder().encode(text).byteLength;if(total>MAX_BACKUP_SET_BYTES)throw Error('The complete document backup exceeds 256 MiB. Nothing was restored.');}
}
export async function readDocumentBackupFiles(files){assertBackupFileSizes(files);const texts=[];for(const file of files){const text=await file.text();if(new TextEncoder().encode(text).byteLength!==file.size)throw Error('A backup file changed while reading it. Select the original complete backup again.');texts.push(text);}assertBackupTextSizes(texts);return texts;}

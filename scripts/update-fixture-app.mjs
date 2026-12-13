// Build an older-version synthetic app for update preservation checks. It uses
// the same hardened runtime and never modifies the installed app or user data.
import {spawn} from 'node:child_process';
import {cp,mkdir,rm} from 'node:fs/promises';
import {constants} from 'node:fs';
import {resolve} from 'node:path';
const child=spawn(process.execPath,['scripts/package-desktop.mjs','--app-only','--upgrade-fixture'],{stdio:'inherit'});const status=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',resolve);});if(status!==0)throw Error('Could not build the upgrade fixture.');
const source=resolve(`release/Lucent Worship Local-${process.platform}-${process.arch}`),destination=resolve('release/upgrade-fixture');await rm(destination,{recursive:true,force:true});await mkdir(destination,{recursive:true});await cp(source,destination,{recursive:true,verbatimSymlinks:true,mode:constants.COPYFILE_FICLONE});

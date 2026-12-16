import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {DatabaseSync} from 'node:sqlite';import {createHash} from 'node:crypto';import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
const {createHub}=createRequire(import.meta.url)('../server/hub.cjs'),hash=value=>createHash('sha256').update(value).digest('hex');
test('HTTPS migration retains local host access but rejects old or plaintext-issued network credentials and old finite codes',()=>{
 const directory=mkdtempSync(join(tmpdir(),'lucent-secure-migration-')),legacy='d'.repeat(64),old=new DatabaseSync(join(directory,'hub.sqlite'));
 old.exec("CREATE TABLE credentials(hash TEXT PRIMARY KEY,role TEXT NOT NULL,label TEXT NOT NULL DEFAULT '',createdAt TEXT NOT NULL DEFAULT '');CREATE TABLE pairing(hash TEXT PRIMARY KEY,expires INTEGER NOT NULL);");old.prepare('INSERT INTO credentials(hash,role) VALUES(?,?)').run(hash(legacy),'operator');old.prepare('INSERT INTO pairing VALUES(?,?)').run(hash('old-finite-code'),Date.now()+600000);old.close();let hub=createHub({directory,setupCode:'new-setup'});
 try{
 hub.command('document.put',{collection:'songs',id:'retained',expectedVersion:0,deleted:false,document:{id:'retained',title:'Synthetic retained service'}},legacy);
 assert.throws(()=>hub.command('inventory',{},legacy,{minimumCredentialGeneration:2}),/older pairing/);assert.ok(hub.command('inventory',{},legacy));assert.throws(()=>hub.command('pair',{code:'old-finite-code'}),/invalid or expired/);
 const secure=hub.command('pair',{code:hub.createPairCode()},'',{secure:true,peer:'192.168.1.8'}).token;assert.equal(hub.command('document.get',{collection:'songs',id:'retained'},secure,{minimumCredentialGeneration:2}).document.title,'Synthetic retained service');
 const plaintext=hub.command('pair',{code:hub.createPairCode()},'',{secure:false,peer:'192.168.1.9'}).token;assert.throws(()=>hub.command('inventory',{},plaintext,{minimumCredentialGeneration:2}),/older pairing/);
 hub.close();hub=createHub({directory});assert.ok(hub.command('inventory',{},secure,{minimumCredentialGeneration:2}));assert.ok(hub.command('inventory',{},legacy));
 }finally{hub.close();rmSync(directory,{recursive:true,force:true});}
});

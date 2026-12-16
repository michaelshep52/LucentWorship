const {DatabaseSync}=require('node:sqlite');
const {randomBytes,createHash}=require('node:crypto');
const {chmodSync,mkdirSync,writeFileSync,unlinkSync,readFileSync,appendFileSync,renameSync,existsSync,statSync}=require('node:fs');
const path=require('node:path');
const {readNativeDisplayStatus}=require('./native-display-status.cjs');
const collections=new Set(['songs','presentations','setlists','scripture']);
const token=()=>randomBytes(32).toString('hex');
const hash=value=>createHash('sha256').update(value).digest('hex');
function failure(status,message){return Object.assign(new Error(message),{status});}
function keyFor(collection,id){if(!collections.has(collection)||typeof id!=='string'||!id.trim()||id.length>200)throw failure(400,'Invalid document identity.');return `${collection}:${id}`;}
function documentText(document,id){
 if(!document||typeof document!=='object'||Array.isArray(document)||document.id!==id)throw failure(400,'Document identity is invalid.');
 const validate=(value,depth=0)=>{if(depth>500)throw failure(400,'Document nesting is too deep.');if(typeof value==='number'&&!Number.isFinite(value))throw failure(400,'Document numbers must be finite.');if(value&&typeof value==='object')for(const item of Object.values(value))validate(item,depth+1);};validate(document);
 const text=JSON.stringify(document);if(Buffer.byteLength(text)>2*1024*1024)throw failure(413,'Document exceeds 2 MiB. Local edits were not changed.');return text;
}
const MAX_MEDIA=100*1024*1024,MEDIA_CHUNK=384*1024;
function mediaRef(value){if(!value||!/^[a-f0-9]{64}$/.test(value.id)||!Number.isSafeInteger(value.size)||value.size<1||value.size>MAX_MEDIA||typeof value.name!=='string'||value.name.length>255||!['image/png','image/jpeg','image/webp','image/gif','video/mp4','video/webm'].includes(value.type)||value.kind!==(value.type.startsWith('video/')?'video':'image'))throw failure(400,'Invalid media reference. Use supported media up to 100 MiB.');return {id:value.id,type:value.type,kind:value.kind,size:value.size,name:value.name};}
function appearance(value={}){
 if(!value||typeof value!=='object'||Array.isArray(value))throw failure(400,'Invalid appearance.');
 const s={background_color:'#000000',text_color:'#ffffff',font_px:48,text_align:'center',...value};
 if(typeof s.background_color!=='string'||typeof s.text_color!=='string'||!/^#[0-9a-f]{6}$/i.test(s.background_color)||!/^#[0-9a-f]{6}$/i.test(s.text_color)||!Number.isInteger(s.font_px)||s.font_px<24||s.font_px>96||!['left','center','right'].includes(s.text_align))throw failure(400,'Invalid appearance.');
 if(s.background_motion!==undefined&&!['none','aurora','waves','particles','ribbons','orbits','prism'].includes(s.background_motion)||s.transition!==undefined&&!['none','fade','rise','zoom'].includes(s.transition)||s.cue_key!==undefined&&(typeof s.cue_key!=='string'||s.cue_key.length>200))throw failure(400,'Invalid slide effects.');
 if(s.background_palette!==undefined&&!['violet','ocean','forest','ember','rose','gold','indigo','teal','plum','copper','ice','silver'].includes(s.background_palette)||s.background_pan!==undefined&&typeof s.background_pan!=='boolean'||s.countdown_overlay!==undefined&&!['none','ring','corners','horizon'].includes(s.countdown_overlay))throw failure(400,'Invalid stock background.');
 if(s.media_time!==undefined&&(!Number.isFinite(s.media_time)||s.media_time<0||s.media_time>86400))throw failure(400,'Invalid video position.');
 return {background_color:s.background_color,text_color:s.text_color,font_px:s.font_px,text_align:s.text_align,...(s.background_motion?{background_motion:s.background_motion}:{}),...(s.background_palette?{background_palette:s.background_palette}:{}),...(s.background_pan!==undefined?{background_pan:s.background_pan}:{}),...(s.countdown_overlay?{countdown_overlay:s.countdown_overlay}:{}),...(s.transition?{transition:s.transition}:{}),...(s.cue_key?{cue_key:s.cue_key}:{}),...(s.background_media?{background_media:mediaRef(s.background_media)}:{}),...(s.media_time!==undefined?{media_time:s.media_time}:{})};
}
function frame(value){
 if(!value||typeof value.content!=='string'||value.content.length>2000||typeof value.blank!=='boolean')throw failure(400,'Invalid display frame.');
 return {content:value.blank?'':value.content,blank:value.blank,style:appearance(value.blank?undefined:value.style)};
}
const black=()=>({content:'',blank:true,style:appearance()});
// Playback position advances within a cue; it is not a new slide identity.
const cueIdentity=value=>JSON.stringify({...value,style:{...value.style,media_time:undefined}});
exports.createHub=function({directory,setupCode,clock=()=>performance.now(),wallClock=()=>Date.now(),openDisplays=null,assistant=null,onDisplayCountChange=null,nativeDisplays=null}={}){
 mkdirSync(directory,{recursive:true,mode:0o700});try{chmodSync(directory,0o700);}catch{}
 const db=new DatabaseSync(path.join(directory,'hub.sqlite'),{timeout:5000});
 db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL); CREATE TABLE IF NOT EXISTS credentials(hash TEXT PRIMARY KEY,role TEXT NOT NULL); CREATE TABLE IF NOT EXISTS pairing(hash TEXT PRIMARY KEY,expires INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS display_pairing(hash TEXT PRIMARY KEY,role TEXT NOT NULL,expires INTEGER NOT NULL,uses INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS documents(key TEXT PRIMARY KEY,collection TEXT NOT NULL,id TEXT NOT NULL,version INTEGER NOT NULL,deleted INTEGER NOT NULL,updatedAt TEXT NOT NULL,document TEXT NOT NULL);');
 try{for(const name of ['hub.sqlite','hub.sqlite-wal','hub.sqlite-shm'])chmodSync(path.join(directory,name),0o600);}catch{}
 const credentialColumns=new Set(db.prepare('PRAGMA table_info(credentials)').all().map(column=>column.name));if(!credentialColumns.has('label'))db.exec("ALTER TABLE credentials ADD COLUMN label TEXT NOT NULL DEFAULT ''");if(!credentialColumns.has('createdAt'))db.exec("ALTER TABLE credentials ADD COLUMN createdAt TEXT NOT NULL DEFAULT ''");
 if(!credentialColumns.has('generation'))db.exec('BEGIN IMMEDIATE; ALTER TABLE credentials ADD COLUMN generation INTEGER NOT NULL DEFAULT 1; DELETE FROM pairing WHERE expires<>9007199254740991; DELETE FROM display_pairing; COMMIT;');
 db.exec('CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY,metadata TEXT NOT NULL)');
 const mediaDirectory=path.join(directory,'media');mkdirSync(mediaDirectory,{recursive:true});const uploads=new Map(),verifiedMedia=new Map();
 const getSetting=key=>db.prepare('SELECT value FROM settings WHERE key=?').get(key)?.value;
 const putSetting=(key,value)=>db.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)').run(key,value);
 const transact=work=>{db.exec('BEGIN IMMEDIATE');try{const result=work();db.exec('COMMIT');return result;}catch(error){db.exec('ROLLBACK');throw error;}};
 if(!getSetting('hubId'))transact(()=>{putSetting('hubId',token());const code=setupCode||randomBytes(12).toString('hex');db.prepare('INSERT INTO pairing VALUES(?,?)').run(hash(code),Number.MAX_SAFE_INTEGER);writeFileSync(path.join(directory,'pairing-code'),code+'\n',{mode:0o600,flag:'w'});});
 const hubId=getSetting('hubId'),epoch=token();let live=null;const viewers=new Map(),nativeViewers=new Set();const pairAttempts=new Map(),displayAttempts=new Map();
 const limitAttempts=(attempts,limit,peer)=>{const now=wallClock();for(const[key,times]of attempts){const recent=times.filter(time=>now-time<60000);if(!recent.length)attempts.delete(key);else attempts.set(key,recent);}const key=typeof peer==='string'?peer.slice(0,100):'local';if(!attempts.has(key)&&attempts.size>=512)throw failure(429,'Pairing is busy. Retry later.');const recent=attempts.get(key)||[];if(recent.length>=limit)throw failure(429,'Too many pairing attempts. Wait one minute.');recent.push(now);attempts.set(key,recent);};
 const issuePairCode=()=>{db.prepare('DELETE FROM pairing WHERE expires<?').run(wallClock());if(db.prepare('SELECT COUNT(*) AS count FROM pairing').get().count>=32)throw failure(429,'Too many active pairing codes. Use an existing code or wait for it to expire.');const code=randomBytes(5).toString('hex').toUpperCase();db.prepare('INSERT INTO pairing VALUES(?,?)').run(hash(code),wallClock()+10*60000);return code;};
 const getDisplaySetup=()=>{try{const value=JSON.parse(getSetting('displaySetup')||'null');if([1,2,3].includes(value?.count)&&Number.isSafeInteger(value.revision)&&value.revision>0)return value;}catch{}return {count:null,revision:0};};
 const setDisplaySetup=async args=>{if(![1,2,3].includes(args.count))throw failure(400,'Choose one, two or three displays.');const current=getDisplaySetup();if(args.expectedRevision!==current.revision)throw failure(409,'Display settings changed. Reopen Settings before saving.');if(current.count===args.count)return current;const next={count:args.count,revision:current.revision+1};putSetting('displaySetup',JSON.stringify(next));await onDisplayCountChange?.(args.count);return next;};
 const rowRecord=row=>row?{key:row.key,collection:row.collection,id:row.id,version:row.version,deleted:Boolean(row.deleted),updatedAt:row.updatedAt,document:JSON.parse(row.document)}:null;
 const auth=credential=>{if(typeof credential!=='string'||!/^[a-f0-9]{64}$/.test(credential))throw failure(401,'Pair this device with the hub.');const role=db.prepare('SELECT role FROM credentials WHERE hash=?').get(hash(credential))?.role;if(!role)throw failure(401,'Pairing was revoked or is invalid.');return {role,identity:hash(credential)};};
 const owner=credential=>{const user=auth(credential);if(user.role!=='operator')throw failure(403,'This link cannot edit the library or control outputs.');return user;};
 const fresh=()=>live&&clock()>=live.last&&clock()-live.last<4000;
 const createViewerLinks=(generation=2)=>transact(()=>{if(db.prepare('SELECT COUNT(*) AS count FROM credentials').get().count>4093)throw failure(429,'Too many paired devices or display links. Revoke unused display links before creating more.');const result={joinCodes:{},expiresInSeconds:600};db.prepare('DELETE FROM display_pairing WHERE expires<?').run(wallClock());for(const role of ['audience','aux','musician']){const value=token(),code=randomBytes(5).toString('hex').toUpperCase();db.prepare('INSERT INTO credentials(hash,role,generation) VALUES(?,?,?)').run(hash(value),role,generation);db.prepare('INSERT INTO display_pairing VALUES(?,?,?,?)').run(hash(code),role,wallClock()+600000,role==='audience'?2:1);result[role]=value;result.joinCodes[role]=code;}return result;});
 function command(operation,args={},credential='',context={}){
  const generation=context.secure===true||context.peer===undefined||['127.0.0.1','::1','::ffff:127.0.0.1'].includes(context.peer)?2:1;
  if(operation==='info')return {hubId,epoch,version:1,displaySetup:getDisplaySetup(),capabilities:{mediaProtocol:1,hostDisplays:typeof openDisplays==='function',twoDisplaySetup:typeof openDisplays==='function'}};
  if(operation==='pair'){
   if(db.prepare('SELECT COUNT(*) AS count FROM credentials').get().count>=4096||db.prepare("SELECT COUNT(*) AS count FROM credentials WHERE role='operator'").get().count>=100)throw failure(429,'Too many paired controllers. Remove an unused controller from the host before pairing another.');
   const now=wallClock();limitAttempts(pairAttempts,20,context.peer);
   if(typeof args.code!=='string'||args.code.length>128)throw failure(401,'Pairing code is invalid or expired.');
   const issued=transact(()=>{const code=db.prepare('SELECT expires FROM pairing WHERE hash=?').get(hash(args.code.trim()));if(!code||code.expires<now)throw failure(401,'Pairing code is invalid or expired.');const value=token();db.prepare('INSERT INTO credentials(hash,role,generation) VALUES(?,?,?)').run(hash(value),'operator',generation);db.prepare('UPDATE credentials SET label=?,createdAt=? WHERE hash=?').run(typeof args.label==='string'?args.label.trim().slice(0,80):'Paired controller',new Date(wallClock()).toISOString(),hash(value));db.prepare('DELETE FROM pairing WHERE hash=? OR expires=?').run(hash(args.code.trim()),Number.MAX_SAFE_INTEGER);return value;});
   try{unlinkSync(path.join(directory,'pairing-code'));}catch{}return {token:issued,hubId,epoch};
  }
  if(operation==='display.pair'){
   if(db.prepare('SELECT COUNT(*) AS count FROM credentials').get().count>=4096)throw failure(429,'Too many paired devices. Revoke unused display links from the host.');
   const now=wallClock();limitAttempts(displayAttempts,30,context.peer);
   if(typeof args.code!=='string'||!/^[a-f0-9]{10}$/i.test(args.code.trim()))throw failure(401,'Display code is invalid or expired. Ask the operator for a new code.');
   return transact(()=>{const identity=hash(args.code.trim().toUpperCase()),code=db.prepare('SELECT role,expires,uses FROM display_pairing WHERE hash=?').get(identity);if(!code||code.expires<now||code.uses<1)throw failure(401,'Display code is invalid, expired or already used. Ask the operator for a new code.');const value=token();db.prepare('INSERT INTO credentials(hash,role,generation) VALUES(?,?,?)').run(hash(value),code.role,generation);db.prepare('UPDATE display_pairing SET uses=uses-1 WHERE hash=?').run(identity);return {token:value,role:code.role,hubId,epoch};});
  }
  if(context.minimumCredentialGeneration===2&&typeof credential==='string'&&/^[a-f0-9]{64}$/.test(credential)){const stored=db.prepare('SELECT generation FROM credentials WHERE hash=?').get(hash(credential));if(stored&&stored.generation<2)throw failure(401,'This older pairing cannot use secure phone access. Pair again at the HTTPS address; saved content was retained.');}
  if(operation==='media.stat'||operation==='media.get'){
   const user=auth(credential);if(!/^[a-f0-9]{64}$/.test(args.id))throw failure(400,'Invalid media identity.');
   if(user.role!=='operator'&&(!fresh()||live[user.role]?.style?.background_media?.id!==args.id))throw failure(403,'Display media access is limited to its current live frame.');
   const row=db.prepare('SELECT metadata FROM media WHERE id=?').get(args.id),file=path.join(mediaDirectory,args.id);if(!row||!existsSync(file))throw failure(404,'Background is not available on this hub. Reconnect its saved source and retry.');const reference=JSON.parse(row.metadata),fileState=statSync(file);if(fileState.size!==reference.size)throw failure(404,'Stored media is incomplete. Reconnect the source device to repair it.');
   if(operation==='media.stat'){const signature=[fileState.size,fileState.mtimeMs,fileState.ctimeMs,fileState.ino].join(':');if(verifiedMedia.get(reference.id)!==signature){if(createHash('sha256').update(readFileSync(file)).digest('hex')!==reference.id)throw failure(404,'Hub background is damaged. Reconnect the source device to repair it.');if(verifiedMedia.size>=256)verifiedMedia.delete(verifiedMedia.keys().next().value);verifiedMedia.set(reference.id,signature);}return reference;}
   if(!Number.isSafeInteger(args.offset)||args.offset<0||args.offset>=reference.size||args.offset%MEDIA_CHUNK)throw failure(400,'Invalid media chunk.');
   const {openSync,readSync,closeSync}=require('node:fs'),fd=openSync(file,'r'),buffer=Buffer.alloc(Math.min(MEDIA_CHUNK,reference.size-args.offset));try{if(readSync(fd,buffer,0,buffer.length,args.offset)!==buffer.length)throw failure(503,'Media read was incomplete.');}finally{closeSync(fd);}return {data:buffer.toString('base64')};
  }
  if(operation==='display.read'){
   const {role,identity}=auth(credential);if(!['audience','aux','musician'].includes(role))throw failure(403,'Use a read-only display link.');
   if(typeof args.viewerId!=='string'||!/^[a-zA-Z0-9-]{1,100}$/.test(args.viewerId))throw failure(400,'Invalid screen identity.');
   const viewerKey=identity+':'+args.viewerId;
   if(viewers.size>=100&&!viewers.has(viewerKey))for(const[id,viewer]of viewers)if(clock()-viewer.last>10000)viewers.delete(id);
   if(!nativeViewers.has(identity)&&(viewers.size<100||viewers.has(viewerKey)))viewers.set(viewerKey,{id:args.viewerId,role,last:clock(),sequence:Number.isSafeInteger(args.sequence)?args.sequence:-1,error:typeof args.error==='string'?args.error.slice(0,200):'',ready:args.ready===true,visible:args.visible===true,epoch:typeof args.epoch==='string'?args.epoch:null,runId:typeof args.runId==='string'?args.runId:null});
   const current=fresh();const output=current?(role==='audience'?live.audience:role==='aux'?live.aux:live.musician):black();
   if(output.style?.background_media&&args.mediaProtocol!==1){const viewer=viewers.get(viewerKey);if(viewer){viewer.ready=false;viewer.error='Refresh this display to load media backgrounds.';}return {hubId,epoch,role,runId:current?live.runId:null,sequence:current?live.sequence:-1,...black()};}
   return {hubId,epoch,role,runId:current?live.runId:null,sequence:current?live.sequence:-1,...(role==='aux'&&[1,2].includes(getDisplaySetup().count)?black():output)};
  }
  const user=owner(credential);
  if(operation==='display.setup.get')return getDisplaySetup();
  if(operation==='display.setup.set')return setDisplaySetup(args);
  if(operation==='media.put'){
   const reference=mediaRef(args.reference);if(typeof args.data!=='string'||args.data.length>MEDIA_CHUNK*4/3+4||!Number.isSafeInteger(args.offset)||args.offset<0||args.offset%MEDIA_CHUNK||args.offset>=reference.size)throw failure(400,'Invalid media chunk.');const bytes=Buffer.from(args.data,'base64');if(bytes.toString('base64')!==args.data||bytes.length!==Math.min(MEDIA_CHUNK,reference.size-args.offset))throw failure(400,'Media chunk is incomplete or invalid.');
   const key=user.identity+reference.id,present=db.prepare('SELECT metadata FROM media WHERE id=?').get(reference.id);if(present&&!uploads.has(key)){const existing=JSON.parse(present.metadata);if(existing.size!==reference.size||existing.type!==reference.type)throw failure(409,'Media identity conflict. Existing media was not overwritten.');const file=path.join(mediaDirectory,reference.id);if(existsSync(file)&&statSync(file).size===reference.size&&createHash('sha256').update(readFileSync(file)).digest('hex')===reference.id)return {complete:true};}
   for(const[key,upload]of uploads)if(wallClock()-upload.touched>15*60000){try{unlinkSync(upload.file);}catch{}uploads.delete(key);}
   let upload=uploads.get(key);if(!upload){if(args.offset!==0)throw failure(409,'Media transfer restarted. Retry from the beginning.');if(uploads.size>=8)throw failure(429,'Too many incomplete media transfers. Retry later.');const file=path.join(mediaDirectory,key+'.part');writeFileSync(file,Buffer.alloc(0),{mode:0o600});upload={file,received:0,reference,touched:wallClock()};uploads.set(key,upload);}
   if(upload.reference.size!==reference.size||upload.reference.type!==reference.type)throw failure(409,'Media transfer metadata changed.');
   if(args.offset<upload.received){const stored=readFileSync(upload.file).subarray(args.offset,args.offset+bytes.length);if(!stored.equals(bytes))throw failure(409,'A retried chunk differs. Nothing was overwritten.');return {complete:false};}
   if(args.offset!==upload.received)throw failure(409,'Media chunks must arrive in order.');appendFileSync(upload.file,bytes);upload.received+=bytes.length;upload.touched=wallClock();
   if(upload.received===reference.size){if(createHash('sha256').update(readFileSync(upload.file)).digest('hex')!==reference.id){unlinkSync(upload.file);uploads.delete(key);throw failure(400,'Media checksum failed. No background was saved.');}renameSync(upload.file,path.join(mediaDirectory,reference.id));db.prepare('INSERT OR REPLACE INTO media VALUES(?,?)').run(reference.id,JSON.stringify(reference));uploads.delete(key);return {complete:true};}return {complete:false};
  }
  if(operation==='assistant.status')return assistant?.status()||{available:false};
  if(operation==='assistant.cancel')return assistant?.cancel()||{cancelled:true};
  if(operation==='assistant.plan'){if(fresh())throw failure(409,'Stop the live rehearsal before preparing a service.');if(!assistant)throw failure(501,'This host does not include the local assistant.');return Promise.resolve().then(()=>assistant.plan(args)).catch(error=>{throw failure(422,error.message);});}
  if(operation==='pair.create')return {code:issuePairCode(),expiresInSeconds:600};
  if(operation==='viewers.create')return createViewerLinks(generation);
  if(operation==='host.open-displays'){if(typeof openDisplays!=='function')throw failure(501,'This hub has no native display windows. Use read-only receiver links or open outputs on your host computer.');const configured=getDisplaySetup().count;const count=args.count===undefined?(configured||3):args.count;if(configured&&count!==configured)throw failure(409,'Change the layout in Display settings before opening a different number of displays.');if(![1,2,3].includes(count))throw failure(400,'Choose one or two lyric displays, or three displays including chords.');const links=createViewerLinks(generation);return Promise.resolve().then(()=>openDisplays(links,{count})).then(()=>({...links,opened:count})).catch(()=>{throw failure(503,'Some display windows could not open. Check the host computer and retry.');});}
  if(operation==='viewers.revoke'){transact(()=>{db.prepare("DELETE FROM credentials WHERE role!='operator'").run();db.prepare('DELETE FROM display_pairing').run();});viewers.clear();return {revoked:true};}
  if(operation==='inventory')return {hubId,records:db.prepare('SELECT key,collection,id,version FROM documents ORDER BY key').all()};
  if(operation==='document.get')return rowRecord(db.prepare('SELECT * FROM documents WHERE key=?').get(keyFor(args.collection,args.id)));
  if(operation==='document.put'){
   const key=keyFor(args.collection,args.id);if(!Number.isSafeInteger(args.expectedVersion)||args.expectedVersion<0||args.expectedVersion>=Number.MAX_SAFE_INTEGER||typeof args.deleted!=='boolean')throw failure(400,'Invalid expected document version.');const text=documentText(args.document,args.id);
   return transact(()=>{const previous=db.prepare('SELECT * FROM documents WHERE key=?').get(key);if(args.mediaProtocol!==1&&(text.includes('\"background_media\":')||previous?.document.includes('\"background_media\":')))throw failure(426,'Refresh or update Lucent on this device before editing services with media. The saved hub copy was retained.');if((previous?.version||0)!==args.expectedVersion)throw failure(409,'The hub document changed. Both copies were preserved.');if(!previous&&db.prepare('SELECT COUNT(*) AS count FROM documents').get().count>=10000)throw failure(413,'The hub limit is 10,000 documents. Local copies were retained.');
    const version=args.expectedVersion+1,updatedAt=new Date(wallClock()).toISOString();db.prepare('INSERT OR REPLACE INTO documents VALUES(?,?,?,?,?,?,?)').run(key,args.collection,args.id,version,args.deleted?1:0,updatedAt,text);return rowRecord(db.prepare('SELECT * FROM documents WHERE key=?').get(key));});
  }
  if(operation==='live.start'){
   assistant?.stop();
   if(args.mediaProtocol!==1&&db.prepare('SELECT COUNT(*) AS count FROM media').get().count)throw failure(426,'Refresh or update Lucent before controlling this media-enabled hub.');
   if(typeof args.runId!=='string'||!/^[a-zA-Z0-9-]{1,100}$/.test(args.runId))throw failure(400,'Invalid live session.');
   if(fresh()&&live.owner===user.identity&&live.runId===args.runId)return {runId:live.runId,epoch};
   if(fresh()&&(live.owner!==user.identity||live.runId!==args.runId)&&!args.takeover)throw failure(409,'Another operator is controlling the displays. Use Take over display outputs only when intended.');
   live={owner:user.identity,runId:args.runId,sequence:0,frameSequence:{audience:0,aux:0,musician:0},last:clock(),audience:black(),aux:black(),musician:black()};return {runId:live.runId,epoch};
  }
  if(operation==='live.publish'){
   if(!fresh()||live.owner!==user.identity||args.runId!==live.runId)throw failure(409,'Display control changed or the hub restarted. Go Live again.');
   if(!Number.isSafeInteger(args.sequence)||args.sequence<=live.sequence)throw failure(409,'Old display update was refused.');
   const audience=frame(args.audience),aux=frame(args.aux),musician=frame(args.musician||black()),frames={audience,aux,musician},frameSequence={...live.frameSequence};
   // Identical transport heartbeats do not invalidate a displayed cue. A changed
   // role frame does, even when another role's content remains unchanged.
   for(const role of ['audience','aux','musician'])if(cueIdentity(frames[role])!==cueIdentity(live[role]))frameSequence[role]=args.sequence;
   live={...live,sequence:args.sequence,frameSequence,last:clock(),...frames};return {sequence:live.sequence,epoch};
  }
  if(operation==='live.stop'){if(live&&live.owner===user.identity&&args.runId===live.runId)live=null;return {stopped:true};}
  if(operation==='live.status')return {active:Boolean(fresh()),runId:fresh()?live.runId:null,program:fresh()?{audience:live.audience,aux:live.aux,musician:live.musician,sequence:live.sequence,remainingMs:Math.max(0,4000-(clock()-live.last))}:null,nativeDisplays:readNativeDisplayStatus(nativeDisplays),viewers:[...viewers.values()].map(viewer=>({id:viewer.id,role:viewer.role,ageMs:Math.max(0,clock()-viewer.last),sequence:viewer.sequence,error:viewer.error,ready:viewer.ready,visible:viewer.visible,current:Boolean(fresh()&&viewer.epoch===epoch&&viewer.runId===live.runId&&viewer.sequence>0&&viewer.sequence>=live.frameSequence[viewer.role]&&viewer.sequence<=live.sequence)}))};
  throw failure(404,'Unknown hub action.');
 }
 return {command,hubId,createNativeViewerKeys:credential=>{owner(credential);const keys=createViewerLinks();for(const role of ['audience','aux','musician'])nativeViewers.add(hash(keys[role]));return keys;},revokeNativeViewerKeys:keys=>{for(const role of ['audience','aux','musician'])if(typeof keys?.[role]==='string'){nativeViewers.delete(hash(keys[role]));db.prepare("DELETE FROM credentials WHERE hash=? AND role!='operator'").run(hash(keys[role]));}for(const code of Object.values(keys?.joinCodes||{}))if(typeof code==='string')db.prepare('DELETE FROM display_pairing WHERE hash=?').run(hash(code));},listDevices:credential=>{const current=owner(credential).identity;return db.prepare("SELECT hash AS id,role,label,createdAt FROM credentials WHERE role='operator' ORDER BY rowid DESC").all().map(device=>({...device,current:device.id===current}));},revokeDevice:(id,credential)=>{const current=owner(credential).identity;if(typeof id!=='string'||!/^([a-f0-9]{64})$/.test(id))throw failure(400,'Choose a paired device.');if(id===current)throw failure(409,'Keep this host paired. You can remove other devices here.');db.prepare('DELETE FROM credentials WHERE hash=?').run(id);if(live?.owner===id)live=null;viewers.clear();return {revoked:true};},getDisplaySetup,setDisplaySetup,isLive:()=>Boolean(fresh()),close:()=>db.close(),createPairCode:issuePairCode};
};
exports.hubHttpHandler=function(hub,{minimumCredentialGeneration=0,trustedProxyPeers=[],loopbackProxy=false}={}){
 if(!Array.isArray(trustedProxyPeers)||trustedProxyPeers.some(peer=>typeof peer!=='string'||!require('node:net').isIP(peer)))throw Error('Trusted proxies must be explicit IP addresses.');
 const proxies=new Set(trustedProxyPeers);let inflight=0;return async(req,res,url)=>{
 if(url.pathname!=='/api/hub/command')return false;
 const respond=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}).end(JSON.stringify(value));};
 const peer=(req.socket.remoteAddress||'').replace(/^::ffff:/,''),secure=req.socket.encrypted===true||proxies.has(peer)&&req.headers['x-forwarded-proto']==='https';
 // Docker's loopback-only port publication crosses its bridge. This exception
 // is configured only when *every* allowed Host is loopback, never for LAN mode.
 const localProxy=loopbackProxy===true&&/^(localhost|127(?:\.\d{1,3}){3}|\[::1\])(?::\d+)?$/i.test(req.headers.host||'');
 if(!secure&&!localProxy&&!/^(127(?:\.\d{1,3}){3}|::1)$/.test(peer)){res.setHeader('Connection','close');respond(426,{error:'Use HTTPS for phone, library and display control. Open the secure address shown by Lucent.'});return true;}
 if(req.method!=='POST'){respond(405,{error:'Use POST for hub actions.'});return true;}
 if(req.headers['sec-fetch-site']==='cross-site'||req.headers.origin&&req.headers.origin!==`http://${req.headers.host}`&&req.headers.origin!==`https://${req.headers.host}`){respond(403,{error:'Use the hub address directly.'});return true;}
 if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type']))){respond(415,{error:'JSON required.'});return true;}
 if(inflight>=32){res.setHeader('Retry-After','1');respond(503,{error:'The local hub is busy. Retry shortly.'});return true;}
 if(Number(req.headers['content-length'])>3*1024*1024){res.setHeader('Connection','close');respond(413,{error:'Hub request exceeds 3 MiB.'});return true;}
 inflight++;const timer=setTimeout(()=>req.destroy(),10000);timer.unref?.();
 try{let bytes=0;const chunks=[];for await(const chunk of req){bytes+=chunk.length;if(bytes>3*1024*1024)throw failure(413,'Hub request exceeds 3 MiB.');chunks.push(chunk);}clearTimeout(timer);const body=JSON.parse(Buffer.concat(chunks).toString());if(!body||typeof body!=='object'||Array.isArray(body)||typeof body.operation!=='string'||body.operation.length>80||body.args!==undefined&&(!body.args||typeof body.args!=='object'||Array.isArray(body.args)))throw failure(400,'Invalid hub request.');const bearer=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization||'')?.[1]||'';const result=await hub.command(body.operation,body.args,bearer,{peer:req.socket.remoteAddress,secure,minimumCredentialGeneration:Math.max(minimumCredentialGeneration,secure?2:0)});respond(200,{result});}
 catch(error){if(!res.destroyed)respond(error.status||400,{error:error.status?error.message:'Hub operation failed. Local documents were retained.'});}finally{clearTimeout(timer);inflight--;}return true;
};
};

// Shared native relay validation; this is not an HTTP command.
exports.sanitizeAudienceFrame=frame;

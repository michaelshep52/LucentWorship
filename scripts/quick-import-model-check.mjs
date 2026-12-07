import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';import {createRequire} from 'node:module';
import {bulkSongDraft} from '../src/lib/bulk-song-commit.js';
import {importReviewPrompt,validateImportReview} from '../src/lib/import-ai-review.js';
const {createAssistant}=createRequire(import.meta.url)('../server/assistant.cjs');
await mkdir('evidence',{recursive:true});const assistant=createAssistant({directory:resolve('release/local-assistant')});let result,status='failed';const started=Date.now();
try{
 const doc=bulkSongDraft({kind:'chart',title:'Synthetic model review',fileName:'Synthetic.txt',chartText:'Title: Synthetic model review\nVerse 1\nC\nA synthetic song for an import check\nG\nAnother original line',warnings:['Check the order of the two chart lines.'],source:{sha256:'a'.repeat(64),kind:'chart',name:'Synthetic.txt'}});
 const original=JSON.stringify(doc),prompt=importReviewPrompt(doc);assert.ok(prompt.length<=3000);assert.equal((await assistant.status()).available,true);result=validateImportReview(await assistant.plan({purpose:'import-review',catalog:[],prompt}),doc);assert.equal(JSON.stringify(doc),original);assert.equal(result.status,'complete');status='passed';console.log('PASS Bundled local Qwen model returned validated advisory JSON from synthetic import samples; original text was unchanged.');
}finally{assistant.stop();await writeFile('evidence/quick-import-local-model.json',JSON.stringify({date:new Date().toISOString(),status,model:'Qwen2.5 1.5B Instruct · Q4_K_M',durationMs:Date.now()-started,result,limits:['Synthetic text only; no private library, no cloud model and no accuracy/whole-song certification.','Actual local inference, separate from the browser AI test double.']},null,2)+'\n');}

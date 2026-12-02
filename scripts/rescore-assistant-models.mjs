import {readFile,writeFile} from 'node:fs/promises';
import {scoreAssistantCase} from './assistant-comparison-score.mjs';
const bible=JSON.parse(await readFile('public/bibles/engwebp.json','utf8')),catalog=JSON.parse(await readFile('public/songs/free-catalog.json','utf8')).songs;
const tasks=JSON.parse(await readFile('release/model-comparison/small-prompts.json','utf8'));
for(const variant of process.argv.slice(2)){
 const file='evidence/model-comparison-'+variant+'.json',evidence=JSON.parse(await readFile(file,'utf8'));for(const result of evidence.results){if(!result.raw)continue;try{if(result.finishReason==='length')throw Error('Generation exceeded its token budget.');scoreAssistantCase(tasks.find(task=>task.id===result.id),JSON.parse(result.raw),bible,catalog);if(!result.passed)result.initialScoringError=result.error;result.passed=true;delete result.error;}catch(error){result.passed=false;result.error=error.message;}}
 evidence.scoring='Exact requested logical order, duration, song identity and Bible verse coverage; separate items for consecutive Scripture verses are accepted.';if(evidence.status!=='resource-limited')evidence.status=evidence.results.length===tasks.length&&evidence.results.every(x=>x.passed)?'passed':'failed';await writeFile(file,JSON.stringify(evidence,null,2)+'\n');console.log(variant,evidence.status,evidence.results.filter(x=>x.passed).length+'/'+evidence.results.length+' attempted; '+tasks.length+' total cases');
}

import {validateAssistantPurpose,resolveServicePlan} from '../src/lib/service-assistant-plan.js';
export function scoreAssistantCase(task,plan,bible,freeCatalog){
 validateAssistantPurpose(plan,task.purpose);
 const types=plan.items.map(x=>x.type).filter((type,index,all)=>type!=='scripture'||index===0||all[index-1]!=='scripture');
 if(JSON.stringify(types)!==JSON.stringify(task.types))throw Error('Wrong item order/types: '+plan.items.map(x=>x.type).join(', '));
 if(task.seconds&&!plan.items.some(x=>x.type==='countdown'&&x.seconds===task.seconds))throw Error('Incorrect or missing countdown duration.');
 if(task.song&&!plan.items.some(x=>x.type==='song'&&x.title===task.song))throw Error('Incorrect song reference.');
 const resolved=resolveServicePlan(plan,[],bible,freeCatalog);if(resolved.warnings.length)throw Error(resolved.warnings.join('; '));
 if(['scripture-picture','full-service'].includes(task.id)){const references=resolved.document.items.flatMap(item=>item.slides).filter(slide=>slide.scripture?.page===1).map(slide=>slide.scripture.reference);if(JSON.stringify(references)!==JSON.stringify(['John 3:16','John 3:17','John 3:18']))throw Error('Incorrect Scripture verse coverage/order: '+references.join(', '));}
 return true;
}

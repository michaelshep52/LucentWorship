/** Recover only an unambiguous, explicitly requested animation timer; never invent a duration. */
const numbers={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,fifteen:15,twenty:20,thirty:30,sixty:60};
export function completeExplicitCountdown(plan,prompt,purpose){
 if(purpose!=='animation'||!Array.isArray(plan?.items)||typeof prompt!=='string')return {plan,note:''};
 const amount='(\\d+(?:\\.\\d+)?|'+Object.keys(numbers).join('|')+')',unit='(minutes?|mins?|seconds?|secs?)';
 const patterns=[new RegExp('\\b'+amount+'[\\s-]*'+unit+'[\\s-]+countdown\\b','gi'),new RegExp('\\bcountdown\\s+(?:(?:for|of)\\s+)?'+amount+'[\\s-]*'+unit+'\\b','gi')];
 const matches=patterns.flatMap(pattern=>[...prompt.matchAll(pattern)]);if(matches.length!==1)return {plan,note:''};
 const match=matches[0],before=prompt.slice(Math.max(0,match.index-25),match.index);if(/\b(no|not|never|without|skip|remove|exclude|don.t)\b[^.!?]*$/i.test(before))return {plan,note:''};
 if(/\b(one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|hours?|hrs?)[\s-]+$/i.test(before))return {plan,note:''};
 const quantity=numbers[match[1].toLowerCase()]??Number(match[1]),seconds=quantity*(/^m/i.test(match[2])?60:1);if(!Number.isInteger(seconds)||seconds<1||seconds>7200)throw Error('Use a countdown between 1 second and 120 minutes.');
 const timers=plan.items.filter(item=>item.type==='countdown');if(timers.length){if(timers.length!==1||timers[0].seconds!==seconds)throw Error('The draft countdown does not match your requested duration. Retry or create the timer directly.');}
 const remaining=plan.items.filter(item=>item.type!=='countdown');
 if(remaining.some(item=>item.type!=='slide')||plan.items.length>=30)return {plan,note:''};
 const slideWord=prompt.search(/\b(welcome|announcement|slide)\b/i),timer=timers[0]||{type:'countdown',title:'Starting soon',reference:'',content:'Starting soon',seconds};
 const between=slideWord<0?'':slideWord<match.index?prompt.slice(slideWord,match.index):prompt.slice(match.index+match[0].length,slideWord);
 const reverse=/\b(after|following)\b/i.test(between),slideFirst=slideWord>=0&&(slideWord<match.index?!reverse:reverse);
 const items=slideWord<0?[timer]:slideFirst?[...remaining,timer]:[timer,...remaining];
 if(JSON.stringify(items)===JSON.stringify(plan.items))return {plan,note:''};
 return {plan:{...plan,title:'Countdown and slides',items},note:'Your requested countdown and order were applied using the exact duration in your request. Review the sequence below.'};
}

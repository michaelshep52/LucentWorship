/** Calendar-only titles denote services, never numbered song names (Psalm 23, 10,000 Reasons). */
export function serviceDateTitle(value){
 if(typeof value!=='string')return null;
 const text=value.trim().replace(/\s*\((?:imported|takeout) copy \d+\)$/i,'').replace(/^(?:service|sunday)(?:\s*[-–:]\s*|\s+)/i,'').replace(/\s+(?:(?:am|pm|morning|evening)(?:\s+service)?|(?:easter|christmas)\s+(?:sunday|service))$/i,'');
 const match=/^(\d{1,4})[\s_./-]+(\d{1,2})[\s_./-]+(\d{1,4})$/.exec(text);
 if(!match)return null;
 let year,month,day;
 if(match[1].length===4){year=Number(match[1]);month=Number(match[2]);day=Number(match[3]);}
 else{month=Number(match[1]);day=Number(match[2]);year=Number(match[3]);if(match[3].length===2)year+=2000;}
 if(year<1900||year>2100||month<1||month>12||day<1)return null;
 const date=new Date(Date.UTC(year,month-1,day));
 if(date.getUTCFullYear()!==year||date.getUTCMonth()!==month-1||date.getUTCDate()!==day)return null;
 return `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
}
/** Songs-only imports leave out anything named with a date: a full date anywhere in the name, or a bare month and day. */
export function datedName(...names){return names.some(name=>{if(typeof name!=='string')return false;const text=name.replace(/\.[A-Za-z0-9]+$/,'');return Boolean(serviceDateTitle(text))||/(?:^|\D)\d{1,2}[\s_./-]\d{1,2}[\s_./-](?:\d{4}|\d{2})(?!\d)/.test(text)||/^\s*\d{1,2}[\s_./-]\d{1,2}\s*$/.test(text);});}

import type {Meal} from './db';
import {downloadBlob} from './backup';
const escapeICS=(s:string)=>s.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
const compact=(s:string)=>s.replace(/[-:]/g,'');
const nextDay=(day:string)=>{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10);};
function fold(line:string){let current='',output:string[]=[];for(const ch of line){if(new TextEncoder().encode(current+ch).length>75){output.push(current);current=' '+ch;}else current+=ch;}return [...output,current].join('\r\n');}
export function menuICS(meals:Meal[],stamp=new Date()){
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Whisk Taker//Meal planner//EN','CALSCALE:GREGORIAN'];
 for(const m of meals){if(m.deletedAt)continue;lines.push('BEGIN:VEVENT','UID:'+escapeICS(m.id)+'@whisk-taker.local','DTSTAMP:'+stamp.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z/,'Z'),'SEQUENCE:'+m.revision,'SUMMARY:'+escapeICS(m.title),'DESCRIPTION:'+escapeICS(m.recipeId?m.servings+' servings · Whisk Taker':'Whisk Taker menu'));
 if(m.time&&/^([01]\d|2[0-3]):[0-5]\d$/.test(m.time))lines.push('DTSTART:'+compact(m.day)+'T'+compact(m.time)+'00','DURATION:PT1H');else lines.push('DTSTART;VALUE=DATE:'+compact(m.day),'DTEND;VALUE=DATE:'+compact(nextDay(m.day)));lines.push('END:VEVENT');}
 lines.push('END:VCALENDAR');return lines.map(fold).join('\r\n')+'\r\n';
}
export function menuText(meals:Meal[]){return 'Whisk Taker menu\n'+[...meals].filter(m=>!m.deletedAt).sort((a,b)=>a.day.localeCompare(b.day)||(a.time||'').localeCompare(b.time||'')).map(m=>new Date(m.day+'T12:00:00').toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'})+': '+m.title+(m.time?' at '+m.time:'')+(m.recipeId?' ('+m.servings+' servings)':'')).join('\n');}
export async function exportMenu(meals:Meal[]){const blob=new Blob([menuICS(meals)],{type:'text/calendar;charset=utf-8'});const file=new File([blob],'whisk-taker-menu.ics',{type:'text/calendar'});if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:'Whisk Taker menu'});return 'Calendar file shared.';}catch(e){if(e instanceof DOMException&&e.name==='AbortError')return 'Share canceled.';}}downloadBlob(blob,file.name);return 'Calendar file downloaded. Open it to import into Apple Calendar.';}

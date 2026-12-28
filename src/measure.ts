export type Units='both'|'us'|'metric';
export type Pan={shape:'rectangle'|'round'|'capacity'|'muffin';length:number;width:number;depth:number;capacity:number;count:number};
export const newPan=():Pan=>({shape:'rectangle',length:13,width:9,depth:2,capacity:3,count:12});
export function panVolume(p:Pan){return p.shape==='capacity'?p.capacity*946.352946:p.shape==='muffin'?p.count*p.capacity*236.588236:p.shape==='round'?Math.PI*(p.length/2)**2*p.depth*16.387064:p.length*p.width*p.depth*16.387064;}
export function validPan(p:unknown):p is Pan {if(!p||typeof p!=='object')return false;const a=p as Pan;return ['rectangle','round','capacity','muffin'].includes(a.shape)&&[a.length,a.width,a.depth,a.capacity,a.count].every(n=>Number.isFinite(n)&&n>0&&n<=1000)&&Number.isInteger(a.count);}
export const ratioForPan=(a:Pan,b:Pan)=>validPan(a)&&validPan(b)?panVolume(b)/panVolume(a):1;
const frac:Record<string,string>={'¼':'1/4','½':'1/2','¾':'3/4','⅓':'1/3','⅔':'2/3','⅛':'1/8','⅜':'3/8','⅝':'5/8','⅞':'7/8'};
const nums=String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?|\.\d+)`;
const expand=(s:string)=>s.replace(/[¼½¾⅓⅔⅛⅜⅝⅞]/g,(x,i)=>((i>0&&/\d/.test(s[i-1]))?' ':'')+frac[x]);
const number=(s:string)=>s.split(/\s+/).reduce((n,x)=>{const [a,b]=x.split('/').map(Number);return n+(b===undefined?a:a/b)},0);
type Dim='mass'|'volume'|'count'|'clove'|'slice'|'pinch';
const units:Record<string,[Dim,number,string]>={};
function unit(names:string,dim:Dim,factor:number,symbol:string){for(const n of names.split('|'))units[n]=[dim,factor,symbol];}
unit('g|gram|grams','mass',1,'g');unit('kg|kilogram|kilograms','mass',1000,'kg');unit('oz|ounce|ounces','mass',28.349523125,'oz');unit('lb|lbs|pound|pounds','mass',453.59237,'lb');
unit('ml|milliliter|milliliters','volume',1,'mL');unit('l|liter|liters','volume',1000,'L');unit('tsp|teaspoon|teaspoons','volume',4.92892159375,'tsp');unit('tbsp|tablespoon|tablespoons','volume',14.78676478125,'tbsp');unit('cup|cups','volume',236.5882365,'cup');unit('fl oz|fluid ounce|fluid ounces','volume',29.5735295625,'fl oz');unit('qt|quart|quarts','volume',946.352946,'qt');unit('pt|pint|pints','volume',473.176473,'pt');unit('gal|gallon|gallons','volume',3785.411784,'gal');
unit('clove|cloves','clove',1,'clove');unit('slice|slices','slice',1,'slice');unit('pinch|pinches','pinch',1,'pinch');
const unitPattern=Object.keys(units).sort((a,b)=>b.length-a.length).join('|');
const quantityRE=new RegExp('^('+nums+')\\s*('+unitPattern+')\\b[. ]*','i');
const numericRE=new RegExp('^('+nums+')\\s+(.+)$');
export interface Amount {n:number;unit:string;dim:Dim;factor:number}
export interface Parsed {name:string;key:string;amounts:Amount[];raw:string}
function amount(s:string):{a:Amount;rest:string}|null{const m=expand(s.trim()).match(quantityRE);if(!m)return null;const n=number(m[1]),[dim,factor,u]=units[m[2].toLowerCase()];if(!Number.isFinite(n)||n<=0||n>1e8)return null;return{a:{n,unit:u,dim,factor},rest:expand(s.trim()).slice(m[0].length).trim()};}
export function canonicalName(raw:string){let s=raw.toLowerCase().trim().replace(/\s+/g,' ').replace(/^ap flour$/,'all-purpose flour').replace(/^all purpose flour$/,'all-purpose flour').replace(/^granulated white sugar$/,'granulated sugar');if(/^(large )?eggs?$/.test(s))s=s.replace(/eggs$/,'egg');if(/^(carrots?|onions?|lemons?|limes?|apples?|avocados?|potatoes?|tomatoes?|garlic cloves?)$/.test(s))s=s.replace(/(?:oes|s)$/,'').replace(/^(potat|tomat)$/,'$1o');return s;}
export function parseIngredient(raw:string):Parsed|null{
 const s=expand(raw.trim());if(/\b(?:or|to taste|optional|divided)\b/i.test(s)||/\d\s*[-–]\s*\d/.test(s))return null;
 let name='',amounts:Amount[]=[];const fields=s.split(/\s+[—–]\s+|\t+/);
 if(fields.length>=2){name=fields[0];for(const f of fields.slice(1)){const p=amount(f);if(!p||p.rest)return null;amounts.push(p.a);}}
 else{const a=amount(s);if(a){amounts.push(a.a);let rest=a.rest;
 const inner=rest.match(/^\(([^)]+)\)\s*(.+)$/);const trailing=rest.match(/^(.+?)\s*\(([^)]+)\)$/);
 if(inner||trailing){const x=inner||trailing!;const second=amount(inner?x[1]:x[2]);if(second&&!second.rest){amounts.push(second.a);rest=inner?x[2]:x[1];}}
 name=rest;
 }else{const m=s.match(numericRE);if(!m||!/^((large|medium|small) )?(eggs?|carrots?|onions?|lemons?|limes?|potato(?:es)?|tomato(?:es)?|apples?|avocados?|pie crusts?|loaves?|buns?|rolls?)$/i.test(m[2]))return null;const n=number(m[1]);if(!Number.isFinite(n)||n<=0)return null;name=m[2];amounts=[{n,unit:'',dim:'count',factor:1}];}}
 if(!name.trim()||/\d|[()]/.test(name)||!amounts.length)return null;return {name:name.trim(),key:canonicalName(name),amounts,raw};
}
export function nice(n:number){if(!Number.isFinite(n))return '—';const whole=Math.floor(n),part=n-whole;for(const [d,txt] of [[.125,'⅛'],[.25,'¼'],[1/3,'⅓'],[.375,'⅜'],[.5,'½'],[.625,'⅝'],[2/3,'⅔'],[.75,'¾'],[.875,'⅞']] as const)if(Math.abs(part-d)<.004)return (whole?whole+' ':'')+txt;return Number(n.toFixed(n<1?3:2)).toString();}
function fmt(n:number,u:string){return nice(n)+(u?' '+u+(['cup','clove','slice','pinch'].includes(u)&&n!==1?'s':''):'');}
const metric=(a:Amount)=>['g','kg','mL','L'].includes(a.unit);
// Only documented ingredient-specific estimates; never infer density from generic names.
const gramsPerCup:Record<string,number>={'all-purpose flour':120,'unsalted butter':227,'salted butter':227,'butter':227,'granulated sugar':198,'whole milk':245};
export function canonicalAmount(p:Parsed):{dim:Dim;n:number}|null{
 const mass=p.amounts.find(a=>a.dim==='mass');if(mass)return {dim:'mass',n:mass.n*mass.factor};const a=p.amounts[0];if(a.dim==='volume'&&gramsPerCup[p.key]&&p.key!=='whole milk')return {dim:'mass',n:a.n*a.factor/236.5882365*gramsPerCup[p.key]};return {dim:a.dim,n:a.n*a.factor};
}
export function scaleIngredient(raw:string,factor:number){const p=parseIngredient(raw);if(!p||factor===1)return raw;return p.amounts.map(a=>fmt(a.n*factor,a.unit)).join(' / ')+(p.name?' '+p.name:'');}
export function displayIngredient(raw:string,factor:number,preference:Units):{main:string;secondary?:string;unscaled?:boolean}{
 const p=parseIngredient(raw);if(!p)return {main:raw,unscaled:factor!==1};
 const a=p.amounts[0];let us=p.amounts.find(x=>!metric(x)&&['mass','volume'].includes(x.dim)),m=p.amounts.find(x=>metric(x));let approximate=false;
 if(a.dim==='mass'||a.dim==='volume'){
  if(!us){if(a.dim==='mass'&&gramsPerCup[p.key]&&p.key!=='whole milk'){us={n:a.n*a.factor/gramsPerCup[p.key],unit:'cup',dim:'volume',factor:236.5882365};approximate=true;}else us={n:a.n*a.factor/(a.dim==='mass'?28.349523125:236.5882365),unit:a.dim==='mass'?'oz':'cup',dim:a.dim,factor:1};approximate=true;}
  if(!m){if(a.dim==='volume'&&gramsPerCup[p.key]&&p.key!=='whole milk')m={n:a.n*a.factor/236.5882365*gramsPerCup[p.key],unit:'g',dim:'mass',factor:1};else m={n:a.n*a.factor,unit:a.dim==='mass'?'g':'mL',dim:a.dim,factor:1};approximate=true;}
  const usText=fmt(us.n*factor,us.unit),metrText=fmt(m.n*factor,m.unit);
  // Keep original ingredient text/style as primary at original scale, to retain qualifiers and compatibility.
  const primary=preference==='metric'||(preference==='both'&&metric(a))?metrText:usText;
  const original=preference==='both'&&factor===1?raw:primary+' '+p.name;
  const alt=metric(a)?usText:metrText;
  return {main:original,secondary:preference==='both'?(p.amounts.length===1?(approximate?'≈ ':'')+alt:factor!==1?alt:undefined):undefined};
 }
 return {main:factor===1?raw:fmt(a.n*factor,a.unit)+' '+p.name};
}
export function scaledText(raw:string,factor:number){const p=parseIngredient(raw);if(!p||factor===1)return raw; // use parseable table format for two equivalent measures
 return p.amounts.length>1?[p.name,...p.amounts.map(a=>fmt(a.n*factor,a.unit))].join(' — '):fmt(p.amounts[0].n*factor,p.amounts[0].unit)+' '+p.name;
}
export function instructionDisplay(text:string,ingredients:string[],factor:number,unitsPref:Units){
 let result=text;if(factor!==1)for(const raw of ingredients){const p=parseIngredient(raw);if(!p)continue;for(const a of p.amounts){if(!a.unit)continue;const escaped=p.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');const original=fmt(a.n,a.unit).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');result=result.replace(new RegExp('\\b'+original+'\\s+'+escaped+'\\b','gi'),fmt(a.n*factor,a.unit)+' '+p.name);}}
 if(unitsPref==='both')result=result.replace(/(\d+(?:\.\d+)?)\s*°\s*([FC])\b(?!\s*\()/gi,(whole,n,u)=>whole+' ('+Math.round(u.toUpperCase()==='F'?(Number(n)-32)*5/9:Number(n)*9/5+32)+'°'+(u.toUpperCase()==='F'?'C':'F')+')');
 if(unitsPref!=='both')result=result.replace(/(\d+(?:\.\d+)?)\s*°\s*([FC])\b(?:\s*\(\d+(?:\.\d+)?\s*°\s*[FC]\))?/gi,(whole,n,u)=>{const desired=unitsPref==='us'?'F':'C';return Math.round(u.toUpperCase()===desired?Number(n):desired==='F'?Number(n)*9/5+32:(Number(n)-32)*5/9)+'°'+desired;});
 return result;
}
export function guessPan(text:string):Pan|undefined{const a=text.match(/\b(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(?:-?\s*inch(?:es)?|")/i);if(a)return {...newPan(),length:Number(a[1]),width:Number(a[2])};const b=text.match(/\b(\d+(?:\.\d+)?)\s*-?\s*inch\s+round/i);if(b)return {...newPan(),shape:'round',length:Number(b[1])};return undefined;}

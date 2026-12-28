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
const quantityRE=new RegExp('^('+nums+')(?:\\s*[-–—]\\s*('+nums+'))?\\s*('+unitPattern+')\\b[. ]*','i');
const numericRE=new RegExp('^('+nums+')(?:\\s*[-–—]\\s*('+nums+'))?\\s+(.+)$');
export interface Amount {n:number;high?:number;unit:string;dim:Dim;factor:number}
export interface Parsed {name:string;key:string;amounts:Amount[];raw:string}
function amount(s:string):{a:Amount;rest:string}|null{const normalized=expand(s.trim().replace(/^(?:about|approximately|approx\.?|[~≈])\s*/i,''));const m=normalized.match(quantityRE);if(!m)return null;const n=number(m[1]),high=m[2]?number(m[2]):undefined,[dim,factor,u]=units[m[3].toLowerCase()];if(!Number.isFinite(n)||n<=0||n>1e8||(high!==undefined&&(!Number.isFinite(high)||high<n||high>1e8)))return null;return{a:{n,high,unit:u,dim,factor},rest:normalized.slice(m[0].length).trim()};}
export function canonicalName(raw:string){let s=raw.toLowerCase().trim().replace(/\s+/g,' ').replace(/^ap flour$/,'all-purpose flour').replace(/^all purpose flour$/,'all-purpose flour').replace(/^granulated white sugar$/,'granulated sugar');if(/^(large )?eggs?$/.test(s))s=s.replace(/eggs$/,'egg');if(/^(carrots?|onions?|lemons?|limes?|apples?|avocados?|potatoes?|tomatoes?|garlic cloves?)$/.test(s))s=s.replace(/(?:oes|s)$/,'').replace(/^(potat|tomat)$/,'$1o');return s;}
export function parseIngredient(raw:string):Parsed|null{
 const s=expand(raw.trim().replace(/^[•●▪]\s*/,''));
 let name='',amounts:Amount[]=[];const fields=s.split(/\s+[—–]\s+|\t+/);
 if(fields.length>=2&&!amount(s)){name=fields[0];for(const f of fields.slice(1)){const p=amount(f);if(!p||p.rest)return null;amounts.push(p.a);}}
 else{const a=amount(s);if(a){amounts.push(a.a);let rest=a.rest.replace(/^\s*[/=—–]\s*/, '');const slash=amount(rest);if(slash&&slash.rest){amounts.push(slash.a);rest=slash.rest;}
 const inner=rest.match(/^\(([^)]+)\)\s*(.+)$/);const trailing=rest.match(/^(.+?)\s*\(([^)]+)\)$/);
 if(inner||trailing){const x=inner||trailing!;const second=amount(inner?x[1]:x[2]);if(second&&!second.rest){amounts.push(second.a);rest=inner?x[2]:x[1];}}
 const ending=rest.match(/^(.+?)\s+(?:[—–]|\/)\s+(.+)$/);if(ending){const equivalent=amount(ending[2]);if(equivalent&&!equivalent.rest){amounts.push(equivalent.a);rest=ending[1];}}name=rest;
 }else{const m=s.match(numericRE);if(!m||!/^((large|medium|small) )?(eggs?|carrots?|onions?|lemons?|limes?|potato(?:es)?|tomato(?:es)?|apples?|avocados?|pie crusts?|loaves?|buns?|rolls?|bell peppers?|shallots?|stalks?|cans?|sticks?|heads?|packages?)(?:\b[ ,(].*)?$/i.test(m[3]))return null;const n=number(m[1]),high=m[2]?number(m[2]):undefined;if(!Number.isFinite(n)||n<=0||high!==undefined&&(!Number.isFinite(high)||high<n))return null;name=m[3];amounts=[{n,high,unit:'',dim:'count',factor:1}];}}
 if(!name.trim()||!amounts.length)return null;return {name:name.trim(),key:canonicalName(name),amounts,raw};
}
export function nice(n:number){if(!Number.isFinite(n))return '—';const whole=Math.floor(n),part=n-whole;for(const [d,txt] of [[.125,'⅛'],[.25,'¼'],[1/3,'⅓'],[.375,'⅜'],[.5,'½'],[.625,'⅝'],[2/3,'⅔'],[.75,'¾'],[.875,'⅞']] as const)if(Math.abs(part-d)<.004)return (whole?whole+' ':'')+txt;return Number(n.toFixed(n<1?3:2)).toString();}
function fmt(n:number,u:string){return nice(n)+(u?' '+u+(['cup','clove','slice','pinch'].includes(u)&&n!==1?'s':''):'');}
const fmtAmount=(a:Amount,factor:number)=>a.high===undefined?fmt(a.n*factor,a.unit):nice(a.n*factor)+'–'+fmt(a.high*factor,a.unit);
const metric=(a:Amount)=>['g','kg','mL','L'].includes(a.unit);
// Only documented ingredient-specific estimates; never infer density from generic names.
const gramsPerCup:Record<string,number>={'all-purpose flour':120,'unsalted butter':227,'salted butter':227,'butter':227,'granulated sugar':198,'whole milk':245};
export function canonicalAmount(p:Parsed):{dim:Dim;n:number}|null{
 if(p.amounts.some(a=>a.high!==undefined)||/\b(?:or|optional|to taste)\b|[()]/i.test(p.name))return null;
 const mass=p.amounts.find(a=>a.dim==='mass');if(mass)return {dim:'mass',n:mass.n*mass.factor};const a=p.amounts[0];if(a.dim==='volume'&&gramsPerCup[p.key]&&p.key!=='whole milk')return {dim:'mass',n:a.n*a.factor/236.5882365*gramsPerCup[p.key]};return {dim:a.dim,n:a.n*a.factor};
}
export function scaleIngredient(raw:string,factor:number){const p=parseIngredient(raw);if(!p||factor===1)return raw;return p.amounts.map(a=>fmtAmount(a,factor)).join(' / ')+(p.name?' '+p.name:'');}
export function displayIngredient(raw:string,factor:number,preference:Units):{main:string;secondary?:string;unscaled?:boolean}{
 const p=parseIngredient(raw);if(!p)return {main:raw,unscaled:factor!==1&&/\d|[¼½¾⅓⅔⅛⅜⅝⅞]/.test(raw)};
 const a=p.amounts[0];let us=p.amounts.find(x=>!metric(x)&&['mass','volume'].includes(x.dim)),m=p.amounts.find(x=>metric(x));let approximate=false;
 if(a.dim==='mass'||a.dim==='volume'){
  if(!us){if(a.dim==='mass'&&gramsPerCup[p.key]&&p.key!=='whole milk'){us={n:a.n*a.factor/gramsPerCup[p.key],unit:'cup',dim:'volume',factor:236.5882365};approximate=true;}else us={n:a.n*a.factor/(a.dim==='mass'?28.349523125:236.5882365),unit:a.dim==='mass'?'oz':'cup',dim:a.dim,factor:1};approximate=true;}
  if(!m){if(a.dim==='volume'&&gramsPerCup[p.key]&&p.key!=='whole milk')m={n:a.n*a.factor/236.5882365*gramsPerCup[p.key],unit:'g',dim:'mass',factor:1};else m={n:a.n*a.factor,unit:a.dim==='mass'?'g':'mL',dim:a.dim,factor:1};approximate=true;}
  const withRange=(x:Amount):Amount=>a.high!==undefined&&x.high===undefined?{...x,high:x.n*a.high/a.n}:x;const usText=fmtAmount(withRange(us),factor),metrText=fmtAmount(withRange(m),factor);
  // Keep original ingredient text/style as primary at original scale, to retain qualifiers and compatibility.
  const primary=preference==='metric'||(preference==='both'&&metric(a))?metrText:usText;
  const original=preference==='both'&&factor===1?raw:primary+' '+p.name;
  const alt=metric(a)?usText:metrText;
  return {main:original,secondary:preference==='both'?(p.amounts.length===1?(approximate?'≈ ':'')+alt:factor!==1?alt:undefined):undefined};
 }
 return {main:factor===1?raw:fmtAmount(a,factor)+' '+p.name};
}
export function scaledText(raw:string,factor:number){const p=parseIngredient(raw);if(!p||factor===1)return raw; // use parseable table format for two equivalent measures
 return p.amounts.length>1?[p.name,...p.amounts.map(a=>fmtAmount(a,factor))].join(' — '):fmtAmount(p.amounts[0],factor)+' '+p.name;
}
export function instructionDisplay(text:string,ingredients:string[],factor:number,unitsPref:Units){
 let result=text;if(factor!==1){const known=ingredients.map(parseIngredient).filter((p):p is Parsed=>!!p);const re=new RegExp('(^|[^\\w/])('+nums+')(?:\\s*[-–—]\\s*('+nums+'))?\\s*('+unitPattern+')\\b[. ]*','gi');const source=expand(text);
 result=source.replace(re,(whole,prefix,q,high,u,index)=>{const tail=source.slice(index+whole.length).toLowerCase();const unit=units[u.toLowerCase()];const match=known.find(p=>{const name=p.name.toLowerCase().split(/[,;(]/)[0].trim();return tail.startsWith(name)||name.split(/\\s+(?:or|and)\\s+/).some(n=>n.length>=3&&tail.startsWith(n));});const a=match?.amounts.find(x=>x.dim===unit[0]&&Math.abs(x.n*x.factor-number(q)*unit[1])<.0001&&((!high&&x.high===undefined)||(high&&x.high!==undefined&&Math.abs(x.high*x.factor-number(high)*unit[1])<.0001)));return a?prefix+fmtAmount({n:number(q),high:high?number(high):undefined,unit:unit[2],dim:unit[0],factor:unit[1]},factor)+' ':whole;});
 const countRE=new RegExp('(^|[^\\w/])('+nums+')\\s+','g');result=result.replace(countRE,(whole,prefix,q,index)=>{const tail=result.slice(index+whole.length).toLowerCase();const match=known.find(p=>p.amounts[0].dim==='count'&&p.amounts[0].n===number(q)&&tail.startsWith(p.name.toLowerCase()));return match?prefix+nice(number(q)*factor)+' ':whole;});}
 if(unitsPref==='both')result=result.replace(/(\d+(?:\.\d+)?)\s*°\s*([FC])\b(?!\s*\()/gi,(whole,n,u)=>whole+' ('+Math.round(u.toUpperCase()==='F'?(Number(n)-32)*5/9:Number(n)*9/5+32)+'°'+(u.toUpperCase()==='F'?'C':'F')+')');
 if(unitsPref!=='both')result=result.replace(/(\d+(?:\.\d+)?)\s*°\s*([FC])\b(?:\s*\(\d+(?:\.\d+)?\s*°\s*[FC]\))?/gi,(whole,n,u)=>{const desired=unitsPref==='us'?'F':'C';return Math.round(u.toUpperCase()===desired?Number(n):desired==='F'?Number(n)*9/5+32:(Number(n)-32)*5/9)+'°'+desired;});
 return result;
}
export function guessPan(text:string):Pan|undefined{const a=text.match(/\b(\d+(?:\.\d+)?)\s*["″]?\s*[x×-]\s*(\d+(?:\.\d+)?)\s*(?:["″]?\s*[x×]\s*(\d+(?:\.\d+)?)\s*)?(?:-?\s*inch(?:es)?|["″]|(?=\s*(?:baking|casserole|pan|dish)))/i);if(a)return {...newPan(),length:Number(a[1]),width:Number(a[2]),depth:a[3]?Number(a[3]):2};const b=text.match(/\b(\d+(?:\.\d+)?)\s*-?\s*inch\s+round/i);if(b)return {...newPan(),shape:'round',length:Number(b[1])};const c=text.match(/\b(\d+(?:\.\d+)?)\s*-?\s*(?:qt|quarts?)\s+(?:dish|pot|Dutch oven|slow cooker|casserole)/i);if(c)return {...newPan(),shape:'capacity',capacity:Number(c[1])};return undefined;}
export function cookwareSuggestion(p:Pan,factor:number,kitchen:{name:string;pan:Pan}[]){const needed=panVolume(p)*factor;const candidates=kitchen.filter(k=>validPan(k.pan)&&k.pan.shape===p.shape&&(p.shape==='capacity'||p.shape==='muffin'||Math.abs(k.pan.depth/p.depth-1)<=.25)).map(k=>({...k,count:Math.max(1,Math.ceil(needed/panVolume(k.pan)-.00001)),capacity:panVolume(k.pan)})).filter(k=>k.count<=4&&k.capacity*k.count>=needed*.999&&k.capacity*k.count<=needed*1.35).sort((a,b)=>a.count-b.count||a.capacity*a.count-b.capacity*b.count);const best=candidates[0];if(best)return {needed,label:(best.count>1?best.count+' × ':'')+best.name};const count=Math.max(1,Math.ceil(factor));if(factor>1.35)return {needed,label:count+' × original dish (divide evenly)'};if(p.shape==='rectangle'){const standard=[[5,5],[6,6],[7,7],[8,8],[9,9],[11,7],[13,9],[15,10],[16,12]].filter(([l,w])=>l*w*p.depth*16.387064>=needed*.999).sort((a,b)=>a[0]*a[1]-b[0]*b[1])[0];if(standard&&standard[0]*standard[1]*p.depth*16.387064<=needed*1.4)return {needed,label:standard.join(' × ')+' in, same usable depth'};const k=Math.sqrt(factor);return {needed,label:nice(p.length*k)+' × '+nice(p.width*k)+' in, same usable depth'};}if(p.shape==='round')return {needed,label:nice(p.length*Math.sqrt(factor))+' in round, same usable depth'};return {needed,label:nice(needed/946.352946)+' qt usable capacity'};}

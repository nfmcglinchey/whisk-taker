import {parseIngredient} from './measure';
export type GroupMap=Record<string,string>;
export type StepLinks=Record<string,number[]>;
export type Guide={ingredientGroups?:GroupMap;stepIngredients?:StepLinks;stepReferences?:Record<string,string[]>;guideVersion?:number;photoAssignmentsEdited?:boolean};
export const cleanLines=(s:string)=>s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
export const stripStepNumber=(s:string)=>s.replace(/^\s*(?:step\s*\d{1,3}[.) :–—]*|\d{1,3}[.)]\s+|\d{1,3}\s+[–—:]\s+|0\d\s+|\d{1,3}\s{2,})/i,'').replace(/^\d{1,3}\s+(?=(?:Prepare|Mix|Marinate|Make|Bread|Rest|Deep-fry|Fry|Taste|Cook|Bake|Serve|Combine|Whisk|Add|Heat|Chill|Stir)\b)/i,'');
const words=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().split(/\s+/).filter(Boolean);
const norm=(s:string)=>words(s).join(' ');
const stop=new Set('a an the of and or to for fresh full fat fine sweet smoked ground dried large small extra crispy all purpose prepared cooked frozen black white brown yellow mild signature steakhouse'.split(' '));
const tokens=(s:string)=>words(s).filter(w=>w.length>=3&&!stop.has(w)).map(w=>w.replace(/s$/,''));
const has=(s:string,w:string)=>(' '+norm(s)+' ').includes(' '+w+' ');
const label=(s:string)=>parseIngredient(s)?.name||s.replace(/^\s*[☐□•*]\s*/,'');
const groupType=(g:string)=> /\b(?:marinade|marinating)\b/i.test(g)?'marinade':/\b(?:breading|coating|dredge)\b/i.test(g)?'breading':/\bfries\b/i.test(g)?'fries':/\b(?:sauce|mustard|ranch|dip|dressing|aioli)\b/i.test(g)?'sauces':'';
const rawChicken=(s:string)=>/\bchicken\b/i.test(s)&&/\b(?:tenderloins?|tenders?|breasts?|thighs?)\b/i.test(s);
const oil=(s:string)=>/\boil\b/i.test(s)&&/\b(?:fryer|capacity|frying)\b/i.test(s);
export function inferGuide(ingredients:string[],steps:string[],groups:GroupMap={}):{stepIngredients:StepLinks;stepReferences:Record<string,string[]>}{
 const result:StepLinks={},references:Record<string,string[]>={};const types=ingredients.map((_,i)=>groupType(groups[i]||''));const names=ingredients.map(label);
 const groupNames=[...new Set(Object.values(groups))];
 const uses=new Map<number,number>();
 for(let i=0;i<steps.length;i++){
  const step=stripStepNumber(steps[i]),lower=step.toLowerCase(),heading=lower.split(/\s+[·—]\s+/)[0],refs=new Set<string>(),selected=new Set<number>();
  const type=/\b(?:mix|make|prepare|whisk)\b.*\bmarinade\b/.test(heading)?'marinade':/\b(?:make|mix|prepare)\b.*\b(?:sauce|dips?)\b/.test(heading)?'sauces':/\b(?:mix|make|prepare)\b.*\b(?:breading|coating|dredge)\b/.test(heading)?'breading':/\b(?:fry|season|prepare)\b.*\bfries\b/.test(heading)?'fries':'';
  if(type&&types.includes(type)){
   ingredients.forEach((s,j)=>{if(types[j]===type&&!(type==='marinade'&&rawChicken(names[j]))&&!(type==='breading'&&oil(s)))selected.add(j);});
   if(type==='fries'&&ingredients.some(oil))ingredients.forEach((s,j)=>{if(oil(s))refs.add('Frying oil — as specified in recipe');});
  }else if(/\bprepare\b.*\bchicken\b/.test(heading)&&types.includes('marinade'))ingredients.forEach((s,j)=>{if(rawChicken(names[j])&&types[j]==='marinade')selected.add(j);});
  else if(/^marinate\b/.test(heading)&&types.includes('marinade')){ingredients.forEach((s,j)=>{if(rawChicken(names[j])&&types[j]==='marinade')selected.add(j);});refs.add('Prepared marinade');}
  else if(/\bbread\b.*\b(?:tenders|chicken)\b/.test(heading)&&types.includes('breading')){refs.add('Marinated chicken');refs.add('Prepared breading');}
  else if(/\b(?:rest|preheat)\b/.test(heading)&&types.includes('breading')){if(/breaded|tenders/.test(lower))refs.add('Breaded chicken');ingredients.forEach((s,j)=>{if(oil(s))selected.add(j);});}
  else if(/\bfry\b.*\bchicken\b/.test(heading)&&types.includes('breading')){refs.add('Breaded chicken');ingredients.forEach((s,j)=>{if(oil(s))selected.add(j);});}
  else if(/\b(?:taste|serve)\b.*\bsauces?\b/.test(heading)&&types.includes('sauces')){groupNames.filter(g=>groupType(g)==='sauces').forEach(g=>refs.add('Prepared '+g));refs.add('Cooked chicken');}
  else{
   // Exact names or unambiguous aliases; repeated ingredient names in different groups require context.
   const candidates=names.map((name,j)=>({j,t:tokens(name),name:norm(name)})).filter(x=>x.name&&(has(lower,x.name)||x.t.length&&x.t.every(t=>tokens(lower).includes(t))||x.t.length===1&&tokens(lower).includes(x.t[0])));
   const groupMatches=groupNames.filter(g=>has(lower,norm(g))||groupType(g)&&has(lower,groupType(g)));
   for(const c of candidates){const duplicates=candidates.filter(x=>x.name===c.name||x.t.join(' ')===c.t.join(' '));if(duplicates.length>1&&!groupMatches.includes(groups[c.j]))continue;if(uses.has(c.j)&&!groupMatches.includes(groups[c.j]))continue;selected.add(c.j);}
   // A named group may be expanded only when the step says to combine/make that group.
   if(/\b(?:mix|combine|whisk|make|prepare)\b/.test(lower))for(const g of groupMatches)ingredients.forEach((_,j)=>{if(groups[j]===g&&!uses.has(j))selected.add(j);});
  }
  result[i]=[...selected].sort((a,b)=>a-b);result[i].forEach(j=>uses.set(j,i));if(refs.size)references[i]=[...refs];
 }
 return {stepIngredients:result,stepReferences:references};
}
export function stepItems(ingredients:string[],steps:string[],guide:Guide,i:number){return guide.stepIngredients?.[i]??inferGuide(ingredients,steps,guide.ingredientGroups).stepIngredients[i]??[];}
export function remapIndices(before:string[],after:string[]){const seen=new Set<number>();return after.map(s=>{const i=before.findIndex((v,j)=>v===s&&!seen.has(j));if(i>=0)seen.add(i);return i;});}
export function remapGuide(d:Guide,oldIngredients:string[],newIngredients:string[],oldSteps:string[],newSteps:string[]):Partial<Guide>{
 const retain=(before:string[],after:string[])=>{const map=remapIndices(before,after);if(before.length===after.length){const used=new Set(map.filter(i=>i>=0));map.forEach((v,i)=>{if(v<0&&!used.has(i)){map[i]=i;used.add(i);}});}return map;};
 const im=retain(oldIngredients,newIngredients),sm=retain(oldSteps,newSteps);
 const ingredientGroups=Object.fromEntries(im.flatMap((old,i)=>old>=0&&d.ingredientGroups?.[old]?[[i,d.ingredientGroups[old]]]:[]));
 const stepIngredients=Object.fromEntries(sm.flatMap((old,i)=>old>=0&&d.stepIngredients?.[old]!==undefined?[[i,im.flatMap((j,k)=>j>=0&&d.stepIngredients![old].includes(j)?[k]:[])]]:[]));
 const stepReferences=Object.fromEntries(sm.flatMap((old,i)=>old>=0&&d.stepReferences?.[old]!==undefined?[[i,d.stepReferences[old]]]:[]));
 return {ingredientGroups,stepIngredients,stepReferences};
}

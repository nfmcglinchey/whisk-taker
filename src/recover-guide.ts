import {repository,newId,type Recipe} from './db';
import {cleanLines,inferGuide,remapIndices,stripStepNumber} from './step-guide';
import {importDocx} from './importer';
const same=(a:string[],b:string[])=>JSON.stringify(a)===JSON.stringify(b);
type Repo=Pick<typeof repository,'asset'|'recoverGuide'>;
// Re-read the retained original only on first open, without re-importing a recipe or replacing its ID.
export async function recoverGuide(recipe:Recipe,repo:Repo=repository):Promise<Recipe>{
 if(recipe.guideVersion===1||!recipe.sourceId)return recipe;
 const source=await repo.asset(recipe.sourceId);if(!source||source.kind!=='document')return recipe;
 const bytes=Uint8Array.from(atob(source.data.split(',')[1]),c=>c.charCodeAt(0));
 const file=new File([bytes],source.name,{type:source.mime});
 const [fresh,legacy]=await Promise.all([importDocx(file,false,true),importDocx(file,true,true)]);
 const match=fresh.find(d=>d.sourceText===recipe.sourceText)||fresh.find(d=>d.title===recipe.title);
 if(!match)return recipe;
 const prior=legacy.find(d=>d.sourceText===match.sourceText);
 const before=recipe.ingredients.map(i=>i.text),after=cleanLines(match.ingredients),oldSteps=recipe.instructions,newSteps=cleanLines(match.instructions);
 // Replace only unchanged extraction. Preserve edited quantities, steps and IDs.
 const canIngredients=!!prior&&same(before,cleanLines(prior.ingredients));
 let canSteps=!!prior&&same(oldSteps,cleanLines(prior.instructions));
 const im=remapIndices(after,canIngredients?after:before);
 const ingredientGroups=Object.fromEntries(im.flatMap((j,i)=>j>=0&&match.ingredientGroups?.[j]?[[i,match.ingredientGroups[j]]]:[]));
 const unused=[...recipe.ingredients];
 const ingredients=canIngredients?after.map(text=>{const i=unused.findIndex(x=>x.text===text);return i>=0?unused.splice(i,1)[0]:{id:newId(),text};}):recipe.ingredients;
 const instructions=canSteps?newSteps:oldSteps;
 const inferred=inferGuide(ingredients.map(i=>i.text),instructions,ingredientGroups);
 const patch:Partial<Recipe>={guideVersion:1,ingredientGroups,ingredients,instructions,...inferred};
 if(canIngredients&&canSteps&&prior&&recipe.notes===prior.notes.trim())patch.notes=match.notes.trim();
 // Preserve manually chosen photos if distinguishable from original legacy assignments.
 // Match bytes, not random asset IDs or position. Never restore photos a user removed.
 const current=await Promise.all(recipe.photoIds.map(id=>repo.asset(id)));
 const ids=new Map<string,string>();for(const a of match.assets.filter(a=>a.kind==='photo')){const exact=current.find(x=>x?.data===a.data&&x.name===a.name)||current.find(x=>x?.data===a.data);if(exact)ids.set(a.id,exact.id);}
 const legacyPhotoMap=new Map<string,string>();for(const a of prior?.assets.filter(a=>a.kind==='photo')||[]){const exact=current.find(x=>x?.data===a.data&&x.name===a.name)||current.find(x=>x?.data===a.data);if(exact)legacyPhotoMap.set(a.id,exact.id);}
 const normalized=(m:Recipe['stepPhotos']|undefined,map?:Map<string,string>)=>Object.fromEntries(Object.entries(m||{}).map(([k,v])=>[k,(Array.isArray(v)?v:[v]).map(id=>map?map.get(id):id).filter(Boolean)]).filter(([,v])=>v.length));
 const legacyAuto=JSON.stringify(normalized(recipe.stepPhotos))===JSON.stringify(normalized(prior?.stepPhotos,legacyPhotoMap));
 if(!recipe.photoAssignmentsEdited&&legacyAuto&&canSteps)patch.stepPhotos=Object.fromEntries(Object.entries(match.stepPhotos||{}).map(([k,v])=>[k,(Array.isArray(v)?v:[v]).map(id=>ids.get(id)).filter((id):id is string=>!!id)]));
 else if(canSteps&&!same(oldSteps,newSteps)){
  const sm=remapIndices(oldSteps.map(stripStepNumber),newSteps.map(stripStepNumber));
  const existing=Object.entries(recipe.stepPhotos||{}).filter(([,v])=>Array.isArray(v)?v.length:!!v);
  if(existing.some(([index])=>!sm.includes(Number(index)))){patch.instructions=oldSteps;patch.notes=undefined;delete patch.notes;Object.assign(patch,inferGuide(ingredients.map(i=>i.text),oldSteps,ingredientGroups));}
  else patch.stepPhotos=Object.fromEntries(sm.flatMap((old,i)=>old>=0&&recipe.stepPhotos?.[old]?[[i,recipe.stepPhotos[old]]]:[]));
 }
 return await repo.recoverGuide(recipe.id,recipe.revision,patch)??recipe;
}

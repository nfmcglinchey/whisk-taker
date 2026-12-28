import React from 'react';
import {type Draft} from './db';
import {cleanLines,inferGuide,stepItems,stripStepNumber} from './step-guide';
export function GuideEditor({draft,patch}:{draft:Draft;patch:(p:Partial<Draft>)=>void}){
 const ingredients=cleanLines(draft.ingredients),steps=cleanLines(draft.instructions);
 const groups=draft.ingredientGroups||{};
 const inferred=inferGuide(ingredients,steps,groups);
 const groupNames=[...new Set(ingredients.map((_,i)=>groups[i]||'Ingredients'))];
 return <details className="form-section guide-editor"><summary>Ingredients for each step</summary><p className="muted">Review the suggested ingredients. Choose only what is added in each step; prepared mixtures can be named in the step instructions.</p><button type="button" className="secondary" onClick={()=>patch({...inferred,guideVersion:1})}>Suggest associations again</button><details><summary>Ingredient groups</summary>{ingredients.map((s,i)=><label key={i}>{s}<input aria-label={'Group for ingredient '+(i+1)} value={groups[i]||''} placeholder="e.g. Marinade" maxLength={160} onChange={e=>patch({ingredientGroups:{...groups,[i]:e.target.value},stepIngredients:undefined,stepReferences:undefined})}/></label>)}</details>{steps.map((s,i)=>{
 const ids=stepItems(ingredients,steps,draft,i);
 return <details key={i} className="step-association"><summary>Step {i+1}: {stripStepNumber(s).split(/\s+[·—]\s+/)[0]} · {ids.length} ingredients</summary><p>{stripStepNumber(s)}</p>{groupNames.map(g=><fieldset key={g} className="guide-group"><legend>{g}</legend>{ingredients.map((text,j)=>(groups[j]||'Ingredients')===g?<label className="check-row" key={j}><input type="checkbox" aria-label={'Step '+(i+1)+' ingredient '+(j+1)+': '+text} checked={ids.includes(j)} onChange={e=>patch({stepIngredients:{...draft.stepIngredients,[i]:e.target.checked?[...ids,j].sort((a,b)=>a-b):ids.filter(x=>x!==j)},guideVersion:1})}/>{text}</label>:null)}</fieldset>)}<label>Prepared items used (one per line)<textarea aria-label={'Prepared items for step '+(i+1)} rows={2} value={(draft.stepReferences?.[i]??inferred.stepReferences[i]??[]).join('\n')} onChange={e=>patch({stepReferences:{...draft.stepReferences,[i]:e.target.value.split('\n')},guideVersion:1})}/></label></details>;
 })}</details>;
}

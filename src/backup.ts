import {type Backup,type Asset,MAX_BACKUP,MAX_DOCUMENT} from './db';
import {validPan} from './measure';
import {departments} from './grocery';
const obj=(v:unknown):v is Record<string,any>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const str=(v:unknown,max=1000000):v is string=>typeof v==='string'&&v.length<=max;
const integer=(v:unknown,max:number)=>Number.isInteger(v)&&Number(v)>=0&&Number(v)<=max;
const id=(v:unknown):v is string=>str(v,200)&&v.length>0;
const date=(v:unknown)=>str(v,50)&&Number.isFinite(Date.parse(v));
const strings=(v:unknown,max=1000000):v is string[]=>Array.isArray(v)&&v.every(x=>str(x,max));
const metadata=(v:any)=>obj(v)&&id(v.id)&&(v.schemaVersion===1||v.schemaVersion===2||v.schemaVersion===3||v.schemaVersion===4)&&date(v.createdAt)&&date(v.updatedAt)&&(v.deletedAt===null||date(v.deletedAt))&&['local','synced','pending'].includes(v.syncState)&&integer(v.revision,1000000000)&&v.revision>0;
export const IMAGE_MIMES=['image/jpeg','image/png','image/webp','image/gif'];
export const DOC_MIME='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export function validAsset(a:unknown):a is Asset{
 if(!obj(a)||!metadata(a)||!str(a.name,500)||!integer(a.size,MAX_DOCUMENT)||!str(a.mime,100)||!str(a.data,MAX_DOCUMENT*1.4+200))return false;
 if(a.kind==='photo'?!IMAGE_MIMES.includes(a.mime):a.kind!=='document'||a.mime!==DOC_MIME)return false;
 const prefix='data:'+a.mime+';base64,';if(!a.data.startsWith(prefix))return false;
 const data=a.data.slice(prefix.length);
 return data.length>0&&data.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(data)&&Math.floor(data.length*3/4)-(data.endsWith('==')?2:data.endsWith('=')?1:0)===a.size;
}
export function validateBackup(value:unknown):Backup{
 if(!obj(value)||value.format!=='whisk-taker-backup'||![2,3,4].includes(value.version)||!date(value.exportedAt)||!['light','dark','system'].includes(value.theme)||!Array.isArray(value.recipes)||!Array.isArray(value.assets)||!Array.isArray(value.collections))throw new Error('This is not a supported Whisk Taker backup.');
 const {recipes,assets,collections}=value;
 const unique=(a:any[])=>new Set(a.map(x=>x.id)).size===a.length;
 if(recipes.length>10000||collections.length>10000||assets.length>50000||!assets.every(validAsset)||!unique(assets)||!collections.every(c=>metadata(c)&&str(c.name,80)&&c.name.trim())||!unique(collections))throw new Error('Backup contains invalid or duplicate records.');
 const am=new Map(assets.map(a=>[a.id,a])),cm=new Set(collections.map(c=>c.id));
 if(!recipes.every(r=>metadata(r)&&str(r.title,160)&&r.title.trim()&&integer(r.minutes,100000)&&integer(r.servings,10000)&&str(r.category,200)&&[null,'orzo','tenders','pie'].includes(r.photo)&&typeof r.demo==='boolean'&&typeof r.favorite==='boolean'&&str(r.notes)&&str(r.sourceText)&&Array.isArray(r.ingredients)&&r.ingredients.length>0&&r.ingredients.every((i:any)=>obj(i)&&id(i.id)&&str(i.text)&&i.text.trim())&&unique(r.ingredients)&&strings(r.instructions)&&r.instructions.length>0&&strings(r.collectionIds,200)&&r.collectionIds.every((x:string)=>cm.has(x))&&strings(r.photoIds,200)&&r.photoIds.every((x:string)=>am.get(x)?.kind==='photo')&&(r.sourceId===null||am.get(r.sourceId)?.kind==='document'))||!unique(recipes))throw new Error('Backup recipe data or attachment references are invalid.');
 if(value.version>=3&&(!Array.isArray(value.categories)||!Array.isArray(value.groceries)||value.categories.length>10000||value.groceries.length>50000||!value.categories.every((c:any)=>metadata(c)&&str(c.name,100)&&c.name.trim())||!unique(value.categories)||!value.groceries.every((g:any)=>metadata(g)&&departments.includes(g.department)&&typeof g.checked==='boolean'&&Array.isArray(g.parts)&&g.parts.length>0&&g.parts.length<=1000&&g.parts.every((p:any)=>obj(p)&&str(p.text,10000)&&p.text.trim()&&['recipeId','recipeTitle','ingredientId','batchId'].every(k=>p[k]===undefined||str(p[k],200))&&(p.baseText===undefined||str(p.baseText,10000))&&['originalServings','servings'].every(k=>p[k]===undefined||(Number.isFinite(p[k])&&p[k]>=0&&p[k]<=10000))))||!unique(value.groceries)))throw new Error('Backup categories or groceries are invalid.');
 if(recipes.some(r=>r.stepPhotos!==undefined&&(!obj(r.stepPhotos)||Object.entries(r.stepPhotos).some(([k,v])=>!/^\d+$/.test(k)||Number(k)>=r.instructions.length||!(Array.isArray(v)?v.every(x=>r.photoIds.includes(x)):r.photoIds.includes(v))))))throw new Error('Invalid step photographs.');
 if(recipes.some(r=>(r.kind!==undefined&&!['meal','component'].includes(r.kind))||(r.yieldText!==undefined&&!str(r.yieldText,160))))throw new Error('Invalid recipe type or yield.');
 if(recipes.some(r=>(r.coverId!==undefined&&!r.photoIds.includes(r.coverId))||(r.pan!==undefined&&!validPan(r.pan))))throw new Error('Invalid recipe cover or cookware.');
 if(value.version===4&&(!['both','us','metric'].includes(value.units)||!Array.isArray(value.eaters)||!Array.isArray(value.meals)||!Array.isArray(value.kitchen)||!value.eaters.every((e:any)=>metadata(e)&&str(e.name,80))||!value.meals.every((m:any)=>metadata(m)&&str(m.title,160)&&str(m.day,10)&&/^\d{4}-\d{2}-\d{2}$/.test(m.day)&&(m.recipeId===null||id(m.recipeId))&&Number.isFinite(m.servings)&&m.servings>=1&&m.servings<=10000&&strings(m.eaterIds,200)&&integer(m.guests,10000))||!value.kitchen.every((k:any)=>metadata(k)&&str(k.name,100)&&validPan(k.pan))||!unique(value.eaters)||!unique(value.meals)||!unique(value.kitchen)))throw new Error('Invalid local planner or kitchen records.');
 if(value.portions!==undefined&&(!obj(value.portions)||Object.entries(value.portions).some(([k,v])=>!id(k)||!integer(v,10000)||Number(v)<1)))throw new Error('Invalid saved portions.');
 if(value.householdSize!==undefined&&(!integer(value.householdSize,10000)||value.householdSize<1)||value.householdAuto!==undefined&&typeof value.householdAuto!=='boolean')throw new Error('Invalid household settings.');
 if(recipes.some(r=>r.equipment!==undefined&&!strings(r.equipment,1000)||r.preparation!==undefined&&!strings(r.preparation,1000)))throw new Error('Invalid preparation checklist.');
 if(recipes.some(r=>r.guideVersion!==undefined&&r.guideVersion!==1||r.photoAssignmentsEdited!==undefined&&typeof r.photoAssignmentsEdited!=='boolean'||r.ingredientGroups!==undefined&&(!obj(r.ingredientGroups)||Object.entries(r.ingredientGroups).some(([k,v])=>!/^\d+$/.test(k)||Number(k)>=r.ingredients.length||!str(v,160)))||r.stepIngredients!==undefined&&(!obj(r.stepIngredients)||Object.entries(r.stepIngredients).some(([k,v])=>!/^\d+$/.test(k)||Number(k)>=r.instructions.length||!Array.isArray(v)||v.some(i=>!integer(i,r.ingredients.length-1))))||r.stepReferences!==undefined&&(!obj(r.stepReferences)||Object.entries(r.stepReferences).some(([k,v])=>!/^\d+$/.test(k)||Number(k)>=r.instructions.length||!strings(v,160)))))throw new Error('Invalid cooking step associations.');
 if(value.version===2)return {...value,categories:[],groceries:[]} as unknown as Backup;
 return value as Backup;
}
export async function readBackup(file:File){if(file.size>MAX_BACKUP)throw new Error('Backup is larger than the 150 MB local restore limit.');let value:unknown;try{value=JSON.parse(await file.text())}catch{throw new Error('This file is not valid JSON.')}return validateBackup(value);}
export function downloadBlob(blob:Blob,name:string){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
export function downloadAsset(asset:Asset){const s=asset.data.slice(asset.data.indexOf(',')+1);const bin=atob(s);const bytes=Uint8Array.from(bin,c=>c.charCodeAt(0));downloadBlob(new Blob([bytes],{type:asset.mime}),asset.name);}

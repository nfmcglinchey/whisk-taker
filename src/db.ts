import Dexie, { type Table } from 'dexie';
import {builtinCategories,departments,guessDepartment,parseQuantity,type GroceryPart,type Department} from './grocery';
export type Theme='light'|'dark'|'system';
export interface RecordMeta {id:string;schemaVersion:1|2|3;createdAt:string;updatedAt:string;deletedAt:string|null;syncState:'local'|'pending'|'synced';revision:number}
export interface Ingredient {id:string; text:string}
export interface Recipe extends RecordMeta {title:string;minutes:number;servings:number;category:string;photo:'orzo'|'tenders'|'pie'|null;ingredients:Ingredient[];instructions:string[];favorite:boolean;demo:boolean;collectionIds:string[];photoIds:string[];sourceId:string|null;notes:string;sourceText:string;stepPhotos?:Record<string,string>}
export interface Asset extends RecordMeta {kind:'photo'|'document';name:string;mime:string;data:string;size:number}
export interface Collection extends RecordMeta {name:string}
export interface Category extends RecordMeta {name:string}
export interface Grocery extends RecordMeta {parts:GroceryPart[];department:Department;checked:boolean}
export interface Setting {id:string;value:Theme|boolean}
export interface Draft {id?:string;title:string;minutes:number;servings:number;category:string;ingredients:string;instructions:string;notes:string;collectionIds:string[];photoIds:string[];sourceId:string|null;sourceText:string;assets:Asset[];photo:Recipe['photo'];demo?:boolean;stepPhotos?:Record<string,string>}
export const MAX_DOCUMENT=30*1024*1024;
export const MAX_BACKUP=150*1024*1024;
export const newId=()=>crypto.randomUUID();
const now=()=>new Date().toISOString();
export function meta(id:string=newId()):RecordMeta{const t=now();return{id,schemaVersion:3,createdAt:t,updatedAt:t,deletedAt:null,syncState:'pending',revision:1}}
const revise=(r:RecordMeta)=>({updatedAt:now(),revision:r.revision+1,schemaVersion:3 as const,syncState:'pending' as const});
export class CookbookDB extends Dexie{
 recipes!:Table<Recipe,string>; settings!:Table<Setting,string>; assets!:Table<Asset,string>; collections!:Table<Collection,string>; categories!:Table<Category,string>; groceries!:Table<Grocery,string>;
 constructor(name='whisk-taker-v1'){super(name);this.version(1).stores({recipes:'id, updatedAt, deletedAt, syncState',settings:'id'});this.version(2).stores({recipes:'id, updatedAt, deletedAt, syncState,category,*collectionIds',settings:'id',assets:'id,kind,updatedAt,deletedAt',collections:'id,name,updatedAt,deletedAt'}).upgrade(tx=>tx.table('recipes').toCollection().modify(r=>{r.schemaVersion=2;r.collectionIds=[];r.photoIds=[];r.sourceId=null;r.sourceText='';r.notes='';}));this.version(3).stores({categories:'id,name,updatedAt,deletedAt',groceries:'id,department,updatedAt,deletedAt'}).upgrade(async tx=>{const names=new Map<string,string>();await tx.table('recipes').toCollection().modify(r=>{r.schemaVersion=3;r.stepPhotos={};if(r.category&&!builtinCategories.some(c=>normalize(c)===normalize(r.category)))names.set(normalize(r.category),r.category);});await tx.table('categories').bulkPut([...names.values()].map(name=>({...meta(),name})));});}
}
export const db=new CookbookDB();
const demoData=[{id:'demo-orzo',title:'Creamy Garlic Parmesan Orzo',minutes:30,servings:6,photo:'orzo',ingredients:['450 g ground beef','300 g orzo','60 g Parmesan','3 cloves garlic'],instructions:['Brown the beef.','Prepare the orzo according to the package.','Stir together with garlic and Parmesan.']},{id:'demo-tenders',title:'Buttermilk Chicken Tenders',minutes:40,servings:4,photo:'tenders',ingredients:['450 g chicken tenders','240 ml buttermilk','120 g flour'],instructions:['Prepare the chicken and coating.','Cook until chicken reaches 165°F (74°C).']},{id:'demo-pie',title:'Chicken Pot Pie',minutes:60,servings:6,photo:'pie',ingredients:['450 g cooked chicken','60 g unsalted butter','40 g flour','240 ml chicken stock','1 pie crust'],instructions:['Prepare the ingredients.','Make the filling.','Assemble and bake until golden.']} ] as const;
export async function initialize(database=db){
 await database.transaction('rw',database.recipes,database.settings,async()=>{
 if(await database.settings.get('initialized'))return;
 await database.recipes.bulkAdd(demoData.map(r=>({...meta(r.id),...r,category:'Dinner',ingredients:r.ingredients.map((text,i)=>({id:r.id+'-'+i,text})),instructions:[...r.instructions],favorite:false,demo:true,syncState:'local',collectionIds:[],photoIds:[],sourceId:null,sourceText:'',notes:''})));
 await database.settings.bulkPut([{id:'initialized',value:true},{id:'theme',value:'system'}]);
 });
}
export const blankDraft=():Draft=>({title:'',minutes:0,servings:0,category:'Dinner',ingredients:'',instructions:'',notes:'',collectionIds:[],photoIds:[],sourceId:null,sourceText:'',assets:[],photo:null});
export const toDraft=(r:Recipe):Draft=>({...r,ingredients:r.ingredients.map(i=>i.text).join('\n'),instructions:r.instructions.join('\n'),assets:[]});
const lines=(s:string)=>s.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
export const normalize=(s:string)=>s.trim().toLocaleLowerCase().replace(/\s+/g,' ');
export function filterRecipes(list:Recipe[],query:string,favorites:boolean,category='',collection=''){const q=normalize(query);return list.filter(r=>(!favorites||r.favorite)&&(!category||r.category===category)&&(!collection||r.collectionIds.includes(collection))&&(!q||[r.title,r.category,r.notes,...r.ingredients.map(i=>i.text),...r.instructions].some(x=>normalize(x).includes(q))));}
export interface Backup {format:'whisk-taker-backup';version:2|3;exportedAt:string;recipes:Recipe[];assets:Asset[];collections:Collection[];theme:Theme;categories?:Category[];groceries?:Grocery[]}
export function createRepository(database:CookbookDB){
 const list=async()=> (await database.recipes.toArray()).filter(r=>!r.deletedAt);
 const categories=async()=> (await database.categories.toArray()).filter(c=>!c.deletedAt).sort((a,b)=>a.name.localeCompare(b.name));
 const groceries=async()=> (await database.groceries.toArray()).filter(g=>!g.deletedAt);
 const collections=async()=> (await database.collections.toArray()).filter(r=>!r.deletedAt).sort((a,b)=>a.name.localeCompare(b.name));
 return {
 list,collections,categories,groceries,asset:(id:string)=>database.assets.get(id),assets:async()=> (await database.assets.toArray()).filter(a=>!a.deletedAt),
 getTheme:async()=>((await database.settings.get('theme'))?.value||'system') as Theme,
 setTheme:(value:Theme)=>database.settings.put({id:'theme',value}),
 async duplicate(d:Draft){return (await list()).find(r=>r.id!==d.id&&normalize(r.title)===normalize(d.title));},
 async save(d:Draft){
  const title=d.title.trim();const ingredients=lines(d.ingredients),steps=lines(d.instructions);
  if(!title||title.length>160||!ingredients.length||!steps.length)throw new Error('Title, at least one ingredient and one instruction are required.');
  if(!Number.isInteger(d.minutes)||d.minutes<0||d.minutes>100000||!Number.isInteger(d.servings)||d.servings<0||d.servings>10000)throw new Error('Enter a valid whole number for time and servings (0 if unknown).');
  return database.transaction('rw',database.recipes,database.assets,database.collections,database.categories,async()=>{
   const old=d.id?await database.recipes.get(d.id):undefined;if(d.id&&(!old||old.deletedAt))throw new Error('Recipe is no longer available.');
   const photoIds=[...new Set(d.photoIds)],refs=[...photoIds,...(d.sourceId?[d.sourceId]:[])];
   for(const a of d.assets.filter(a=>refs.includes(a.id))){const prev=await database.assets.get(a.id);if(!prev)await database.assets.add(a);}
   for(const id of refs){const a=await database.assets.get(id);if(!a||a.deletedAt||a.kind!==(id===d.sourceId?'document':'photo'))throw new Error('A recipe attachment is missing.');}
   const validCollections=(await database.collections.bulkGet(d.collectionIds)).filter(c=>c&&!c.deletedAt).map(c=>c!.id);
   const name=d.category.trim()||'Uncategorized';if(name.length>100)throw new Error('Category name is too long.');const existingCategory=[...builtinCategories,...(await categories()).map(c=>c.name)].find(c=>normalize(c)===normalize(name));if(!existingCategory)await database.categories.add({...meta(),name});
   const stepPhotos=Object.fromEntries(Object.entries(d.stepPhotos||{}).filter(([index,id])=>/^\d+$/.test(index)&&Number(index)<steps.length&&photoIds.includes(id)));
   const unused=[...(old?.ingredients||[])];const recipe:Recipe={...(old||meta()),...revise(old||{...meta(),revision:0}),id:old?.id||newId(),title,minutes:d.minutes,servings:d.servings,category:existingCategory||name,photo:d.photo,ingredients:ingredients.map(text=>{const i=unused.findIndex(x=>x.text===text);return i>=0?unused.splice(i,1)[0]:{id:newId(),text}}),instructions:steps,stepPhotos,favorite:old?.favorite||false,demo:old?.demo||false,collectionIds:[...new Set(validCollections)],photoIds,sourceId:d.sourceId,notes:d.notes.trim(),sourceText:d.sourceText};
   await database.recipes.put(recipe);return recipe;
  });
 },
 async toggleFavorite(id:string){await database.transaction('rw',database.recipes,async()=>{const r=await database.recipes.get(id);if(r&&!r.deletedAt)await database.recipes.update(id,{...revise(r),favorite:!r.favorite});});},
 async remove(id:string){await database.transaction('rw',database.recipes,async()=>{const r=await database.recipes.get(id);if(r&&!r.deletedAt)await database.recipes.update(id,{...revise(r),deletedAt:now()});});},
 async saveCollection(name:string,id?:string){name=name.trim();if(!name||name.length>80)throw new Error('Collection name must be 1–80 characters.');return database.transaction('rw',database.collections,async()=>{const all=await collections();if(all.some(c=>c.id!==id&&normalize(c.name)===normalize(name)))throw new Error('That collection already exists.');const old=id?await database.collections.get(id):undefined;if(id&&(!old||old.deletedAt))throw new Error('Collection no longer exists.');const c:Collection=old?{...old,...revise(old),name}:{...meta(),name};await database.collections.put(c);return c;});},
 async removeCollection(id:string){await database.transaction('rw',database.collections,database.recipes,async()=>{const c=await database.collections.get(id);if(!c||c.deletedAt)return;await database.collections.update(id,{...revise(c),deletedAt:now()});const rr=await database.recipes.where('collectionIds').equals(id).toArray();for(const r of rr)await database.recipes.update(r.id,{...revise(r),collectionIds:r.collectionIds.filter(x=>x!==id)});});},
 async saveCategory(name:string,id?:string){name=name.trim();if(!name||name.length>100)throw new Error('Category name must be 1–100 characters.');return database.transaction('rw',database.categories,database.recipes,async()=>{if(builtinCategories.some(c=>normalize(c)===normalize(name))||(await categories()).some(c=>c.id!==id&&normalize(c.name)===normalize(name)))throw new Error('That category already exists.');const old=id?await database.categories.get(id):undefined;if(id&&(!old||old.deletedAt))throw new Error('Category no longer exists.');const c:Category=old?{...old,...revise(old),name}:{...meta(),name};await database.categories.put(c);if(old)for(const r of await database.recipes.toArray())if(normalize(r.category)===normalize(old.name))await database.recipes.update(r.id,{...revise(r),category:name});return c;});},
 async removeCategory(id:string){await database.transaction('rw',database.categories,database.recipes,async()=>{const c=await database.categories.get(id);if(!c||c.deletedAt)return;await database.categories.update(id,{...revise(c),deletedAt:now()});for(const r of await database.recipes.toArray())if(normalize(r.category)===normalize(c.name))await database.recipes.update(r.id,{...revise(r),category:'Uncategorized'});});},
 async addGroceries(parts:GroceryPart[],department?:Department){return database.transaction('rw',database.groceries,async()=>{const all=await groceries();let added=0;for(const raw of parts){const part={...raw,text:raw.text.trim()};if(!part.text||part.text.length>10000)throw new Error('Invalid grocery item.');if(part.recipeId&&all.some(g=>!g.checked&&g.parts.some(p=>p.recipeId===part.recipeId&&p.ingredientId===part.ingredientId&&p.text===part.text)))continue;const parsed=parseQuantity(part.text);const dept=department||guessDepartment(part.text);const match=parsed&&all.find(g=>!g.checked&&g.department===dept&&g.parts.length<1000&&g.parts.every(p=>parseQuantity(p.text)?.key===parsed.key));if(match){match.parts=[...match.parts,part];Object.assign(match,revise(match));await database.groceries.put(match);}else{const g:Grocery={...meta(),parts:[part],department:dept,checked:false};all.push(g);await database.groceries.add(g);}added++;}return added;});},
 async updateGrocery(id:string,change:{checked?:boolean;department?:Department;remove?:boolean}){await database.transaction('rw',database.groceries,async()=>{const g=await database.groceries.get(id);if(!g||g.deletedAt)return;if(change.department&&!departments.includes(change.department))throw new Error('Invalid department.');await database.groceries.update(id,{...revise(g),...(change.checked!==undefined?{checked:change.checked}:{}),...(change.department?{department:change.department}:{}),...(change.remove?{deletedAt:now()}: {})});});},
 async clearChecked(){await database.transaction('rw',database.groceries,async()=>{for(const g of await groceries())if(g.checked)await database.groceries.update(g.id,{...revise(g),deletedAt:now()});});},
 async exportBackup():Promise<Backup>{return database.transaction('r',[database.recipes,database.assets,database.collections,database.settings,database.categories,database.groceries],async()=>({format:'whisk-taker-backup',version:3,exportedAt:now(),recipes:await database.recipes.toArray(),assets:await database.assets.toArray(),collections:await database.collections.toArray(),categories:await database.categories.toArray(),groceries:await database.groceries.toArray(),theme:((await database.settings.get('theme'))?.value||'system') as Theme}));},
 async restoreBackup(backup:Backup){await database.transaction('rw',[database.recipes,database.assets,database.collections,database.settings,database.categories,database.groceries],async()=>{await database.recipes.clear();await database.assets.clear();await database.collections.clear();await database.categories.clear();await database.groceries.clear();await database.recipes.bulkPut(backup.recipes.map(r=>({...r,schemaVersion:3,stepPhotos:r.stepPhotos||{}})));await database.assets.bulkPut(backup.assets);await database.collections.bulkPut(backup.collections);await database.categories.bulkPut(backup.categories||[]);const names=new Set([...builtinCategories.map(normalize),...(backup.categories||[]).filter(c=>!c.deletedAt).map(c=>normalize(c.name))]);for(const r of backup.recipes)if(r.category&&!names.has(normalize(r.category))){await database.categories.add({...meta(),name:r.category});names.add(normalize(r.category));}await database.groceries.bulkPut(backup.groceries||[]);await database.settings.bulkPut([{id:'initialized',value:true},{id:'theme',value:backup.theme}]);});}
 };
}
export type RecipeRepository=ReturnType<typeof createRepository>;
export const repository=createRepository(db);

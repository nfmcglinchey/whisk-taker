import Dexie, { type Table } from 'dexie';
export type Theme='light'|'dark'|'system';
export interface RecordMeta {id:string;schemaVersion:1|2;createdAt:string;updatedAt:string;deletedAt:string|null;syncState:'local'|'pending'|'synced';revision:number}
export interface Ingredient {id:string; text:string}
export interface Recipe extends RecordMeta {title:string;minutes:number;servings:number;category:string;photo:'orzo'|'tenders'|'pie'|null;ingredients:Ingredient[];instructions:string[];favorite:boolean;demo:boolean;collectionIds:string[];photoIds:string[];sourceId:string|null;notes:string;sourceText:string}
export interface Asset extends RecordMeta {kind:'photo'|'document';name:string;mime:string;data:string;size:number}
export interface Collection extends RecordMeta {name:string}
export interface Setting {id:string;value:Theme|boolean}
export interface Draft {id?:string;title:string;minutes:number;servings:number;category:string;ingredients:string;instructions:string;notes:string;collectionIds:string[];photoIds:string[];sourceId:string|null;sourceText:string;assets:Asset[];photo:Recipe['photo'];demo?:boolean}
export const MAX_DOCUMENT=30*1024*1024;
export const MAX_BACKUP=150*1024*1024;
export const newId=()=>crypto.randomUUID();
const now=()=>new Date().toISOString();
export function meta(id:string=newId()):RecordMeta{const t=now();return{id,schemaVersion:2,createdAt:t,updatedAt:t,deletedAt:null,syncState:'pending',revision:1}}
const revise=(r:RecordMeta)=>({updatedAt:now(),revision:r.revision+1,schemaVersion:2 as const,syncState:'pending' as const});
export class CookbookDB extends Dexie{
 recipes!:Table<Recipe,string>; settings!:Table<Setting,string>; assets!:Table<Asset,string>; collections!:Table<Collection,string>;
 constructor(name='whisk-taker-v1'){super(name);this.version(1).stores({recipes:'id, updatedAt, deletedAt, syncState',settings:'id'});this.version(2).stores({recipes:'id, updatedAt, deletedAt, syncState,category,*collectionIds',settings:'id',assets:'id,kind,updatedAt,deletedAt',collections:'id,name,updatedAt,deletedAt'}).upgrade(tx=>tx.table('recipes').toCollection().modify(r=>{r.schemaVersion=2;r.collectionIds=[];r.photoIds=[];r.sourceId=null;r.sourceText='';r.notes='';}));}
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
export interface Backup {format:'whisk-taker-backup';version:2;exportedAt:string;recipes:Recipe[];assets:Asset[];collections:Collection[];theme:Theme}
export function createRepository(database:CookbookDB){
 const list=async()=> (await database.recipes.toArray()).filter(r=>!r.deletedAt);
 const collections=async()=> (await database.collections.toArray()).filter(r=>!r.deletedAt).sort((a,b)=>a.name.localeCompare(b.name));
 return {
 list,collections,asset:(id:string)=>database.assets.get(id),assets:async()=> (await database.assets.toArray()).filter(a=>!a.deletedAt),
 getTheme:async()=>((await database.settings.get('theme'))?.value||'system') as Theme,
 setTheme:(value:Theme)=>database.settings.put({id:'theme',value}),
 async duplicate(d:Draft){return (await list()).find(r=>r.id!==d.id&&normalize(r.title)===normalize(d.title));},
 async save(d:Draft){
  const title=d.title.trim();const ingredients=lines(d.ingredients),steps=lines(d.instructions);
  if(!title||title.length>160||!ingredients.length||!steps.length)throw new Error('Title, at least one ingredient and one instruction are required.');
  if(!Number.isInteger(d.minutes)||d.minutes<0||d.minutes>100000||!Number.isInteger(d.servings)||d.servings<0||d.servings>10000)throw new Error('Enter a valid whole number for time and servings (0 if unknown).');
  return database.transaction('rw',database.recipes,database.assets,database.collections,async()=>{
   const old=d.id?await database.recipes.get(d.id):undefined;if(d.id&&(!old||old.deletedAt))throw new Error('Recipe is no longer available.');
   const photoIds=[...new Set(d.photoIds)],refs=[...photoIds,...(d.sourceId?[d.sourceId]:[])];
   for(const a of d.assets.filter(a=>refs.includes(a.id))){const prev=await database.assets.get(a.id);if(!prev)await database.assets.add(a);}
   for(const id of refs){const a=await database.assets.get(id);if(!a||a.deletedAt||a.kind!==(id===d.sourceId?'document':'photo'))throw new Error('A recipe attachment is missing.');}
   const validCollections=(await database.collections.bulkGet(d.collectionIds)).filter(c=>c&&!c.deletedAt).map(c=>c!.id);
   const unused=[...(old?.ingredients||[])];const recipe:Recipe={...(old||meta()),...revise(old||{...meta(),revision:0}),id:old?.id||newId(),title,minutes:d.minutes,servings:d.servings,category:d.category.trim()||'Uncategorized',photo:d.photo,ingredients:ingredients.map(text=>{const i=unused.findIndex(x=>x.text===text);return i>=0?unused.splice(i,1)[0]:{id:newId(),text}}),instructions:steps,favorite:old?.favorite||false,demo:old?.demo||false,collectionIds:[...new Set(validCollections)],photoIds,sourceId:d.sourceId,notes:d.notes.trim(),sourceText:d.sourceText};
   await database.recipes.put(recipe);return recipe;
  });
 },
 async toggleFavorite(id:string){await database.transaction('rw',database.recipes,async()=>{const r=await database.recipes.get(id);if(r&&!r.deletedAt)await database.recipes.update(id,{...revise(r),favorite:!r.favorite});});},
 async remove(id:string){await database.transaction('rw',database.recipes,async()=>{const r=await database.recipes.get(id);if(r&&!r.deletedAt)await database.recipes.update(id,{...revise(r),deletedAt:now()});});},
 async saveCollection(name:string,id?:string){name=name.trim();if(!name||name.length>80)throw new Error('Collection name must be 1–80 characters.');return database.transaction('rw',database.collections,async()=>{const all=await collections();if(all.some(c=>c.id!==id&&normalize(c.name)===normalize(name)))throw new Error('That collection already exists.');const old=id?await database.collections.get(id):undefined;if(id&&(!old||old.deletedAt))throw new Error('Collection no longer exists.');const c:Collection=old?{...old,...revise(old),name}:{...meta(),name};await database.collections.put(c);return c;});},
 async removeCollection(id:string){await database.transaction('rw',database.collections,database.recipes,async()=>{const c=await database.collections.get(id);if(!c||c.deletedAt)return;await database.collections.update(id,{...revise(c),deletedAt:now()});const rr=await database.recipes.where('collectionIds').equals(id).toArray();for(const r of rr)await database.recipes.update(r.id,{...revise(r),collectionIds:r.collectionIds.filter(x=>x!==id)});});},
 async exportBackup():Promise<Backup>{return database.transaction('r',database.recipes,database.assets,database.collections,database.settings,async()=>({format:'whisk-taker-backup',version:2,exportedAt:now(),recipes:await database.recipes.toArray(),assets:await database.assets.toArray(),collections:await database.collections.toArray(),theme:((await database.settings.get('theme'))?.value||'system') as Theme}));},
 async restoreBackup(backup:Backup){await database.transaction('rw',database.recipes,database.assets,database.collections,database.settings,async()=>{await database.recipes.clear();await database.assets.clear();await database.collections.clear();await database.recipes.bulkPut(backup.recipes);await database.assets.bulkPut(backup.assets);await database.collections.bulkPut(backup.collections);await database.settings.bulkPut([{id:'initialized',value:true},{id:'theme',value:backup.theme}]);});}
 };
}
export type RecipeRepository=ReturnType<typeof createRepository>;
export const repository=createRepository(db);

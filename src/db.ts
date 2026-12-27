import Dexie, { type Table } from 'dexie';
export type Theme='light'|'dark'|'system';
export interface RecordMeta {id:string;schemaVersion:1;createdAt:string;updatedAt:string;deletedAt:string|null;syncState:'local'|'pending'|'synced';revision:number}
export interface Ingredient {id:string; text:string}
export interface Recipe extends RecordMeta {title:string;minutes:number;servings:number;category:string;photo:'orzo'|'tenders'|'pie';ingredients:Ingredient[];instructions:string[];favorite:boolean;demo:boolean}
export interface Setting {id:string;value:Theme|boolean}
export class CookbookDB extends Dexie {
 recipes!:Table<Recipe,string>; settings!:Table<Setting,string>;
 constructor(name='whisk-taker-v1'){super(name);this.version(1).stores({recipes:'id, updatedAt, deletedAt, syncState',settings:'id'});}
}
export const db=new CookbookDB();
const demoData=[{id:'demo-orzo',title:'Creamy Garlic Parmesan Orzo',minutes:30,servings:6,photo:'orzo',ingredients:['450 g ground beef','300 g orzo','60 g Parmesan','3 cloves garlic'],instructions:['Brown the beef.','Prepare the orzo according to the package.','Stir together with garlic and Parmesan.']},{id:'demo-tenders',title:'Buttermilk Chicken Tenders',minutes:40,servings:4,photo:'tenders',ingredients:['450 g chicken tenders','240 ml buttermilk','120 g flour'],instructions:['Prepare the chicken and coating.','Cook until chicken reaches 165°F (74°C).']},{id:'demo-pie',title:'Chicken Pot Pie',minutes:60,servings:6,photo:'pie',ingredients:['450 g cooked chicken','60 g unsalted butter','40 g flour','240 ml chicken stock','1 pie crust'],instructions:['Prepare the ingredients.','Make the filling.','Assemble and bake until golden.']} ] as const;
export async function initialize(database=db){
 await database.transaction('rw',database.recipes,database.settings,async()=>{
 if(await database.settings.get('initialized'))return;const now=new Date().toISOString();
 await database.recipes.bulkAdd(demoData.map(r=>({...r,category:'Dinner',ingredients:r.ingredients.map((text,i)=>({id:r.id+'-'+i,text})),instructions:[...r.instructions],favorite:false,demo:true,schemaVersion:1,createdAt:now,updatedAt:now,deletedAt:null,syncState:'local',revision:1})));
 await database.settings.bulkPut([{id:'initialized',value:true},{id:'theme',value:'system'}]);
 });
}
export interface RecipeRepository {list():Promise<Recipe[]>;toggleFavorite(id:string):Promise<void>}
export const repository:RecipeRepository={list:async()=> (await db.recipes.toArray()).filter(r=>!r.deletedAt),toggleFavorite:async(id)=>{await db.transaction('rw',db.recipes,async()=>{const r=await db.recipes.get(id);if(!r||r.deletedAt)return;await db.recipes.update(id,{favorite:!r.favorite,updatedAt:new Date().toISOString(),revision:r.revision+1,syncState:'pending'});});}};
export function filterRecipes(list:Recipe[],query:string,favorites:boolean){const q=query.trim().toLowerCase();return list.filter(r=>(!favorites||r.favorite)&&(!q||[r.title,r.category,...r.ingredients.map(i=>i.text)].some(x=>x.toLowerCase().includes(q))));}

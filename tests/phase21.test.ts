import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import {test,expect} from 'vitest';
import {CookbookDB,createRepository,initialize,blankDraft,meta,toDraft} from '../src/db';
import {validateBackup} from '../src/backup';
import {parseQuantity,groceryLabel} from '../src/grocery';
import {detectPanels} from '../src/photos';
test('gutter detection splits mixed full-width and grid photos without losing regions',()=>{
 const w=300,h=300,p=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;const gutter=y===99||y===100||y===199||y===200||(y>100&&(x===99||x===100||x===199||x===200));p.fill(gutter?255:80,i,i+3);p[i+3]=255;}
 const boxes=detectPanels(p,w,h);expect(boxes).toHaveLength(7);expect(boxes[0]).toEqual({x:0,y:0,w:300,h:99});
 const single=new Uint8ClampedArray(w*h*4).fill(125);expect(detectPanels(single,w,h)).toEqual([]);
});
test('only compatible quantities merge, originals preserved',()=>{
 expect(parseQuantity('1½ cups milk')?.quantity).toBeCloseTo(354.882,2);expect(parseQuantity('2 tbsp (28 g) butter')?.quantity).toBe(28);expect(parseQuantity('Butter — 100 g — 7 tbsp')?.quantity).toBe(100);expect(parseQuantity('2–3 cups milk')).toBeNull();expect(parseQuantity('2 1/2 cups milk')?.quantity).toBeCloseTo(591.4706,2);
 expect(groceryLabel([{text:'1 cup milk'},{text:'½ cups milk'}])).toBe('1 ½ cups milk');
 expect(groceryLabel([{text:'1 cup milk'},{text:'2 g milk'}])).toBe('1 cup milk + 2 g milk');
});
test('v2 migration preserves recipes, assets, collections and custom category; backup v2 remains restorable',async()=>{
 const name='v2-'+crypto.randomUUID(),legacy=new Dexie(name);
 legacy.version(2).stores({recipes:'id, updatedAt, deletedAt, syncState,category,*collectionIds',settings:'id',assets:'id,kind,updatedAt,deletedAt',collections:'id,name,updatedAt,deletedAt'});
 const r={...meta('old'),schemaVersion:2,title:'Old stew',minutes:10,servings:2,category:'Sunday recipes',photo:null,ingredients:[{id:'ing',text:'1 cup milk'}],instructions:['Cook.'],favorite:true,demo:false,collectionIds:['collection'],photoIds:['photo'],sourceId:null,notes:'My note',sourceText:''};
 const asset={...meta('photo'),schemaVersion:2,kind:'photo',name:'pic.png',mime:'image/png',data:'data:image/png;base64,YWJj',size:3};const collection={...meta('collection'),schemaVersion:2,name:'Family'};
 await legacy.table('recipes').put(r);await legacy.table('assets').put(asset);await legacy.table('collections').put(collection);await legacy.table('settings').bulkPut([{id:'initialized',value:true},{id:'theme',value:'dark'}]);legacy.close();
 const db=new CookbookDB(name),repo=createRepository(db);await initialize(db);expect((await repo.list())[0]).toMatchObject({id:'old',favorite:true,notes:'My note',photoIds:['photo'],collectionIds:['collection'],schemaVersion:4});expect((await repo.categories())[0].name).toBe('Sunday recipes');expect(await repo.getTheme()).toBe('dark');expect(await repo.asset('photo')).toMatchObject(asset);
 await repo.addGroceries([{text:'1 cup milk'}]);const v2=validateBackup({format:'whisk-taker-backup',version:2,exportedAt:new Date().toISOString(),theme:'dark',recipes:[r],assets:[asset],collections:[collection]});await repo.restoreBackup(v2);expect(await repo.groceries()).toEqual([]);expect((await repo.categories())[0].name).toBe('Sunday recipes');await db.delete();
});
test('grocery checkoff, original quantities, category rename/delete and v3 restore persist',async()=>{
 const db=new CookbookDB('phase21-'+crypto.randomUUID()),repo=createRepository(db);await initialize(db);const r=await repo.save({...blankDraft(),title:'Milk soup',ingredients:'1 cup milk',instructions:'Cook.',category:'Weeknight'});
 const part={text:'1 cup milk',recipeId:r.id,recipeTitle:r.title,ingredientId:r.ingredients[0].id};expect(await repo.addGroceries([part])).toBe(1);expect(await repo.addGroceries([part])).toBe(0);await repo.addGroceries([{text:'2 cups milk'},{text:'100 g milk'},{text:'2 tbsp (28 g) butter'}]);
 const items=await repo.groceries();expect(items).toHaveLength(3);const milk=items.find(g=>g.parts.length===2)!;expect(groceryLabel(milk.parts)).toBe('3 cups milk');await repo.updateGrocery(milk.id,{checked:true,department:'Other'});
 const cat=(await repo.categories())[0];await repo.saveCategory('Quick dinners',cat.id);expect((await repo.list()).find(x=>x.id===r.id)?.category).toBe('Quick dinners');
 const b=validateBackup(JSON.parse(JSON.stringify(await repo.exportBackup())));expect(b.version).toBe(4);await repo.clearChecked();expect(await repo.groceries()).toHaveLength(2);await repo.removeCategory(cat.id);expect((await repo.list()).find(x=>x.id===r.id)?.category).toBe('Uncategorized');await repo.restoreBackup(b);expect((await repo.groceries()).find(g=>g.id===milk.id)).toMatchObject({checked:true,department:'Other'});expect((await repo.categories())[0].name).toBe('Quick dinners');await db.delete();
});

import 'fake-indexeddb/auto';
import {test,expect} from 'vitest';
import {parseIngredient,displayIngredient,scaledText,ratioForPan,newPan,instructionDisplay} from '../src/measure';
import {groceryLabel,parseQuantity,groupParts} from '../src/grocery';
import {CookbookDB,createRepository,initialize,blankDraft,toDraft,meta} from '../src/db';
import {validateBackup} from '../src/backup';
import {recipeParts} from '../src/phase22';
test('dual quantities scale once; original values are preserved; temperatures are independent',()=>{
 expect(parseIngredient('2 tbsp (28 g) butter')?.amounts).toHaveLength(2);
 expect(scaledText('Butter — 100 g — 7 tbsp',.5)).toBe('Butter — 50 g — 3 ½ tbsp');
 expect(parseIngredient(scaledText('2 tbsp (28 g) butter',2))?.amounts[0].n).toBe(4);
 expect(displayIngredient('450 g cooked chicken',2,'both')).toEqual({main:'900 g cooked chicken',secondary:'≈ 31 ¾ oz'});
 expect(displayIngredient('Butter — 100 g — 7 tbsp',.5,'both')).toEqual({main:'50 g Butter',secondary:'3 ½ tbsp'});
 expect(displayIngredient('1 cup all-purpose flour',1,'both').secondary).toBe('≈ 120 g');
 expect(displayIngredient('½ cup mystery ingredient',2,'metric').main).toContain('236.59 mL');
 expect(instructionDisplay('Add 2 tbsp butter. Bake at 350°F.',['2 tbsp butter'],2,'both')).toContain('4 tbsp butter');
 expect(instructionDisplay('Bake at 350°F.',[],2,'both')).toContain('350°F (177°C)');
 expect(ratioForPan(newPan(),{...newPan(),length:8,width:8})).toBeCloseTo(64/117);
});
test('cross-unit duplicate handling, aliases and unsafe matches stay separate',()=>{
 expect(groupParts([{text:'1 lb beef'},{text:'454 g beef'}])).toHaveLength(1);
 expect(parseQuantity('1 cup AP flour')?.key).toBe(parseQuantity('120 g all-purpose flour')?.key);
 expect(groupParts([{text:'1 tbsp salted butter'},{text:'1 tbsp unsalted butter'}])).toHaveLength(2);
 expect(groupParts([{text:'1 cup whole milk'},{text:'1 cup skim milk'}])).toHaveLength(2);
 expect(groceryLabel([{text:'1 lb beef'},{text:'454 g beef'}])).toBe('2 lb beef');
});
test('independent carts, local meals, eater profiles, backup, resize and remove batch',async()=>{
 const db=new CookbookDB('v4-'+crypto.randomUUID()),other=new CookbookDB('v4-'+crypto.randomUUID()),repo=createRepository(db),second=createRepository(other);await initialize(db);await initialize(other);
 const r=await repo.save({...blankDraft(),title:'Milk recipe',servings:2,ingredients:'1 cup milk',instructions:'Mix.'});
 const e=await repo.saveEater('Alex');const m=await repo.saveMeal({title:r.title,day:'2026-12-28',recipeId:r.id,servings:2,eaterIds:[e.id],guests:1});
 expect(await repo.addGroceries(recipeParts(r,2,m.id))).toBe(1);expect(await repo.addGroceries(recipeParts(r,2,m.id))).toBe(0);await repo.addGroceries(recipeParts(r,2,'extra'));
 expect((await repo.groceries())[0].parts).toHaveLength(2);await repo.resizeBatch(m.id,4);expect(groceryLabel((await repo.groceries())[0].parts)).toBe('3 cups milk');expect(await second.groceries()).toHaveLength(0);
 await repo.setUnits('metric');const b=validateBackup(JSON.parse(JSON.stringify(await repo.exportBackup())));await repo.removeBatch('extra');expect(groceryLabel((await repo.groceries())[0].parts)).toBe('2 cups milk');await repo.restoreBackup(b);expect(await repo.getUnits()).toBe('metric');expect(await repo.meals()).toHaveLength(1);expect(await repo.eaters()).toHaveLength(1);expect((await repo.groceries())[0].parts).toHaveLength(2);await db.delete();await other.delete();
});
test('v3 backup survives v4 restore with old cover order and purchased groceries intact',async()=>{
 const db=new CookbookDB('v3-restore-'+crypto.randomUUID()),r=createRepository(db);await initialize(db);await r.addGroceries([{text:'100 g flour'}]);const g=(await r.groceries())[0];await r.updateGrocery(g.id,{checked:true});
 const b=await r.exportBackup();const legacy={...b,version:3,recipes:b.recipes.map(x=>({...x,schemaVersion:3})),groceries:b.groceries?.map(x=>({...x,schemaVersion:3}))};delete legacy.eaters;delete legacy.meals;delete legacy.kitchen;delete legacy.units;
 await r.restoreBackup(validateBackup(legacy));expect((await r.groceries())[0].checked).toBe(true);expect(await r.getUnits()).toBe('both');expect(await r.list()).toHaveLength(3);await db.delete();
});

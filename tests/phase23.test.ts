import 'fake-indexeddb/auto';
import {test,expect} from 'vitest';
import {recipeKind,recipeYield,validQuantity} from '../src/recipe-kind';
import {CookbookDB,createRepository,initialize,blankDraft} from '../src/db';
import {validateBackup} from '../src/backup';
const draft=(title:string,category='Uncategorized')=>({...blankDraft(),title,category,ingredients:'100 g butter',instructions:'Mix.'});
test('legacy butter bar components are not finished dishes, and dish names are not misclassified',()=>{
 for(const title of ['Roasted Garlic & Parmesan Butter','Maple Bourbon Bacon Butter','Steakhouse Horseradish & Chive Butter','Garlic sauce','Dry rub'])expect(recipeKind(draft(title))).toBe('component');
 expect(recipeKind(draft('Chicken with butter sauce'))).toBe('meal');
 expect(recipeKind({...draft('Garlic sauce'),kind:'meal'})).toBe('meal');
 expect(recipeYield({...draft('Garlic butter'),sourceText:'Garlic butter\n1 stick    /    65–80 min to make'})).toBe('1 stick');
 expect(validQuantity('')).toBeNull();expect(validQuantity('12')).toBe(12);expect(validQuantity('2.5')).toBe(2.5);
});
test('explicit recipe type and yield survive backup restore without changing existing recipes',async()=>{
 const db=new CookbookDB('type-'+crypto.randomUUID()),repo=createRepository(db);await initialize(db);
 const r=await repo.save({...draft('Custom dip'),kind:'component',yieldText:'1 cup'});
 const b=validateBackup(JSON.parse(JSON.stringify(await repo.exportBackup())));await repo.restoreBackup(b);
 const stored=(await repo.list()).find(x=>x.id===r.id)!;expect(stored.kind).toBe('component');expect(stored.yieldText).toBe('1 cup');expect((await repo.list()).length).toBe(4);await db.delete();
});

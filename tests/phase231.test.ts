import 'fake-indexeddb/auto';
import {test,expect} from 'vitest';
import {CookbookDB,createRepository,initialize} from '../src/db';
import {validateBackup} from '../src/backup';
test('checked rows retain position and department, explicit clear and removal undo survive reopening',async()=>{
 const name='phase231-'+crypto.randomUUID();let db=new CookbookDB(name);let repo=createRepository(db);await initialize(db);
 await repo.addGroceries([{text:'banana'},{text:'apple'},{text:'pear'}],'Produce');
 await repo.addGroceries([{text:'milk'}],'Dairy & eggs');
 const initial=await repo.groceries(),ids=initial.map(x=>x.id),target=initial.find(x=>x.parts[0].text==='apple')!;
 await repo.updateGrocery(target.id,{checked:true});expect((await repo.groceries()).map(x=>x.id)).toEqual(ids);
 db.close();db=new CookbookDB(name);repo=createRepository(db);
 expect((await repo.groceries()).find(x=>x.id===target.id)).toMatchObject({checked:true,department:'Produce'});
 await repo.updateGrocery(target.id,{checked:false});expect((await repo.groceries()).map(x=>x.id)).toEqual(ids);
 await repo.updateGrocery(target.id,{checked:true});await repo.clearChecked();expect((await repo.groceries()).map(x=>x.id)).toEqual(ids.filter(id=>id!==target.id));
 db.close();db=new CookbookDB(name);repo=createRepository(db);expect((await repo.lastGroceryRemoval())?.rows).toHaveLength(1);
 await repo.undoLastGroceryRemoval();expect((await repo.groceries()).map(x=>x.id)).toEqual(ids);expect((await repo.groceries()).find(x=>x.id===target.id)?.checked).toBe(true);
 await repo.updateGrocery(target.id,{remove:true});await repo.undoLastGroceryRemoval();expect((await repo.groceries()).map(x=>x.id)).toEqual(ids);
 const backup=validateBackup(await repo.exportBackup());await repo.clearChecked();await repo.restoreBackup(backup);expect(await repo.lastGroceryRemoval()).toBeUndefined();expect((await repo.groceries()).map(x=>x.id)).toEqual(ids);
 await db.delete();
});
test('undoing recipe ingredient removal safely restores merged contributions',async()=>{
 const db=new CookbookDB('phase231-'+crypto.randomUUID()),repo=createRepository(db);await initialize(db);
 await repo.addGroceries([{text:'1 cup milk',recipeId:'r1',ingredientId:'i1'},{text:'2 cups milk',recipeId:'r2',ingredientId:'i2'}]);
 const [before]=await repo.groceries();await repo.removeBatch('r1');expect((await repo.groceries())[0].parts).toHaveLength(1);await repo.undoLastGroceryRemoval();expect((await repo.groceries())[0].parts).toEqual(before.parts);
 await repo.removeBatch('r1');await repo.updateGrocery(before.id,{checked:true});await expect(repo.undoLastGroceryRemoval()).rejects.toThrow(/newer changes/);expect((await repo.groceries())[0].checked).toBe(true);await db.delete();
});

import 'fake-indexeddb/auto';
import {describe,it,expect} from 'vitest';
import {CookbookDB,initialize,filterRecipes} from '../src/db';
describe('local database',()=>{it('seeds once, persists records and filters recipes',async()=>{const db=new CookbookDB('test-'+crypto.randomUUID());await initialize(db);await initialize(db);const records=await db.recipes.toArray();expect(records).toHaveLength(3);expect(filterRecipes(records,'chicken',false)).toHaveLength(2);expect(filterRecipes(records,'',true)).toHaveLength(0);const r=records[0];await db.recipes.update(r.id,{favorite:true});expect(filterRecipes(await db.recipes.toArray(),'',true)).toHaveLength(1);await db.delete();});});

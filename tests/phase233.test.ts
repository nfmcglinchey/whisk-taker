// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import {test,expect,vi} from 'vitest';
vi.mock('mammoth',async importOriginal=>{const m=await importOriginal<typeof import('mammoth')>();return {default:{...m.default,convertToHtml:(input:any,opts:any)=>m.default.convertToHtml({buffer:Buffer.from(input.arrayBuffer)},opts)}};});
import {parseRecipeHtml,dataAsset} from '../src/importer';
import {CookbookDB,createRepository,initialize,toDraft} from '../src/db';
import {validateBackup,DOC_MIME} from '../src/backup';
import {displayIngredient} from '../src/measure';
import {cleanLines,remapGuide,stripStepNumber} from '../src/step-guide';
import {fixtureHtml,groups,steps,fixtureDoc} from './phase233-fixture';
import {recoverGuide} from '../src/recover-guide';
test('structured ingredient groups, all ten steps, correct row-photo association, duplicate ingredients and scales',()=>{
 const photoIds=['cover',...steps.map((_,i)=>'photo-'+(i+1))],photos=photoIds.map(id=>dataAsset(id+'.png','image/png','YWJj','photo',id));
 const [r]=parseRecipeHtml(fixtureHtml(),dataAsset('test.docx',DOC_MIME,'YWJj','document'),photos,'test');
 expect(r.ingredients.split('\n')).toHaveLength(groups.reduce((n,g)=>n+g.length-1,0));
 expect(Object.values(r.ingredientGroups!)).toContain('Smoky honey mustard');expect(r.instructions.split('\n')).toHaveLength(10);
 expect(r.instructions.split('\n').every((s,i)=>s.startsWith(steps[i][0]))).toBe(true);
 expect(r.stepPhotos).toEqual(Object.fromEntries(steps.map((_,i)=>[i,['photo-'+(i+1)]])));
 expect(r.stepIngredients![1]).toEqual([1,2]);expect(r.stepIngredients![3]).toEqual([8,9,10,11,12,13]);
 expect(r.stepReferences![2]).toContain('Prepared marinade');expect(r.stepIngredients![4]).toEqual([5,6]);
 expect(displayIngredient(cleanLines(r.ingredients)[1],2,'metric').main).toBe('400 mL buttermilk');
 expect(stripStepNumber('2 cups flour')).toBe('2 cups flour');
 const next=remapGuide(r,cleanLines(r.ingredients),cleanLines(r.ingredients).map((x,i)=>i===1?'300 ml buttermilk':x),cleanLines(r.instructions),cleanLines(r.instructions));
 expect(next.stepIngredients![1]).toEqual([1,2]);expect(next.ingredientGroups![1]).toBe('Chicken & marinade');
});
test('legacy recovery preserves ids, manually edited quantities, favorites, groceries and backup associations',async()=>{
 const bytes=await fixtureDoc();const {importDocx}=await import('../src/importer');const file=new File([new Uint8Array(bytes)],'fixture.docx',{type:DOC_MIME});
 const [legacy]=await importDocx(file,true,true);const db=new CookbookDB('guide-'+crypto.randomUUID());const repo=createRepository(db);await initialize(db);
 const old=await repo.save(legacy);await repo.toggleFavorite(old.id);const before=(await repo.list()).find(r=>r.id===old.id)!;
 await repo.addGroceries([{text:before.ingredients[0].text,ingredientId:before.ingredients[0].id,recipeId:old.id}]);const groceryId=(await repo.groceries())[0].id;
 const upgraded=await recoverGuide(before,repo);expect(upgraded.id).toBe(old.id);expect(upgraded.favorite).toBe(true);expect(upgraded.instructions).toHaveLength(10);expect(upgraded.guideVersion).toBe(1);expect(upgraded.ingredients.find(i=>i.text===before.ingredients[0].text)?.id).toBe(before.ingredients[0].id);expect((await repo.groceries())[0].id).toBe(groceryId);
 const edit=toDraft(upgraded);edit.stepIngredients={...edit.stepIngredients,1:[1]};const saved=await repo.save(edit);const backup=validateBackup(JSON.parse(JSON.stringify(await repo.exportBackup())));await repo.restoreBackup(backup);expect((await repo.list()).find(r=>r.id===saved.id)?.stepIngredients?.[1]).toEqual([1]);
 const second=await repo.save({...legacy,title:'Edited recipe',ingredients:legacy.ingredients.replace('200 ml buttermilk','240 ml buttermilk')});const recovered=await recoverGuide(second,repo);expect(recovered.ingredients.some(i=>i.text==='240 ml buttermilk')).toBe(true);await db.delete();
});

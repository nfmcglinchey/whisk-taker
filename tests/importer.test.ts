// @vitest-environment jsdom
import {test,expect} from 'vitest';
import {parseRecipeHtml,dataAsset} from '../src/importer';
import {DOC_MIME,validateBackup} from '../src/backup';
const source=dataAsset('fixture.docx',DOC_MIME,'YWJj','document','doc-fixture');
const photo=dataAsset('photo.png','image/png','YWJj','photo','photo-fixture');
test('multi-recipe table and timeline extraction preserves measurements and photos',()=>{
 const html='<p>TEST COLLECTION RECIPE 01 / 02</p><h1>Herb butter</h1><p>1 stick / 20–30 min to make</p><table><tr><td><img src="#wt-photo-fixture"></td><td><p>INGREDIENT\tWEIGHT\tMEASURE</p><p>Butter\t100 g\t7 tbsp</p><p>Herbs\t5 g\t2 tsp</p><p>Before you start Soften butter.</p></td></tr></table><table><tr><td><p>1   Mix</p><p>5 MIN</p><p>Fold the herbs into the butter.</p></td><td><p>2   Chill</p><p>10 MIN</p><p>Chill until firm.</p></td></tr></table><p>TEST COLLECTION RECIPE 02 / 02</p><h1>Toast</h1><p>2 servings / 10 minutes</p><h2>Ingredients</h2><ul><li>2 slices bread</li><li>1 tbsp butter</li></ul><h2>Instructions</h2><ol><li>Toast bread.</li><li>Spread butter.</li></ol>';
 const drafts=parseRecipeHtml(html,source,[photo],'sample');
 expect(drafts).toHaveLength(2);expect(drafts[0].title).toBe('Herb butter');expect(drafts[0].ingredients).toContain('Butter — 100 g — 7 tbsp');expect(drafts[0].instructions.split('\n')).toHaveLength(2);expect(drafts[0].photoIds).toEqual(['photo-fixture']);expect(drafts[0].minutes).toBe(30);expect(drafts[1].servings).toBe(2);expect(drafts[1].instructions).toContain('Spread butter');expect(drafts[1].sourceId).toBe(source.id);
});
test('untrusted markup is not retained as HTML and no external photo is imported',()=>{const r=parseRecipeHtml('<h1>Example</h1><script>bad()</script><img src="https://example.invalid/tracker"><h2>Ingredients</h2><p>1 egg</p><h2>Instructions</h2><p>Cook.</p>',source,[],'sample')[0];expect(r.sourceText).not.toContain('bad()');expect(r.photoIds).toEqual([]);expect(r.ingredients).toBe('1 egg');expect(r.instructions).toBe('Cook.');expect(()=>validateBackup({format:'not-app'})).toThrow();});

import {test,expect} from '@playwright/test';
import {fixtureDoc} from './phase233-fixture';
test('structured DOCX step ingredients, ten photos, manual correction, scaling and offline reload',async({page,context})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'New recipe'}).click();await page.getByRole('button',{name:'Import Word document'}).click();await page.getByLabel('Choose Word documents').setInputFiles({name:'structured-fixture.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:await fixtureDoc()});
 await expect(page.getByRole('heading',{name:'Review imported recipe'})).toBeVisible();await page.getByRole('button',{name:'Save recipe',exact:true}).click();
 await page.getByRole('button',{name:'Open Structured dinner fixture'}).click();await page.getByRole('button',{name:'Instructions',exact:true}).click();
 const cards=page.locator('.step-card');await expect(cards).toHaveCount(10);await expect(page.locator('.step-card .step-image')).toHaveCount(10);
 await expect(cards.nth(3).locator('.step-ingredient-box h5')).toHaveText(['Signature chicken sauce','Smoky honey mustard','Buttermilk steakhouse ranch']);
 await expect(cards.nth(1)).toContainText('200 ml');await expect(page.getByLabel('Adjusted servings',{exact:true})).toHaveCount(1);await page.getByLabel('Adjusted servings',{exact:true}).fill('8');await page.getByLabel('Adjusted servings',{exact:true}).blur();await expect(cards.nth(1)).toContainText('400 mL');
 await expect(cards.nth(2)).toContainText('Prepared marinade');await page.locator('summary[aria-label="Recipe options"]').click();await page.getByRole('button',{name:'Edit recipe'}).click();
 await page.getByText('Ingredients for each step',{exact:true}).click();await page.locator('.step-association summary').filter({hasText:/^Step 2: Mix marinade/}).click();const salt=page.getByLabel('Step 2 ingredient 3: 1 tsp salt',{exact:true});await expect(salt).toBeChecked();await salt.uncheck();
 await page.getByRole('button',{name:'Save recipe',exact:true}).click();await page.getByRole('button',{name:'Instructions',exact:true}).click();await expect(cards.nth(1).locator('.step-ingredient-box li')).toHaveCount(1);
 await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);await context.setOffline(true);await page.reload();await page.getByRole('button',{name:'Open Structured dinner fixture'}).click();await page.getByRole('button',{name:'Instructions',exact:true}).click();await expect(cards).toHaveCount(10);await expect(cards.nth(1).locator('.step-ingredient-box li')).toHaveCount(1);await expect(cards.nth(1)).toContainText('400 mL');
 for(const width of [320,390,820,1280]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
});

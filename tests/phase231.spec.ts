import {test,expect} from '@playwright/test';
test('shopping rows stay put, tap text, offline reload, clear and undo',async({page,context})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 const nav=page.getByRole('navigation');await nav.getByRole('button',{name:'Groceries'}).click();
 for(const item of ['carrot','apple','broccoli','milk']){await page.getByLabel('Grocery item').fill(item);await page.getByRole('button',{name:'Add item',exact:true}).click();await expect(page.getByLabel(item,{exact:true})).toBeVisible();}
 const order=()=>page.locator('.grocery-group .grocery-item').evaluateAll(rows=>rows.map(row=>[row.closest('section')?.querySelector('h3')?.textContent,row.querySelector('input')?.getAttribute('aria-label')]));
 const before=await order(),apple=page.getByLabel('apple',{exact:true}),row=page.locator('.grocery-item').filter({has:apple});
 await row.locator('label span').first().click();await expect(apple).toBeChecked();await expect(row.locator('label span').first()).toHaveCSS('text-decoration-line','line-through');expect(await order()).toEqual(before);
 await row.locator('label span').first().click();await expect(apple).not.toBeChecked();await row.locator('label span').first().click();await expect(apple).toBeChecked();
 await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);await context.setOffline(true);await page.reload();await nav.getByRole('button',{name:'Groceries'}).click();await expect(apple).toBeChecked();expect(await order()).toEqual(before);
 await page.getByRole('button',{name:'Clear purchased items'}).click();await expect(apple).toHaveCount(0);await expect(page.getByText('1 purchased item cleared')).toBeVisible();await page.reload();await nav.getByRole('button',{name:'Groceries'}).click();await page.getByRole('button',{name:'Undo',exact:true}).click();await expect(apple).toBeChecked();expect(await order()).toEqual(before);
 await page.getByLabel('Options for apple').click();await page.getByRole('button',{name:'Remove apple',exact:true}).click();await expect(apple).toHaveCount(0);await page.getByRole('button',{name:'Undo',exact:true}).click();await expect(apple).toBeChecked();expect(await order()).toEqual(before);
 for(const width of [320,390,820,1280]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect((await row.locator('label.check-row').boundingBox())!.height).toBeGreaterThanOrEqual(60);}
});
test('return from recipe restores library position, direct import and planner controls',async({page})=>{
 await page.setViewportSize({width:390,height:600});await page.goto('/');await expect(page.locator('.recipe-card')).toHaveCount(3);
 const last=page.locator('.recipe-open').last();await last.scrollIntoViewIfNeeded();const y=await page.evaluate(()=>scrollY);expect(y).toBeGreaterThan(0);await last.click();await page.getByRole('button',{name:'Back to recipe library'}).click();await expect.poll(()=>page.evaluate(()=>scrollY)).toBeGreaterThanOrEqual(y-10);
 await page.getByRole('button',{name:'New recipe'}).click();await page.getByRole('button',{name:'Import Word document'}).click();await page.getByRole('button',{name:'Back to recipes'}).click();await expect(page.getByRole('heading',{name:'Recipe collection'})).toBeVisible();
 await page.getByRole('navigation').getByRole('button',{name:'Meals'}).click();await page.getByRole('button',{name:'Next week'}).click();await page.getByRole('button',{name:'This week'}).click();await expect(page.getByText('Today',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Add meal /}).first().click();await page.getByRole('button',{name:'Eating out',exact:true}).click();await page.getByRole('button',{name:'Save meal'}).click();await page.getByRole('button',{name:'Remove meal Eating out'}).click();await page.getByRole('button',{name:'Undo meal removal'}).click();await expect(page.getByRole('button',{name:'Eating out',exact:true})).toBeVisible();
});

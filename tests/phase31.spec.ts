import {test,expect} from '@playwright/test';
test('family settings are optional, responsive and offline cookbook still works',async({page,context})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await expect(page.locator('.recipe-card')).toHaveCount(3);
 await page.getByRole('navigation').getByRole('button',{name:'Settings'}).click();
 await page.getByText('Family & account',{exact:true}).click();
 await expect(page.getByText('Device cookbook stays here.')).toBeVisible();
 await expect(page.getByRole('button',{name:'Continue with Google'})).toBeVisible();
 for(const width of [390,768,1280]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
 await page.evaluate(()=>navigator.serviceWorker.ready);await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
 await context.setOffline(true);await page.reload();await expect(page.locator('.recipe-card')).toHaveCount(3);
 await page.getByRole('navigation').getByRole('button',{name:'Settings'}).click();
 await page.getByText('Family & account',{exact:true}).click();
 await expect(page.getByText('Offline — account changes need internet.',{exact:false})).toBeVisible();
 await expect(page.getByRole('button',{name:'Continue with Google'})).toBeDisabled();
});

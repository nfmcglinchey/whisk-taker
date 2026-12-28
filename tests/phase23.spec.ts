import {test,expect} from '@playwright/test';
test('phone serving edit, component yield, four tabs, modal accessibility and independent prep',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await expect(page.getByRole('navigation').getByRole('button')).toHaveCount(4);
 await page.getByRole('button',{name:'Open Creamy Garlic Parmesan Orzo'}).click();
 const input=page.getByLabel('Adjusted servings',{exact:true});await input.click();await input.fill('');await expect(input).toHaveValue('');await input.pressSequentially('12');await expect(input).toHaveCount(1);await input.blur();await expect(input).toHaveCount(1);await expect(input).toHaveValue('12');
 await expect(page.getByLabel('900 g ground beef',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Decrease adjusted servings'}).click();await expect(input).toHaveCount(1);await expect(input).toHaveValue('11');
 await page.getByRole('button',{name:'Reset adjusted servings'}).click();await expect(input).toHaveCount(1);await expect(input).toHaveValue('6');
 await expect(page.getByText('Adjust for cookware')).toHaveCount(0);
 await page.getByRole('button',{name:'Prep checklist'}).click();await page.getByLabel('450 g ground beef',{exact:true}).check();await page.getByRole('button',{name:'Shopping',exact:true}).click();await expect(page.getByLabel('450 g ground beef',{exact:true})).not.toBeChecked();
 await page.getByRole('navigation').getByRole('button',{name:'Recipes'}).click();await page.getByRole('button',{name:'New recipe'}).click();await expect(page.getByRole('dialog',{name:'Add to cookbook'})).toBeVisible();await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);await page.getByRole('button',{name:'New recipe'}).click();await page.getByRole('button',{name:'Create recipe'}).click();
 await page.getByLabel('Recipe name').fill('Roasted Garlic & Parmesan Butter');await page.getByLabel('Yield',{exact:true}).fill('1 stick');await page.getByLabel('Ingredients').fill('100 g butter');await page.getByLabel('Instructions').fill('Mix butter.');await page.getByRole('button',{name:'Save recipe',exact:true}).click();await expect(page.getByRole('heading',{name:'Roasted Garlic & Parmesan Butter'})).toBeVisible();await expect(page.getByLabel('Adjusted servings',{exact:true})).toHaveCount(0);await expect(page.getByText('Adjust for cookware')).toHaveCount(0);await page.getByRole('button',{name:'Increase batches'}).click();await expect(page.getByLabel('125 g butter',{exact:true})).toBeVisible();
 await page.getByRole('navigation').getByRole('button',{name:'Meals'}).click();await page.getByRole('button',{name:/Add meal /}).first().click();await expect(page.getByRole('dialog',{name:'Plan a meal'})).toBeVisible();await page.getByRole('button',{name:'Eating out',exact:true}).click();await expect(page.getByLabel('Meal servings')).toHaveCount(0);await page.getByRole('button',{name:'Save meal'}).click();await expect(page.getByRole('button',{name:'Eating out',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

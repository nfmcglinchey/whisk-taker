import {test,expect,type Page} from '@playwright/test';
const emulator=process.env.WHISK_EMULATOR_TEST==='true';
test.skip(!emulator,'Requires Firebase Auth and Firestore emulators and emulator-only build');
async function open(page:Page){await page.goto('/');await page.getByRole('navigation').getByRole('button',{name:'Settings'}).click();await page.getByText('Family & account',{exact:true}).click();}
async function register(page:Page,email:string){
 await open(page);await page.getByRole('button',{name:'Create an account',exact:true}).click();
 await page.getByLabel('Email',{exact:true}).fill(email);await page.getByLabel('Password',{exact:true}).fill('TestPassword123!');const send=page.waitForResponse(r=>r.url().includes('accounts:sendOobCode')&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Create account',exact:true}).click();
 const sent=await send;expect(sent.status()).toBe(200);expect(sent.request().postDataJSON().requestType).toBe('VERIFY_EMAIL');expect(sent.request().postDataJSON().continueUrl).toBeUndefined();
 await expect(page.getByRole('heading',{name:'Verify your email'})).toBeVisible();
 await expect(page.getByText('Firebase accepted the verification request. Inbox delivery is not confirmed.')).toBeVisible();
 await expect(page.getByRole('button',{name:/Send again in/})).toBeDisabled();
 await page.getByRole('button',{name:"I've verified my email"}).click();
 await expect(page.getByText('Firebase still shows this email as unverified.')).toBeVisible();
 await expect(page.getByRole('button',{name:'Create household',exact:true})).toHaveCount(0);
 const res=await page.request.get('http://127.0.0.1:9099/emulator/v1/projects/demo-whisk-taker/oobCodes');
 const data=await res.json();const oob=data.oobCodes.find((c:any)=>c.email===email&&c.requestType==='VERIFY_EMAIL');expect(oob).toBeTruthy();
 // Auth emulator action link verifies the actual SDK-created account.
 const result=await page.request.post('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:update?key=demo-key',{data:{oobCode:oob.oobCode}});expect(result.ok()).toBe(true);
 await page.getByRole('button',{name:"I've verified my email"}).click();await expect(page.getByRole('heading',{name:'Your households'})).toBeVisible();
}
test('two real emulator auth accounts invite, join, leave and delete',async({browser})=>{
 const a=await browser.newContext(),b=await browser.newContext(),owner=await a.newPage(),guest=await b.newPage();
 const n=Date.now();await register(owner,'owner'+n+'@example.com');await register(guest,'guest'+n+'@example.com');
 await owner.getByLabel('New household name').fill('Family One');await owner.getByRole('button',{name:'Create household',exact:true}).click();
 await expect(owner.getByRole('heading',{name:'Family One'})).toBeVisible();
 await owner.getByLabel('Invite by email').fill('guest'+n+'@example.com');await owner.getByRole('button',{name:'Create invitation'}).click();
 await expect(owner.getByLabel('Copy invitation code',{exact:true})).toHaveValue(/\.[a-f0-9]{64}$/);const value=await owner.getByLabel('Copy invitation code',{exact:true}).inputValue();expect(value).toMatch(/\.[a-f0-9]{64}$/);
 await guest.getByLabel('Invitation code',{exact:true}).fill(value);await guest.getByRole('button',{name:'Join household'}).click();
 await expect(guest.getByRole('heading',{name:'Family One'})).toBeVisible();await expect(guest.getByRole('button',{name:'Create invitation'})).toHaveCount(0);
 guest.on('dialog',d=>d.accept());await guest.getByRole('button',{name:'Leave household'}).click();await expect(guest.getByText('No households yet.')).toBeVisible();
 await guest.getByText('Account privacy').click();await guest.getByRole('button',{name:'Delete account'}).click();await expect(guest.getByRole('button',{name:'Sign in',exact:true})).toBeVisible();
 await a.close();await b.close();
});

test('failed verification request preserves created account and permits explicit retry',async({page})=>{
 const email='verification-failure-'+Date.now()+'@example.com';
 await open(page);await page.getByRole('button',{name:'Create an account',exact:true}).click();
 await page.getByLabel('Email',{exact:true}).fill(email);await page.getByLabel('Password',{exact:true}).fill('TestPassword123!');
 // Only the emulator request is simulated as a rejected API call.
 const pattern='**/accounts:sendOobCode?*';
 await page.route(pattern,route=>route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({error:{code:400,message:'OPERATION_NOT_ALLOWED'}})}));
 const failed=page.waitForResponse(r=>r.url().includes('accounts:sendOobCode')&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Create account',exact:true}).click();expect((await failed).status()).toBe(400);
 await expect(page.getByRole('heading',{name:'Verify your email'})).toBeVisible();
 await expect(page.getByText('Firebase rejected the request because of its configuration.')).toBeVisible();
 await expect(page.getByText('auth/operation-not-allowed',{exact:false})).toBeVisible();
 await expect(page.getByRole('button',{name:'Create household',exact:true})).toHaveCount(0);
 await page.unroute(pattern);
 const retry=page.waitForResponse(r=>r.url().includes('accounts:sendOobCode')&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Send again',exact:true}).click();const retried=await retry;expect(retried.status()).toBe(200);expect(retried.request().postDataJSON().requestType).toBe('VERIFY_EMAIL');expect(retried.request().postDataJSON().continueUrl).toBeUndefined();
 await expect(page.getByText('Firebase accepted the verification request. Inbox delivery is not confirmed.')).toBeVisible();
 await expect(page.getByRole('button',{name:/Send again in/})).toBeDisabled();
});

test('verification status and cooldown survive closing settings and reloading, then refresh on return',async({page})=>{
 const email='verification-return-'+Date.now()+'@example.com';await open(page);
 await page.getByRole('button',{name:'Create an account',exact:true}).click();
 await page.getByLabel('Email',{exact:true}).fill(email);await page.getByLabel('Password',{exact:true}).fill('TestPassword123!');
 await page.getByRole('button',{name:'Create account',exact:true}).click();
 await expect(page.getByText('Firebase accepted the verification request. Inbox delivery is not confirmed.')).toBeVisible();
 await page.getByText('Family & account',{exact:true}).click();await page.getByText('Family & account',{exact:true}).click();
 await expect(page.getByRole('button',{name:/Send again in/})).toBeDisabled();
 await open(page);
 await expect(page.getByText('Firebase accepted the verification request. Inbox delivery is not confirmed.')).toBeVisible();
 await expect(page.getByRole('button',{name:/Send again in/})).toBeDisabled();
 const codes=await (await page.request.get('http://127.0.0.1:9099/emulator/v1/projects/demo-whisk-taker/oobCodes')).json();
 const action=codes.oobCodes.find((c:any)=>c.email===email&&c.requestType==='VERIFY_EMAIL');expect(action).toBeTruthy();
 const result=await page.request.post('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:update?key=demo-key',{data:{oobCode:action.oobCode}});expect(result.ok()).toBe(true);
 // Reopening the panel simulates returning from a separate mail browser.
 await page.getByText('Family & account',{exact:true}).click();await page.getByText('Family & account',{exact:true}).click();
 await expect(page.getByRole('heading',{name:'Your households'})).toBeVisible();
});

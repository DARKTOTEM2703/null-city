import {test,expect,type BrowserContext,type Page}from'@playwright/test';

async function dismissRecovery(page:Page){const dialog=page.getByTestId('recovery-dialog');await expect(dialog).toBeVisible();await expect(page.getByTestId('recovery-code')).toHaveText(/^[a-f0-9]{64}$/);await page.getByTestId('recovery-dismiss').click({force:true})}

test('el enlace privado crea la segunda cuenta y la conecta sin un código alfa aparte',async({browser})=>{
 test.setTimeout(60000);
 const ownerContext=await browser.newContext({viewport:{width:1280,height:720}}),partnerContext=await browser.newContext({viewport:{width:1280,height:720}});
 try{
  const owner=await ownerContext.newPage();await owner.goto('/');await owner.getByTestId('new-game-menu').click();await owner.getByTestId('player-name').fill('Owner local');await owner.getByTestId('signup-code').fill('nullcity-test-alpha-code-slot-a-2026-unique');await owner.getByTestId('create-game').click();await dismissRecovery(owner);await owner.getByTestId('intro-continue').click({force:true});const inviteDialog=owner.getByRole('dialog',{name:'Invitación privada'});await expect(inviteDialog).toBeVisible();const inviteLink=await inviteDialog.getByTestId('invite-share-text').inputValue();
  const partner=await partnerContext.newPage();await partner.goto(inviteLink);await expect(partner.getByTestId('auth-join')).toBeVisible();await partner.getByTestId('player-name').fill('Vane local');await expect(partner.getByTestId('signup-code')).toHaveCount(0);await partner.getByTestId('join-game').click();await dismissRecovery(partner);await expect(partner.getByTestId('apartment-scene')).toBeVisible();await partner.getByTestId('intro-continue').click({force:true});await expect(partner.locator('.connection')).toContainText('CONECTADO',{timeout:15000});await expect(owner.locator('.connection')).toContainText('CONECTADO',{timeout:15000});await expect(owner.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA',{timeout:15000});await expect(owner.getByTestId('apartment-scene')).toHaveAttribute('data-home-peer-visible','true');await expect(partner.getByTestId('apartment-scene')).toHaveAttribute('data-home-peer-visible','true');
 }finally{await ownerContext.close();await partnerContext.close()}
});

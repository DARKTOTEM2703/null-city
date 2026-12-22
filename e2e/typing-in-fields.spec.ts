import {test,expect,type Page}from'@playwright/test';

// Teclado real: las teclas del juego (WASD, E, flechas, espacio…) no deben bloquear la escritura.
const SAMPLE='wasd e hello world, ¿qué tal? ABC';
async function enter(page:Page){await page.goto('/?e2e-canvas');await page.getByTestId('new-game-menu').click();await page.getByTestId('player-name').fill('Typing check');await page.getByTestId('create-game').click();const r=page.getByTestId('recovery-dialog');await expect(r).toBeVisible({timeout:10000});await r.getByTestId('recovery-dismiss').click({force:true});await page.getByTestId('intro-continue').click({force:true});await expect(page.locator('.connection')).toContainText('CONECTADO',{timeout:15000});const inv=page.getByRole('dialog',{name:'Invitación privada'});if(await inv.count())await inv.getByRole('button',{name:'×'}).click({force:true})}

test('se puede escribir con teclas reales en NULL//VOICE',async({page})=>{
 await enter(page);await page.getByTestId('open-voice').click();
 const box=page.getByTestId('voice-answer');await box.click();await page.keyboard.type(SAMPLE,{delay:15});
 await expect(box).toHaveValue(SAMPLE);
});

test('se puede escribir con teclas reales en el editor SQL de Data Vault',async({page})=>{
 await enter(page);
 await page.getByTestId('place-cafe').evaluate(e=>(e as HTMLButtonElement).click());await page.getByTestId('talk-tia').click();await page.getByTestId('open-vault').click();
 await page.getByTestId('dv-next').click();for(const id of [1,2,3])await page.getByTestId(`crate-${id}`).click();await page.getByTestId('dv-next').click();await page.getByTestId('dv-next').click();
 const editor=page.getByLabel('Consulta SQL de la misión');await editor.click();await page.keyboard.type('select name from products where stock = 0',{delay:15});
 await expect(editor).toHaveValue('select name from products where stock = 0');
});

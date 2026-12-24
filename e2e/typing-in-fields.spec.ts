import {openTool} from './gameplay-helpers';
import {test,expect,type Page}from'@playwright/test';

// Teclado real: las teclas del juego (WASD, E, flechas, espacio…) no deben bloquear la escritura.
const SAMPLE='wasd e hello world, ¿qué tal? ABC';
async function enter(page:Page){await page.goto('/?e2e-canvas');await page.getByTestId('new-game-menu').click();await page.getByTestId('player-name').fill('Typing check');await page.getByTestId('create-game').click();const r=page.getByTestId('recovery-dialog');await expect(r).toBeVisible({timeout:10000});await r.getByTestId('recovery-dismiss').click({force:true});await page.getByTestId('intro-continue').click({force:true});await expect(page.locator('.connection')).toContainText('CONECTADO',{timeout:15000});const inv=page.getByRole('dialog',{name:'Invitación privada'});if(await inv.count())await inv.getByRole('button',{name:'×'}).click({force:true})}

test('se puede escribir con teclas reales en NULL//VOICE',async({page})=>{
 await enter(page);await openTool(page,'open-voice');
 const box=page.getByTestId('voice-answer');await box.click();await page.keyboard.type(SAMPLE,{delay:15});
 await expect(box).toHaveValue(SAMPLE);
});

test('se puede escribir con teclas reales en la pantalla del café',async({page})=>{
 await enter(page);await page.evaluate(()=>{const id=JSON.parse(localStorage.getItem('nullcity-auth-v1')!).playerId;localStorage.setItem(`nullcity:datavault:quest:${id}`,JSON.stringify({opened:[1,2,3],ask:1}))});
 await page.getByTestId('place-cafe').evaluate(e=>(e as HTMLButtonElement).click());await page.getByTestId('talk-tia').click();await page.getByTestId('open-vault').click();
 const scene=page.getByTestId('apartment-scene'),at=async()=>(await scene.getAttribute('data-home-local-position'))!.split(',').map(Number);
 await page.keyboard.down('w');await expect.poll(async()=>(await at())[1],{timeout:15000,intervals:[40]}).toBeLessThanOrEqual(276);await page.keyboard.up('w');
 await page.keyboard.down('d');await expect.poll(async()=>(await at())[0],{timeout:15000,intervals:[40]}).toBeGreaterThanOrEqual(725);await page.keyboard.up('d');await page.keyboard.press('e',{delay:90});
 const editor=page.getByTestId('quest-sql');await editor.click();await page.keyboard.type('select name, stock from products where stock = 0',{delay:15});await expect(editor).toHaveValue('select name, stock from products where stock = 0');
});

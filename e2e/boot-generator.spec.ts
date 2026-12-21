import {test,expect} from '@playwright/test';
import {mkdirSync} from 'node:fs';
import {walkToInteraction} from './gameplay-helpers';

async function enter(page:any,name:string){
 await page.goto('/?e2e-canvas');await page.getByTestId('player-name').fill(name);await page.getByTestId(name==='Ada'?'avatar-goth':'avatar-cyberpunk').click();
}

test('el generador de Boot Sequence requiere diagnóstico, operación y revisión de ambas personas',async({browser})=>{
 test.setTimeout(60000);
 const a=await browser.newContext({viewport:{width:1360,height:900}}),b=await browser.newContext({viewport:{width:1360,height:900}});const first=await a.newPage(),second=await b.newPage();
 try{
  await enter(first,'Ada');await first.getByTestId('create-game').click();await first.getByTestId('recovery-dismiss').click();await first.getByTestId('intro-continue').click();await first.getByTestId('quest-journal').click();
  await first.getByTestId('room-code').click();const room=await first.getByTestId('city-room-code').innerText(),invite=await first.getByTestId('invite-token').innerText();await first.getByRole('dialog',{name:'Invitación privada'}).getByRole('button',{name:'×'}).click({force:true});await expect(first.getByRole('dialog',{name:'Invitación privada'})).toHaveCount(0);
  await enter(second,'Grace');await second.getByTestId('join-code').fill(room);await second.getByTestId('join-token').fill(invite);await second.getByTestId('join-game').click();await second.getByTestId('recovery-dismiss').click();await second.getByTestId('intro-continue').click();await second.getByTestId('quest-journal').click();
  await expect(first.locator('.connection')).toContainText('CONECTADO',{timeout:15000});await expect(second.locator('.connection')).toContainText('CONECTADO',{timeout:15000});await expect(first.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA',{timeout:15000});await expect(second.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA',{timeout:15000});
  await first.getByTestId('adventure-wake').click();await second.getByTestId('adventure-wake').click();await first.getByTestId('quest-journal').click();await second.getByTestId('quest-journal').click();
  await first.locator('.game canvas').click();await walkToInteraction(first,'nova',{minX:390,maxX:480,minY:315,maxY:390});await first.keyboard.down('e');await first.waitForTimeout(180);await first.keyboard.up('e');
  await first.getByRole('button',{name:'¿Qué pasó primero?'}).click();await first.getByRole('button',{name:'BUSCAR EL REGISTRO'}).click();
  await first.getByTestId('quest-journal').click();await walkToInteraction(first,'terminal',{minX:65,maxX:115,minY:235,maxY:305});await first.keyboard.down('e');await first.waitForTimeout(180);await first.keyboard.up('e');
  await expect(first.getByTestId('generator-puzzle')).toBeVisible();await expect(second.getByTestId('generator-puzzle')).toBeVisible();await expect(first.getByTestId('generator-clue')).toContainText('línea roja');await expect(second.getByTestId('generator-clue')).toHaveCount(0);
  await second.getByTestId('generator-switch-0').click();await second.getByTestId('generator-switch-2').click();await second.getByTestId('generator-plan-send').click();await expect(first.getByTestId('generator-partner-plan')).toContainText('L1:ON · L2:OFF · L3:ON');
  mkdirSync('artifacts/multiplayer',{recursive:true});await first.screenshot({path:'artifacts/multiplayer/generator-owner.png'});await second.screenshot({path:'artifacts/multiplayer/generator-operator.png'});
  await first.getByTestId('generator-review').click();await second.getByTestId('generator-run').click();await expect(first.getByTestId('robot-puzzle')).toBeVisible();await expect(second.getByTestId('robot-puzzle')).toBeVisible();
  await first.evaluate(()=>{const socket=(window as any).__nullCitySocket as WebSocket|undefined;if(!socket)throw new Error('authenticated game socket not available');socket.close(4000,'local reconnect acceptance')});
  await expect(first.locator('.connection')).toContainText('CONECTADO',{timeout:12000});await expect(first.getByTestId('robot-puzzle')).toBeVisible();await expect(first.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA',{timeout:12000});
 }finally{await a.close();await b.close()}
});

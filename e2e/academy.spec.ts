import {test,expect,type Page}from'@playwright/test';
import {mkdirSync}from'node:fs';
import {DISTRICTS}from'../src/academy/levels';
import type {Task}from'../src/academy/types';
import {openTool}from'./gameplay-helpers';

const OUT='artifacts/academy';
async function enter(page:Page,name:string){mkdirSync(OUT,{recursive:true});await page.goto('/?e2e-canvas');await page.getByTestId('new-game-menu').click();await page.getByTestId('player-name').fill(name);await page.getByTestId('create-game').click();await page.getByTestId('recovery-dismiss').click({force:true});await page.getByTestId('intro-continue').click({force:true});const d=page.getByRole('dialog',{name:'Invitación privada'});if(await d.count())await d.getByRole('button',{name:'×'}).click({force:true})}
/** Resuelve un reto por la interfaz, con la respuesta de referencia. */
async function solve(page:Page,t:Task){
 const run=page.getByTestId('ac-run');
 if(t.k==='code'||t.k==='sql'||t.k==='web'){await page.getByTestId('ac-code').fill(t.ref);await run.click()}
 else if(t.k==='gap'){for(const [i,g] of t.gaps.entries())await page.getByTestId(`ac-gap-${i}`).fill(String(g[0]));await run.click()}
 else if(t.k==='pick')await page.getByTestId(`ac-option-${t.ok}`).click();
 else if(t.k==='bug')await page.getByTestId(`ac-line-${t.bad}`).click();
 else if(t.k==='order'){for(const i of t.lines.keys())await page.getByTestId(`ac-piece-${i}`).click();await run.click()}
 else for(const s of t.steps){await page.getByTestId('ac-term').fill(s.sample);await page.getByTestId('ac-term').press('Enter')}
}

// Los 120 niveles, jugados de verdad por la interfaz. En cuatro partes para poder correrlas por separado.
for(const part of [0,1,2,3])test(`distritos ${part*5+1} a ${part*5+5}: cada nivel se puede terminar y enciende su luz`,async({page})=>{
 test.setTimeout(300000);await page.setViewportSize({width:1366,height:768});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/Content Security|Refused/.test(m.text()))errors.push(m.text())});
 await enter(page,`Parte ${part}`);await openTool(page,'open-city');await expect(page.getByTestId('ac-count')).toHaveText('0 de 120 luces encendidas');
 for(const d of DISTRICTS.slice(part*5,part*5+5)){
  await page.getByTestId(`ac-d${d.n}`).click();await page.getByTestId('ac-go').click();
  for(const [n,l] of d.levels.entries())for(const [i,t] of l.tasks.entries()){
   await expect(page.getByRole('heading',{name:t.task,exact:true}),l.id).toBeVisible();await solve(page,t);
   await expect(page.getByTestId('ac-say'),`${l.id}.${i+1}`).toHaveText(t.win,{timeout:30000});
   if((d.n===1&&n===0&&i===0)||(d.n===9&&n===2&&i===0)||(d.n===13&&n===2&&i===0)||(d.n===19&&n===1&&i===0)||(d.n===7&&n===2&&i===0)||(d.n===5&&n===5&&i===1)){await page.waitForTimeout(1400);await page.screenshot({path:`${OUT}/${l.id}-${i+1}.png`})}
   await page.getByTestId('ac-next').press('Enter');
  }
  await expect(page.getByTestId(`ac-d${d.n}`)).toHaveAccessibleName(/6 de 6 luces/);
 }
 await expect(page.getByTestId('ac-count')).toHaveText('30 de 120 luces encendidas');await page.waitForTimeout(900);await page.screenshot({path:`${OUT}/ciudad-${part}.png`});expect(errors).toEqual([]);
});

test('equivocarse enseña: error con su línea, pistas, ventanas a medias y «Enséñame cómo»',async({page})=>{
 await page.setViewportSize({width:1366,height:768});await enter(page,'Ana');await openTool(page,'open-city');await page.screenshot({path:`${OUT}/ciudad-vacia.png`});
 await page.getByTestId('ac-d2').click();await page.getByTestId('ac-l2').click();const code=page.getByTestId('ac-code'),say=page.getByTestId('ac-say');
 await code.fill('String luz(int segundo) {\n  if (segundo < 30) return "verde"\n  return "rojo";\n}');await code.press('Control+Enter');await expect(say).toContainText('Falta un punto y coma');await expect(page.locator('.ac-editor .bad')).toHaveText('2');
 await code.fill('String luz(int segundo) {\n  if (segundo < 30) return "verde";\n  return "rojo";\n}');await page.getByTestId('ac-run').click();await expect(say).toContainText('Encendiste 2 de 4');await expect(page.locator('[data-testid=ac-lights] .on')).toHaveCount(2);await page.waitForTimeout(900);await page.screenshot({path:`${OUT}/a-medias.png`});
 await page.getByTestId('ac-hint').click();await expect(page.locator('.ac-hints li')).toHaveCount(1);
 await code.fill('String luz(int segundo) {\n  while (true) { }\n}');await page.getByTestId('ac-run').click();await expect(say).toContainText('nunca termina');await page.getByTestId('ac-show').click();await expect(page.getByLabel('Una forma de hacerlo')).toContainText('amarillo');
 // Cerrar por accidente no pierde lo escrito; Escape sube un nivel a la vez y no abre la pausa.
 await page.keyboard.press('Escape');await expect(page.getByTestId('ac-info')).toBeVisible();await page.getByTestId('ac-l2').click();await expect(code).toHaveValue(/while \(true\)/);
 await page.keyboard.press('Escape');await page.keyboard.press('Escape');await expect(page.getByTestId('academy')).toHaveCount(0);await expect(page.getByRole('dialog',{name:'Juego en pausa'})).toHaveCount(0);
});

test('las luces viajan con la cuenta y se ven bien en el teléfono',async({page})=>{
 test.setTimeout(90000);await enter(page,'Beto');await openTool(page,'open-city');await page.getByTestId('ac-go').click();
 for(const t of DISTRICTS[0].levels[0].tasks){await solve(page,t);await expect(page.getByTestId('ac-say')).toHaveText(t.win);await page.getByTestId('ac-next').click()}
 await expect.poll(()=>page.evaluate(async()=>{const s=JSON.parse(localStorage.getItem('nullcity-auth-v1')!),m=JSON.parse(localStorage.getItem(`nullcity:save:${s.playerId}`)??'{}');return m.json?JSON.parse(m.json).quests.d01?.opened:null}),{timeout:15000}).toEqual([1]);
 await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('nullcity-auth-v1')!);localStorage.removeItem(`nullcity:academy:${s.playerId}`);localStorage.removeItem(`nullcity:save:${s.playerId}`)});await page.reload();await expect(page.locator('.connection')).toHaveText('CONECTADO',{timeout:15000});await openTool(page,'open-city');await expect(page.getByTestId('ac-count')).toHaveText('1 de 120 luces encendidas');
 await page.setViewportSize({width:390,height:844});for(const [n,go] of [['movil-ciudad',null],['movil-nivel','ac-go']] as const){if(go)await page.getByTestId(go).click();await page.waitForTimeout(300);expect(await page.getByTestId('academy').evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);await page.screenshot({path:`${OUT}/${n}.png`})}
});

import {test,expect,type Page}from'@playwright/test';
import {mkdirSync}from'node:fs';
mkdirSync('artifacts/datavault',{recursive:true});

async function create(page:Page,name:string){await page.goto('/?e2e-canvas');await page.getByTestId('new-game-menu').click();await page.getByTestId('player-name').fill(name);await page.getByTestId('create-game').click();const recovery=page.getByTestId('recovery-dialog');await expect(recovery).toBeVisible({timeout:10000});await recovery.getByTestId('recovery-dismiss').click({force:true});await page.getByTestId('intro-continue').click({force:true});await expect(page.locator('.connection')).toContainText('CONECTADO',{timeout:15000})}
async function invitation(page:Page){await page.getByTestId('room-code').click();const room=await page.getByTestId('city-room-code').innerText(),token=await page.getByTestId('invite-token').innerText();await page.getByRole('dialog',{name:'Invitación privada'}).getByRole('button',{name:'×'}).click({force:true});return{room,token}}
async function openVault(page:Page){const inv=page.getByRole('dialog',{name:'Invitación privada'});if(await inv.count())await inv.getByRole('button',{name:'×'}).click({force:true});await page.getByTestId('place-cafe').evaluate(e=>(e as HTMLButtonElement).click());await expect(page.getByTestId('apartment-title')).toHaveText('Café Lúmen');await page.getByTestId('talk-tia').click();await page.getByTestId('open-vault').click();await expect(page.getByTestId('datavault')).toBeVisible()}
async function toCoop(page:Page,shots?:string){
 const shot=async(n:string)=>{if(shots)await page.screenshot({path:`artifacts/datavault/${shots}-${n}.png`})};
 await shot('1-brief');await page.getByTestId('dv-next').click();
 for(const id of [1,2,3])await page.getByTestId(`crate-${id}`).click();
 await expect(page.getByTestId('dv-crate-card')).toBeVisible();await shot('2-explore');
 await page.getByTestId('dv-next').click();await shot('3-schema');await page.getByTestId('dv-next').click();
 await page.getByTestId('guess-columns-1').check();
 for(const b of await page.getByTestId('dv-guided').all()){await b.click();await expect(page.getByTestId('dv-notice')).toContainText('fila',{timeout:30000})}
 await shot('4-select');await page.getByTestId('dv-next').click();
 await page.getByTestId('guess-filter-1').check();
 for(const b of await page.getByTestId('dv-guided').all()){await b.click();await expect(page.getByTestId('dv-notice')).toContainText('fila',{timeout:30000})}
 await page.getByTestId('dv-next').click();await expect(page.getByTestId('dv-coop1')).toBeVisible();
}
const editor=(p:Page)=>p.getByLabel('Consulta SQL de la misión');

test('Data Vault: misión 1 en solitario, con sandbox, datos variados y consecuencia visible',async({page})=>{
 test.setTimeout(240000);
 await create(page,'Vault solo');await openVault(page);await toCoop(page,'solo');
 // Escritura, WITH con DML y límite de tiempo: nada de esto modifica ni cuelga el sandbox.
 await editor(page).fill('WITH d AS (DELETE FROM products RETURNING *) SELECT * FROM d');await page.getByTestId('dv-run').click();
 await expect(page.getByTestId('dv-notice')).toContainText('no está permitida');
 await editor(page).fill('SELECT count(*) FROM generate_series(1, 2000000000)');await page.getByTestId('dv-run').click();
 await expect(page.getByTestId('dv-notice')).toContainText('superó el límite',{timeout:20000});
 // Respuesta copiada a la tabla visible: pasa con los datos visibles y falla con otros.
 await editor(page).fill("SELECT name FROM products WHERE name IN ('Cable de datos','Mouse óptico') ORDER BY name");await page.getByTestId('dv-check').click();
 await expect(page.getByTestId('dv-verdict')).toHaveClass(/bad/,{timeout:60000});
 await expect(page.getByTestId('dv-verdict')).toContainText('✓ datos visibles');
 await expect(page.getByTestId('dv-notice')).toContainText('no solo esta tabla');
 await expect(page.getByTestId('dv-next')).toHaveCount(0);
 // Solución correcta.
 await editor(page).fill('SELECT name FROM products WHERE stock = 0 ORDER BY name');await page.getByTestId('dv-check').click();
 await expect(page.getByTestId('dv-verdict')).toHaveClass(/ok/,{timeout:30000});
 await page.screenshot({path:'artifacts/datavault/solo-5-coop1-ok.png'}); // A solas se salta la ronda de roles y se pasa al reto propio.
 await page.getByTestId('dv-next').click();
 // Variante individual: sin pistas.
 await expect(page.getByTestId('dv-solo')).toBeVisible();await expect(page.getByTestId('dv-guided')).toHaveCount(0);
 await editor(page).fill('SELECT name, category FROM products WHERE stock > 10 ORDER BY name');await page.getByTestId('dv-check').click();
 await expect(page.getByTestId('dv-verdict')).toHaveClass(/ok/,{timeout:30000});
 await page.getByTestId('dv-next').click();
 await expect(page.getByTestId('dv-done')).toContainText('INVENTARIO AL DÍA');await page.waitForTimeout(1200);await page.screenshot({path:'artifacts/datavault/solo-6-done.png'});await expect(page.getByTestId('dv-done')).toContainText('Cable de datos y Mouse óptico');
 // Práctica y narrativa separadas; ninguna concede dominio.
 const stored=await page.evaluate(()=>{const get=(k:string)=>Object.entries(localStorage).filter(([key])=>key.includes(k)).map(([,v])=>JSON.parse(v));return{narrative:get('datavault:narrative:')[0],practice:get('datavault:practice:')[0]}});
 expect(stored.narrative['datavault-1']).toBe('done');
 expect(stored.practice.length).toBeGreaterThan(5);
 expect(stored.practice.every((a:{evaluation:string})=>a.evaluation==='not-evaluated')).toBe(true);
 expect(stored.practice.some((a:{kind:string;passed:boolean})=>a.kind==='coop'&&!a.passed)).toBe(true);
 expect(stored.practice.some((a:{kind:string;passed:boolean})=>a.kind==='individual'&&a.passed)).toBe(true);
 await page.getByTestId('dv-finish').click();await page.getByTestId('talk-tia').click();await expect(page.getByTestId('open-vault')).toContainText('REVISAR');
});

test('Data Vault: en pareja, analista y escritora comparten requisitos, consulta y resultado, y cambian de rol',async({browser})=>{
 test.setTimeout(240000);
 const ca=await browser.newContext({viewport:{width:1280,height:720}}),cb=await browser.newContext({viewport:{width:1280,height:720}}),a=await ca.newPage(),b=await cb.newPage();
 try{
  await create(a,'Vault analista');const{room,token}=await invitation(a);
  await b.goto('/?e2e-canvas');await b.getByTestId('join-game-menu').click();await b.getByTestId('player-name').fill('Vault escritora');await b.getByTestId('join-invitation').fill(`${room} ${token}`);await b.getByTestId('join-game').click();
  await expect(b.getByTestId('cinematic-intro')).toBeVisible();const rec=b.getByTestId('recovery-dialog');if(await rec.count())await rec.getByTestId('recovery-dismiss').click({force:true});await b.getByTestId('intro-continue').click({force:true});
  await expect(a.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA',{timeout:15000});
  await openVault(a);await openVault(b);
  await Promise.all([toCoop(a),toCoop(b)]);
  // Nadie queda bloqueado: ambas empiezan con su editor y el trabajo en pareja requiere que las dos acepten.
  await expect(editor(a)).toBeVisible();await expect(editor(b)).toBeVisible();
  await a.getByTestId('dv-team-join').click();await expect(a.getByTestId('dv-team')).toContainText('puedes seguir a solas');await expect(editor(a)).toBeVisible();
  await expect(b.getByTestId('dv-team')).toContainText('quiere resolverlo contigo');await b.getByTestId('dv-team-join').click();
  await expect(a.getByTestId('dv-role')).toContainText('ANALISTA');await expect(b.getByTestId('dv-role')).toContainText('QUIEN ESCRIBE');
  // El analista se equivoca primero y recibe retroalimentación; la escritora no recibe el plan erróneo.
  await a.getByLabel('Columnas').selectOption('name');await a.getByLabel('Filtro').selectOption('stock > 10');await a.getByLabel('Orden').selectOption('name');await a.getByTestId('dv-send-plan').click();
  await expect(a.getByTestId('dv-plan')).toContainText('Vuelve a leer');await expect(b.getByTestId('dv-plan-in')).toContainText('esperando');
  await a.getByLabel('Filtro').selectOption('stock = 0');await a.getByTestId('dv-send-plan').click();
  await expect(b.getByTestId('dv-plan-in')).toContainText('filtro: stock = 0');
  await editor(b).fill('SELECT name FROM products WHERE stock = 0 ORDER BY name');await b.getByTestId('dv-share').click();
  await expect(a.getByTestId('dv-partner-query')).toContainText('WHERE stock = 0');
  await a.getByTestId('dv-review-run').click();await expect(a.getByTestId('dv-notice')).toContainText('2 fila(s)',{timeout:30000});
  await b.getByTestId('dv-check').click();await expect(b.getByTestId('dv-verdict')).toHaveClass(/ok/,{timeout:60000});
  await expect(a.getByTestId('dv-partner-verdict')).toContainText('correcta');
  await a.getByTestId('dv-next').click();
  await expect(a.getByTestId('dv-coop2')).toBeVisible();await expect(b.getByTestId('dv-coop2')).toBeVisible({timeout:10000});
  await expect(a.getByTestId('dv-role')).toContainText('QUIEN ESCRIBE');await expect(b.getByTestId('dv-role')).toContainText('ANALISTA');await expect(b.getByTestId('dv-coop2')).toBeVisible();
  // Si una persona se va, la otra recupera el editor y puede terminar.
  await a.getByRole('button',{name:'Cerrar misión'}).click();await expect(b.getByTestId('dv-role')).toHaveCount(0);await expect(editor(b)).toBeVisible();
 }finally{await ca.close();await cb.close()}
});

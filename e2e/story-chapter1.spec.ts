import {test,expect,type Page}from'@playwright/test';
import {mkdirSync,readFileSync}from'node:fs';

// Juega el capítulo 1 a solas, con teclado, yendo únicamente a donde apunta el objetivo en pantalla.
type R={x:number;y:number;w:number;h:number};
const layer=(file:string,name:string)=>JSON.parse(readFileSync(file,'utf8')).layers.find((l:{name:string})=>l.name===name).objects.map((o:any)=>({name:o.name,x:o.x,y:o.y,w:o.width,h:o.height})) as (R&{name:string})[];
const H='src/game/apartment-map.json',S='src/game/boot-street-map.json';
const crates=[[334,326],[455,320],[559,327],[343,395],[444,391],[566,394]];
const scenes={
 home:{b:[22,878,108,470],block:layer(H,'collision'),zones:layer(H,'interactions')},
 city:{b:[30,862,205,345],block:layer(S,'collision'),zones:layer(S,'interactions')},
 cafe:{b:[85,815,255,462],block:[{x:85,y:328,w:130,h:112},{x:665,y:328,w:150,h:112},...crates.map(c=>({x:c[0]-18,y:c[1]-8,w:36,h:10}))],zones:[{name:'tia',x:530,y:255,w:118,h:45},{name:'exit',x:365,y:422,w:130,h:40},...crates.map((c,i)=>({name:`crate-${i+1}`,x:c[0]-34,y:c[1]-16,w:68,h:40})),{name:'console',x:652,y:255,w:96,h:50}]},
};
type Place=keyof typeof scenes;
const pos=async(p:Page,where:Place)=>(await p.locator(where==='city'?'.game':'.apartment-phaser').getAttribute(where==='city'?'data-player-position':'data-home-local-position'))!.split(',').map(Number);

async function walkTo(p:Page,where:Place,target:string){
 const sc=scenes[where],z=sc.zones.find(q=>q.name===target)!,G=8;
 const blocked=(x:number,y:number)=>x<sc.b[0]||x>sc.b[1]||y<sc.b[2]||y>sc.b[3]||sc.block.some((r:R)=>x+15>r.x&&x-15<r.x+r.w&&y+8>r.y&&y-9<r.y+r.h);
 const inZone=(x:number,y:number)=>x>=z.x+6&&x<=z.x+z.w-6&&y>=z.y+4&&y<=z.y+z.h-4;
 for(let tries=0;tries<60;tries++){
  const near=await p.locator(where==='city'?'.game':'.apartment-phaser').getAttribute(where==='city'?'data-nearby-interaction':'data-home-nearby-target');
  if(near===target)return;
  const [x,y]=await pos(p,where),start=[Math.round(x/G),Math.round(y/G)],prev=new Map<string,string>([[start.join(),'']]),q=[start];let end='';
  while(q.length){const [cx,cy]=q.shift()!;if(inZone(cx*G,cy*G)){end=`${cx},${cy}`;break}for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const k=`${cx+dx},${cy+dy}`;if(!prev.has(k)&&!blocked((cx+dx)*G,(cy+dy)*G)){prev.set(k,`${cx},${cy}`);q.push([cx+dx,cy+dy])}}}
  if(!end)throw new Error(`sin ruta a ${target} en ${where} desde ${x},${y}`);
  const path=[end];while(prev.get(path[0]))path.unshift(prev.get(path[0])!);
  if(path.length<2){// Por redondeo puede faltar menos de un píxel: un paso corto hacia el centro de la zona.
   const ox=z.x+z.w/2-x,oy=z.y+z.h/2-y,k=Math.abs(oy)/z.h>Math.abs(ox)/z.w?(oy>0?'s':'w'):(ox>0?'d':'a');await p.keyboard.down(k);await p.waitForTimeout(60);await p.keyboard.up(k);await p.waitForTimeout(60);continue}
  const [ax,ay]=path[0].split(',').map(Number),[bx,by]=path[1].split(',').map(Number);let run=1;
  while(run+1<path.length){const [c,d]=path[run+1].split(',').map(Number),[e,f]=path[run].split(',').map(Number);if(c-e!==bx-ax||d-f!==by-ay)break;run++}
  const key=bx>ax?'d':bx<ax?'a':by>ay?'s':'w';await p.keyboard.down(key);await p.waitForTimeout(Math.max(45,run*G/.12*.85));await p.keyboard.up(key);await p.waitForTimeout(50);
 }
 await p.screenshot({path:"artifacts/story/atorado.png"});throw new Error(`no llegó a ${target}: ${await pos(p,where)} foco ${await p.evaluate(()=>document.activeElement?.tagName+"."+document.activeElement?.className)}`);
}
async function talk(p:Page){const d=p.getByTestId('story-dialogue');await expect(d).toBeVisible({timeout:8000});for(let i=0;i<30&&await d.count();i++){await p.keyboard.press('e');await p.waitForTimeout(50)}await expect(d).toHaveCount(0)}
async function follow(p:Page,where:Place,text:string,target:string){
 const o=p.getByTestId('story-objective');await expect(o).toContainText(text,{timeout:10000});await expect(o).toHaveAttribute('data-target',target);
 await expect(p.locator(where==='city'?'.game':'.apartment-phaser')).toHaveAttribute(where==='city'?'data-player-position':'data-home-local-position',/\d/,{timeout:15000});await p.waitForTimeout(450);
 await walkTo(p,where,target);await p.waitForTimeout(200);await p.keyboard.press('e',{delay:90});
}

test('capítulo 1 completo a solas siguiendo solo el objetivo',async({page})=>{
 test.setTimeout(240000);mkdirSync('artifacts/story',{recursive:true});await page.setViewportSize({width:1366,height:768});
 const shot=(n:string)=>page.screenshot({path:`artifacts/story/${n}.png`});
 await page.goto('/?e2e-canvas&guide');await page.getByTestId('new-game-menu').click();await page.getByTestId('player-name').fill('Ana');await page.getByTestId('create-game').click();
 await page.getByTestId('recovery-dismiss').click();
 await expect(page.getByTestId('story-dialogue')).toBeVisible();await page.waitForTimeout(1900);await shot('1-despertar');await talk(page);
 // Una sola cosa a la vez: sin invitación encima, sin menú de doce botones.
 await expect(page.getByRole('dialog',{name:'Invitación privada'})).toHaveCount(0);await expect(page.locator('.quickbar button:visible')).toHaveCount(2);
 await expect(page.getByTestId('story-objective')).toContainText('Habla con Bit');await page.waitForTimeout(900);await shot('2-objetivo');
 await follow(page,'home','Habla con Bit','pet');await page.waitForTimeout(1900);await shot('3-bit');await talk(page);
 await follow(page,'home','busca a Nova','door');await page.waitForTimeout(700);await shot('4-calle');
 await follow(page,'city','Habla con Nova','nova');await expect(page.getByTestId('voice-academy')).toHaveCount(0);await page.waitForTimeout(1900);await shot('5-nova');await talk(page);
 await follow(page,'city','Entra al Café Lúmen','cafe-door');
 await follow(page,'cafe','Habla con Tía Pixel','tia');await page.waitForTimeout(1600);await shot('6-tia');await talk(page);
 // El reto ocurre en el café, sin ventana encima: se abren cajas y luego se le pregunta a la pantalla.
 const o=page.getByTestId('story-objective');
 for(let n=0;n<3;n++){await expect(o).toContainText(`${n} de 3`);const crate=(await o.getAttribute('data-target'))!;await walkTo(page,'cafe',crate);await page.waitForTimeout(150);await page.keyboard.press('e',{delay:90});await expect(page.getByTestId('quest-card')).toBeVisible()}
 await shot('7a-cajas');await walkTo(page,'cafe','console');await page.waitForTimeout(150);await page.keyboard.press('e',{delay:90});
 const sql=page.getByTestId('quest-sql'),say=page.getByTestId('quest-say'),ask=async(q:string|null)=>{if(q!==null)await sql.fill(q);await sql.press('Enter')},won=()=>expect(say).toHaveClass(/win/,{timeout:60000});
 // Mira → completa → te toca, solo con el teclado.
 const learn=async(blank:string)=>{const n=page.getByTestId('quest-next');await page.getByTestId('quest-show').press('Enter');await won();await n.press('Enter');const g=page.getByTestId('quest-blank');await g.fill(blank);await g.press('Enter');await won();await n.press('Enter');await expect(sql).toBeFocused()};
 await shot('7b-mira');await page.getByTestId('quest-show').press('Enter');await won();await page.waitForTimeout(700);await shot('7b-mira-resuelto');await page.getByTestId('quest-next').press('Enter');
 await shot('7b-completa');await page.getByTestId('quest-blank').fill('price_cents');await page.getByTestId('quest-blank').press('Enter');await won();await page.getByTestId('quest-next').press('Enter');
 await shot('7b-te-toca');await ask('SELECT name FROM products');await won();await page.waitForTimeout(900);await shot('7b-primera');await page.getByTestId('quest-next').press('Enter');
 await learn('price_cents');await ask('SELECT name, stock FROM products');await won();await page.getByTestId('quest-next').press('Enter');
 await learn('25');await shot('7c-prediccion');await ask('SELECT name FROM products WHERE stock = 0');await won();await page.waitForTimeout(900);await shot('7d-where');await page.getByTestId('quest-next').press('Enter');
 await learn('name');await ask('SELECT name, stock FROM products WHERE stock < 5');await expect(say).toContainText('orden',{timeout:60000});await ask('SELECT name, stock FROM products WHERE stock < 5 ORDER BY stock, name');await won();await page.waitForTimeout(1100);await shot('7e-order');await page.getByTestId('quest-next').press('Enter');
 await ask('SELECT name, category FROM products WHERE stock > 10 ORDER BY name');await won();await expect(page.getByTestId('quest-next')).toHaveText('Encender las luces');await page.getByTestId('quest-next').press('Enter');
 await expect(page.locator('.story-dark')).toHaveClass(/lit/);await page.waitForTimeout(2600);await shot('8-luces');await talk(page);
 await follow(page,'cafe','Vuelve a tu departamento','exit');await follow(page,'city','Vuelve a tu departamento','home-door');
 await follow(page,'home','Revisa tu computadora','computer-ada');await expect(page.getByTestId('story-dialogue')).toBeVisible();await page.keyboard.press('e');await page.waitForTimeout(80);await page.keyboard.press('e');await page.waitForTimeout(80);await page.keyboard.press('e');await expect(page.getByTestId('story-dialogue')).toContainText('Usuario: Ana');await shot('9-giro');await talk(page);
 await expect(page.getByTestId('story-end')).toBeVisible();await shot('10-fin');await page.getByTestId('story-finish').click();
 await expect(page.locator('.quickbar button:visible')).toHaveCount(4);await expect(page.getByTestId('story-objective')).toHaveCount(0);
 // Al recargar no se repite.
 await page.reload();await page.getByTestId('continue-game').click();await expect(page.locator('.rpg-app')).toBeVisible();await expect(page.getByTestId('story-dialogue')).toHaveCount(0);
});

test('la historia se puede saltar y retoma donde quedó al recargar',async({page})=>{
 await page.goto('/?e2e-canvas&guide');await page.getByTestId('new-game-menu').click();await page.getByTestId('create-game').click();await page.getByTestId('recovery-dismiss').click();
 await talk(page);await follow(page,'home','Habla con Bit','pet');await talk(page);await expect(page.getByTestId('story-objective')).toContainText('busca a Nova');
 await page.reload();await page.getByTestId('continue-game').click();await expect(page.getByTestId('story-objective')).toContainText('busca a Nova',{timeout:15000});
 await page.getByTestId('pause-game').click();await page.getByTestId('skip-story').click();await expect(page.getByTestId('story-objective')).toHaveCount(0);await expect(page.getByTestId('open-social')).toBeVisible();
});

test('en pareja cada quien avanza a su ritmo y solo se ven si están en el mismo lugar',async({browser})=>{
 test.setTimeout(90000);const ca=await browser.newContext({viewport:{width:1280,height:720}}),cb=await browser.newContext({viewport:{width:1280,height:720}}),a=await ca.newPage(),b=await cb.newPage();
 try{
  await a.goto('/?e2e-canvas&guide');await a.getByTestId('new-game-menu').click();await a.getByTestId('player-name').fill('Ana');await a.getByTestId('create-game').click();await a.getByTestId('recovery-dismiss').click();await talk(a);
  await a.getByTestId('room-code').click();const link=await a.getByTestId('invite-share-text').inputValue();await a.getByRole('button',{name:'LISTO · VOLVER AL JUEGO'}).click();
  await b.goto(link.replace('/#','/?e2e-canvas&guide#'));await b.getByTestId('player-name').fill('Luz');await b.getByTestId('join-game').click();await b.getByTestId('recovery-dismiss').click();await talk(b);
  const homeA=a.getByTestId('apartment-scene'),homeB=b.getByTestId('apartment-scene');
  await expect(homeA).toHaveAttribute('data-home-peer-visible','true',{timeout:15000});await expect(homeB).toHaveAttribute('data-home-peer-visible','true');
  await follow(a,'home','Habla con Bit','pet');await talk(a);await expect(b.getByTestId('story-dialogue')).toHaveCount(0);await expect(b.getByTestId('story-objective')).toContainText('Habla con Bit');
  await follow(a,'home','busca a Nova','door');await expect(homeB).toHaveAttribute('data-home-peer-visible','false');
  await follow(a,'city','Habla con Nova','nova');await talk(a);await expect(b.getByTestId('voice-academy')).toHaveCount(0);
  await follow(a,'city','Entra al Café Lúmen','cafe-door');await expect(a.getByTestId('apartment-title')).toHaveText('Café Lúmen');
  // Que una persona entre al café no arrastra a la otra.
  await b.waitForTimeout(500);await expect(b.getByTestId('apartment-title')).toHaveText('Un lugar para volver');await expect(homeB).toHaveAttribute('data-home-peer-visible','false');
 }finally{await ca.close();await cb.close()}
});

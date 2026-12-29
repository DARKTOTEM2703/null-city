import {test,expect,type Page}from'@playwright/test';
import {openTool}from'./gameplay-helpers';
async function enter(page:Page,name:string){await page.goto('/?e2e-canvas');await page.getByTestId('new-game-menu').click();await page.getByTestId('player-name').fill(name);await page.getByTestId('create-game').click();await page.getByTestId('recovery-dismiss').click({force:true});await page.getByTestId('intro-continue').click({force:true});const d=page.getByRole('dialog',{name:'Invitación privada'});if(await d.count())await d.getByRole('button',{name:'×'}).click({force:true});await openTool(page,'open-city')}
const level=async(page:Page,d:number,l:number)=>{await page.getByTestId(`ac-d${d}`).click();await page.getByTestId(`ac-l${l}`).click()};

test('Java real corrige al juego, explica errores y corta un ciclo sin fin',async({page})=>{
 test.setTimeout(120000);const errors:string[]=[],files:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Content Security|Refused/.test(m.text()))errors.push(m.text())});page.on('request',r=>{if(r.url().includes('/java/'))files.push(r.url())});
 await enter(page,'Java');await level(page,2,5);const code=page.getByTestId('ac-code'),java=page.getByTestId('ac-java');expect(files).toEqual([]);
 await code.fill('int watts(int n) {\n  int total = 0\n  return total;\n}');await page.getByTestId('ac-run').click();await expect(java).toContainText("javac dice: línea 2: ';' expected",{timeout:60000});
 // Una etiqueta y una clase que el intérprete no conoce.
 await code.fill('int watts(int n) {\n  java.util.concurrent.atomic.AtomicInteger t = new java.util.concurrent.atomic.AtomicInteger();\n  fuera: for (int i = 1; ; i++) { if (i > n) break fuera; t.addAndGet(i); }\n  return t.get();\n}');
 await page.getByTestId('ac-run').click();await expect(page.getByTestId('ac-next')).toBeVisible({timeout:30000});await expect(java).toContainText('Java real lo compiló');
 // Un ciclo sin fin se corta, y después Java vuelve a servir.
 await page.getByTestId('ac-back').click();await level(page,2,5);await code.fill('int watts(int n) { int x = 0; while (n > -1) { x++; } return x; }');await page.getByTestId('ac-javac').click();await expect(java).toContainText('el programa no termina',{timeout:40000});
 await code.fill('int watts(int n) { return n; }');await page.getByTestId('ac-javac').click();await expect(java).toContainText('Compila, pero en',{timeout:40000});
 for(const [w,h] of [[390,844],[1366,768]] as const){await page.setViewportSize({width:w,height:h});await java.scrollIntoViewIfNeeded();await page.waitForTimeout(300);expect(await page.getByTestId('academy').evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);await page.screenshot({path:`artifacts/academy/java-${w}.png`})}
 expect(errors).toEqual([]);
});
test('sin Java real el juego sigue igual',async({page})=>{
 await page.route('**/java/**',r=>r.abort());await enter(page,'Sin Java');await level(page,1,1);const code=page.getByTestId('ac-code');
 await code.fill('System.out.println("otra cosa");');await page.getByTestId('ac-run').click();await expect(page.getByTestId('ac-say')).toBeVisible();
 await page.getByTestId('ac-javac').click();await expect(page.getByTestId('ac-java')).toContainText('no pudo abrirse');
 await code.fill('System.out.println("Ciudad en línea");');await page.getByTestId('ac-run').click();await expect(page.getByTestId('ac-next')).toBeVisible();
});

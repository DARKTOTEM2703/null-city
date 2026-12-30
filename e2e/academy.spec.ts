import { test, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { DISTRICTS } from '../src/academy/levels';
import { joined } from '../src/academy/judge';
import { solve } from './academy-helpers';
import { openTool } from './gameplay-helpers';

const OUT = 'artifacts/academy';
async function enter(page: Page, name: string) {
  mkdirSync(OUT, { recursive: true });
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill(name);
  await page.getByTestId('create-game').click();
  await page.getByTestId('recovery-dismiss').click({ force: true });
  await page.getByTestId('intro-continue').click({ force: true });
  const d = page.getByRole('dialog', { name: 'Invitación privada' });
  if (await d.count()) await d.getByRole('button', { name: '×' }).click({ force: true });
}
// Los 120 niveles, jugados de verdad por la interfaz. En cuatro partes para poder correrlas por separado.
for (const part of [0, 1, 2, 3])
  test(`distritos ${part * 5 + 1} a ${part * 5 + 5}: cada nivel se puede terminar y enciende su luz`, async ({
    page,
  }) => {
    test.setTimeout(300000);
    await page.setViewportSize({ width: 1366, height: 768 });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && /Content Security|Refused/.test(m.text())) errors.push(m.text());
    });
    await enter(page, `Parte ${part}`);
    await openTool(page, 'open-city');
    await expect(page.getByTestId('ac-count')).toHaveText('0 de 120 luces encendidas');
    for (const d of DISTRICTS.slice(part * 5, part * 5 + 5)) {
      await page.getByTestId(`ac-d${d.n}`).click();
      await page.getByTestId('ac-go').click();
      for (const [n, l] of d.levels.entries())
        for (const [i, t] of l.tasks.entries()) {
          await expect(page.getByRole('heading', { name: t.task, exact: true }), l.id).toBeVisible();
          await solve(page, t);
          await expect(page.getByTestId('ac-say'), `${l.id}.${i + 1}`).toHaveText(t.win, { timeout: 30000 });
          if (
            (d.n === 1 && n === 0 && i === 0) ||
            (d.n === 9 && n === 2 && i === 0) ||
            (d.n === 13 && n === 2 && i === 0) ||
            (d.n === 19 && n === 1 && i === 0) ||
            (d.n === 7 && n === 2 && i === 0) ||
            (d.n === 5 && n === 5 && i === 1)
          ) {
            await page.waitForTimeout(1400);
            await page.screenshot({ path: `${OUT}/${l.id}-${i + 1}.png` });
          }
          await page.getByTestId('ac-next').press('Enter');
        }
      await expect(page.getByTestId(`ac-d${d.n}`)).toHaveAccessibleName(/6 de 6 luces/);
    }
    await expect(page.getByTestId('ac-count')).toHaveText('30 de 120 luces encendidas');
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${OUT}/ciudad-${part}.png` });
    expect(errors).toEqual([]);
  });

test('del otro lado del río: los 12 de React se terminan, y no mueven la cuenta de 120', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1366, height: 768 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && /Content Security|Refused/.test(m.text())) errors.push(m.text());
  });
  await enter(page, 'Rita');
  await openTool(page, 'open-city');
  for (const d of DISTRICTS.slice(20)) {
    await page.getByTestId(`ac-d${d.n}`).click();
    await page.getByTestId('ac-go').click();
    for (const l of d.levels)
      for (const [i, t] of l.tasks.entries()) {
        await expect(page.getByRole('heading', { name: t.task, exact: true }), l.id).toBeVisible();
        await solve(page, t);
        await expect(page.getByTestId('ac-say'), `${l.id}.${i + 1}`).toHaveText(t.win, { timeout: 15000 });
        if (['R03', 'R08', 'R12'].includes(l.id) && i < 2) {
          await page.waitForTimeout(1300);
          await page.screenshot({ path: `${OUT}/${l.id}-${i + 1}.png` });
        }
        await page.getByTestId('ac-next').press('Enter');
      }
    await expect(page.getByTestId(`ac-d${d.n}`)).toHaveAccessibleName(/6 de 6 luces/);
  }
  await expect(page.getByTestId('ac-count')).toHaveText('0 de 120 luces encendidas');
  await expect(page.locator('.ac-river')).toContainText('12 de 12 luces');
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/rio.png` });
  expect(errors).toEqual([]);
});

test('el cristal de React se dibuja al escribir, se puede tocar y explica lo que falla', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await enter(page, 'Tomás');
  await openTool(page, 'open-city');
  await page.getByTestId('ac-d22').click();
  await page.getByTestId('ac-l6').click();
  const code = page.getByTestId('ac-code'),
    glass = page.frameLocator('[data-testid=ac-glass]'),
    [a, b] = DISTRICTS[21].levels[5].tasks;
  if (a.k !== 'code' || b.k !== 'code') throw new Error();
  await code.fill(a.ref);
  await expect(glass.getByText('3 de 3')).toBeVisible();
  await glass.getByLabel('Zona').pressSequentially('sur');
  await expect(glass.getByText('2 de 3')).toBeVisible();
  await expect(glass.getByLabel('Zona')).toHaveValue('sur');
  await expect(glass.getByLabel('Zona')).toBeFocused();
  await code.fill('function Tablero() { return <p>hola</b>; }');
  await expect(glass.getByText('Se abrió <p> pero se cierra </b>.')).toBeVisible();
  await code.fill(a.ref);
  await page.getByTestId('ac-run').click();
  await page.getByTestId('ac-next').click();
  await code.fill(b.ref);
  await glass.getByLabel('Tarea').fill('Pintar');
  await glass.getByLabel('Tarea').press('Enter');
  await expect(glass.getByText('Faltan 1 de 1')).toBeVisible();
  await glass.getByLabel('Pintar').click();
  await expect(glass.getByText('Faltan 0 de 1')).toBeVisible();
  await expect(glass.getByLabel('Pintar')).toBeChecked();
  await page.screenshot({ path: `${OUT}/cristal.png` });
  // Una foto escrita por quien juega se ve dibujada: el marco nunca sale a la red.
  const [d, n, photo] = DISTRICTS.slice(20).flatMap((d) =>
    d.levels.flatMap((l, n) =>
      l.tasks
        .slice(0, 1)
        .flatMap((t) =>
          t.k === 'code' && joined(t, t.ref).includes('barco.png') ? [[d.n, n + 1, t.ref] as const] : [],
        ),
    ),
  )[0];
  await page.getByTestId('ac-back').click();
  await page.getByTestId(`ac-d${d}`).click();
  await page.getByTestId(`ac-l${n}`).click();
  await code.fill(photo);
  await expect(glass.locator('img')).toHaveAttribute('src', /^data:image/);
  // Un reloj de verdad, vivo en el cristal.
  await page.getByTestId('ac-back').click();
  await page.getByTestId('ac-d21').click();
  await page.getByTestId('ac-l5').click();
  const r = DISTRICTS[20].levels[4].tasks[0];
  if (r.k !== 'code') throw new Error();
  await code.fill(r.ref);
  await expect(glass.getByText('2 s')).toBeVisible({ timeout: 8000 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  expect(await page.getByTestId('academy').evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  const f = (await page.getByTestId('ac-glass').boundingBox())!;
  expect(f.height).toBeGreaterThan(150);
  expect(f.width).toBeGreaterThan(250);
  await page
    .getByTestId('academy')
    .locator('.ac-level')
    .evaluate((e) => e.scrollTo(0, 0));
  await page.screenshot({ path: `${OUT}/movil-react.png` });
});

test('en cualquier pantalla se lee, se escribe y se ven las luces, sin nada encimado ni fuera', async ({ browser }) => {
  test.setTimeout(120000);
  const c = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } }),
    page = await c.newPage();
  try {
    await enter(page, 'Lola');
    await openTool(page, 'open-city');
    for (const [w, h] of [
      [360, 640],
      [390, 844],
      [844, 390],
      [768, 1024],
      [1280, 720],
      [1920, 1080],
    ] as const) {
      await page.setViewportSize({ width: w, height: h });
      const at = `${w}x${h}`,
        ac = page.getByTestId('academy');
      await expect(page.getByTestId('ac-d20')).toBeVisible();
      expect(await ac.evaluate((e) => e.scrollWidth <= e.clientWidth), at).toBe(true);
      await page.getByTestId('ac-d2').click();
      await page.getByTestId('ac-l1').click();
      const code = page.getByTestId('ac-code'),
        run = page.getByTestId('ac-run');
      // Al tocar el editor queda completo a la vista, por encima de los botones.
      await code.click();
      await expect(code).toBeFocused();
      await page.waitForTimeout(150);
      const e = (await code.boundingBox())!,
        r = (await run.boundingBox())!;
      expect(r.y + r.height, at).toBeLessThanOrEqual(h);
      expect(r.height, at).toBeGreaterThanOrEqual(40);
      expect(e.x, at).toBeGreaterThanOrEqual(0);
      expect(e.x + e.width, at).toBeLessThanOrEqual(w + 1);
      await code.fill('boolean abre(int bateria) ');
      await page.getByRole('button', { name: 'Escribir {' }).click();
      await expect(code).toHaveValue('boolean abre(int bateria) {');
      const t = DISTRICTS[1].levels[0].tasks[0];
      if (t.k !== 'code') throw new Error();
      await code.fill(t.ref);
      await run.click();
      await expect(page.getByTestId('ac-say')).toHaveText(t.win);
      // Las luces se acercan solas después de encender.
      await expect(page.locator('[data-testid=ac-lights] li').first(), at).toBeInViewport({ ratio: 0.9 });
      await expect(page.getByTestId('ac-next'), at).toBeInViewport({ ratio: 1 });
      await page.getByTestId('ac-back').click();
    }
  } finally {
    await c.close();
  }
});

test('los 20 distritos tienen cada uno su escena, y muestra qué falló', async ({ page }) => {
  // Sesenta aperturas en tres tamaños: con la máquina ocupada pasa de los 45 s de base.
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await enter(page, 'Nico');
  await openTool(page, 'open-city');
  const seen = new Set<string>();
  for (const [w, h] of [
    [1366, 768],
    [360, 640],
    [844, 390],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    for (let n = 1; n <= 20; n++) {
      await page.getByTestId(`ac-d${n}`).click();
      await page.getByTestId(n === 13 ? 'ac-l5' : 'ac-l2').click();
      const s = page.getByTestId('ac-scene');
      seen.add((await s.getAttribute('data-scene'))!);
      const size = await s.evaluate((e) => {
        const b = e.getBoundingClientRect(),
          list = e.querySelector('ul')!,
          items = [...list.children].map((l) => l.getBoundingClientRect());
        return {
          wide: items.every((r) => r.left >= b.left - 1 && r.right <= b.right + 1),
          // Nada queda cortado por arriba, donde ya no se podría alcanzar.
          top: items[0].top >= list.getBoundingClientRect().top - 1,
          tall: list.scrollHeight <= list.clientHeight + 1,
        };
      });
      expect(size.wide && size.top, `distrito ${n} en ${w}×${h}: ${JSON.stringify(size)}`).toBe(true);
      if (h > 500) expect(size.tall, `distrito ${n} en ${w}×${h} no cabe`).toBe(true);
      await page.getByTestId('ac-back').click();
    }
  }
  await page.setViewportSize({ width: 1366, height: 768 });
  expect(seen.size).toBe(20);
  await page.getByTestId('ac-d2').click();
  await page.getByTestId('ac-l1').click();
  await page.getByTestId('ac-run').click();
  const lanes = page.locator('[data-testid=ac-lights] li');
  await expect(lanes.nth(0)).toHaveClass('off');
  await expect(lanes.nth(2)).toHaveClass('on');
  await page.waitForTimeout(1500);
  const x = (i: number) =>
    lanes
      .nth(i)
      .locator('.car')
      .evaluate((e) => e.getBoundingClientRect().left);
  expect(await x(2)).toBeGreaterThan((await x(0)) + 80);
});

test('escribir rápido en un equipo lento no revuelve el código', async ({ page }) => {
  await enter(page, 'Rayo');
  await openTool(page, 'open-city');
  await page.getByTestId('ac-d2').click();
  await page.getByTestId('ac-l1').click();
  const code = page.getByTestId('ac-code');
  await code.fill('');
  await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 6 });
  await code.pressSequentially('boolean abre(int bateria) {\nif (bateria < 20) {\nreturn false;\n}\nreturn true;\n}', {
    delay: 0,
  });
  await expect(code).toHaveValue(
    'boolean abre(int bateria) {\n  if (bateria < 20) {\n    return false;\n  }\n  return true;\n}',
  );
  await page.getByTestId('ac-run').click();
  await expect(page.getByTestId('ac-say')).toHaveText('La puerta por fin sabe lo que quiere.');
});

test('equivocarse enseña: error con su línea, pistas, ventanas a medias y «Enséñame cómo»', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await enter(page, 'Ana');
  await openTool(page, 'open-city');
  await page.screenshot({ path: `${OUT}/ciudad-vacia.png` });
  await page.getByTestId('ac-d2').click();
  await page.getByTestId('ac-l2').click();
  const code = page.getByTestId('ac-code'),
    say = page.getByTestId('ac-say');
  await code.fill('String luz(int segundo) {\n  if (segundo < 30) return "verde"\n  return "rojo";\n}');
  await code.press('Control+Enter');
  await expect(say).toContainText('Falta un punto y coma');
  await expect(page.locator('.ac-editor .bad')).toHaveText('2');
  await code.fill('String luz(int segundo) {\n  if (segundo < 30) return "verde";\n  return "rojo";\n}');
  await page.getByTestId('ac-run').click();
  await expect(say).toContainText('Encendiste 2 de 4');
  await expect(page.locator('[data-testid=ac-lights] .on')).toHaveCount(2);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/a-medias.png` });
  await page.getByTestId('ac-hint').click();
  await expect(page.locator('.ac-hints li')).toHaveCount(1);
  await code.fill('String luz(int segundo) {\n  while (true) { }\n}');
  await page.getByTestId('ac-run').click();
  await expect(say).toContainText('nunca termina');
  await page.getByTestId('ac-show').click();
  await expect(page.getByLabel('Una forma de hacerlo')).toContainText('amarillo');
  // Cerrar por accidente no pierde lo escrito; Escape sube un nivel a la vez y no abre la pausa.
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('ac-info')).toBeVisible();
  await page.getByTestId('ac-l2').click();
  await expect(code).toHaveValue(/while \(true\)/);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('academy')).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Juego en pausa' })).toHaveCount(0);
});

test('las luces viajan con la cuenta y se ven bien en el teléfono', async ({ page }) => {
  test.setTimeout(90000);
  await enter(page, 'Beto');
  await openTool(page, 'open-city');
  await page.getByTestId('ac-go').click();
  for (const t of DISTRICTS[0].levels[0].tasks) {
    await solve(page, t);
    await expect(page.getByTestId('ac-say')).toHaveText(t.win);
    await page.getByTestId('ac-next').click();
  }
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const s = JSON.parse(localStorage.getItem('nullcity-auth-v1')!),
            m = JSON.parse(localStorage.getItem(`nullcity:save:${s.playerId}`) ?? '{}');
          return m.json ? JSON.parse(m.json).quests.d01?.opened : null;
        }),
      { timeout: 15000 },
    )
    .toEqual([1]);
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('nullcity-auth-v1')!);
    localStorage.removeItem(`nullcity:academy:${s.playerId}`);
    localStorage.removeItem(`nullcity:save:${s.playerId}`);
  });
  await page.reload();
  await expect(page.locator('.connection')).toHaveText('CONECTADO', { timeout: 15000 });
  await openTool(page, 'open-city');
  await expect(page.getByTestId('ac-count')).toHaveText('1 de 120 luces encendidas');
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [n, go] of [
    ['movil-ciudad', null],
    ['movil-nivel', 'ac-go'],
  ] as const) {
    if (go) await page.getByTestId(go).click();
    await page.waitForTimeout(300);
    expect(await page.getByTestId('academy').evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    await page.screenshot({ path: `${OUT}/${n}.png` });
  }
});

test('seguir el código: se contesta caso por caso, dice cuál falla y enseña tras tres intentos', async ({ page }) => {
  test.setTimeout(90000);
  await enter(page, 'Traza');
  await openTool(page, 'open-city');
  await page.getByTestId('ac-d8').click();
  await page.getByTestId('ac-l4').click();
  const [write, trace] = DISTRICTS[7].levels[3].tasks;
  if (trace.k !== 'trace') throw new Error();
  await solve(page, write);
  await page.getByTestId('ac-next').click();
  const run = page.getByTestId('ac-run'),
    say = page.getByTestId('ac-say');
  await expect(run).toBeDisabled();
  await page.getByTestId('ac-trace-0').fill('8 9');
  await page.getByTestId('ac-trace-1').fill('8 3 4');
  await page.getByTestId('ac-trace-1').press('Enter');
  await expect(say).toContainText('«ruta(red, 4)» no sale eso');
  await expect(page.locator('[data-testid=ac-lights] li.on')).toHaveCount(1);
  for (const [w, h] of [
    [360, 640],
    [844, 390],
    [1366, 768],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(200);
    expect(await page.getByTestId('academy').evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    const input = page.getByTestId('ac-trace-2');
    await input.scrollIntoViewIfNeeded();
    expect((await input.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: `${OUT}/traza-${w}.png` });
  }
  for (const bad of ['1', '2']) {
    await page.getByTestId('ac-trace-2').fill(bad);
    await run.click();
  }
  await page.getByTestId('ac-show').click();
  await expect(page.getByLabel('Una forma de hacerlo')).toContainText('ruta(red, 4)  →  8 3 5 4');
  await solve(page, trace);
  await expect(say).toHaveText(trace.win);
});

test('la página del invernadero se dibuja junto a sus macetas, y diez filas caben en la bóveda', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await enter(page, 'Flora');
  await openTool(page, 'open-city');
  const [web] = DISTRICTS[12].levels[4].tasks;
  await page.getByTestId('ac-d13').click();
  await page.getByTestId('ac-l5').click();
  const lights = page.locator('[data-testid=ac-lights] li');
  await expect(page.locator('[data-scene=garden] iframe[title="Tu página"]')).toBeVisible();
  await page.getByTestId('ac-run').click();
  await expect(page.locator('[data-testid=ac-lights] li.off').first()).toBeVisible();
  await solve(page, web);
  await expect(page.locator('[data-testid=ac-lights] li.on')).toHaveCount(web.k === 'web' ? web.checks.length : 0);
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `${OUT}/invernadero.png` });
  await page.getByTestId('ac-back').click();
  await page.getByTestId('ac-d9').click();
  await page.getByTestId('ac-l1').click();
  await lights.first().evaluate((e) => {
    for (let i = 1; i < 10; i++) e.parentElement!.append(e.cloneNode(true));
    e.closest<HTMLElement>('.sc')!.style.setProperty('--count', '10');
  });
  await expect(lights).toHaveCount(10);
  expect(await lights.last().evaluate((e) => e.parentElement!.scrollHeight <= e.parentElement!.clientHeight + 1)).toBe(
    true,
  );
});

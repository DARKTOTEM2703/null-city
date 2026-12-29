import { test, expect, type Page } from '@playwright/test';
import { walkTo } from './walk-helpers';

const cont = async (p: Page) => {
  await p.reload();
  await expect(p.locator('.connection')).toHaveText('CONECTADO', { timeout: 15000 });
};
async function start(p: Page, query: string) {
  await p.goto(query);
  await p.getByTestId('new-game-menu').click();
  await p.getByTestId('player-name').fill('Ana');
  await p.getByTestId('create-game').click();
  await p.getByTestId('recovery-dismiss').click();
  await expect(p.locator('.connection')).toHaveText('CONECTADO', { timeout: 15000 });
}

test('en la historia, recargar en el café continúa en el café y con su misión', async ({ page }) => {
  test.setTimeout(60000);
  await start(page, '/?e2e-canvas&guide');
  await expect(page.getByTestId('story-dialogue')).toBeVisible();
  // Se deja en el reto del café y se entra una vez por la puerta guardada.
  await page.evaluate(() => {
    const id = JSON.parse(localStorage.getItem('nullcity-auth-v1')!).playerId,
      k = Object.keys(localStorage).find((x) => x.startsWith('nullcity:story:place:'))!;
    if (!k.endsWith(id)) throw new Error(k);
    localStorage.setItem(k, 'cafe');
    localStorage.setItem(k.replace('place:', 'chapter1:'), 'vault');
  });
  for (let n = 0; n < 2; n++) {
    await cont(page);
    await expect(page.getByTestId('apartment-title')).toHaveText('Café Lúmen');
    await expect(page.getByTestId('story-objective')).not.toContainText('Entra al Café');
  }
});

test('recargar respeta cada lugar visitado, y una partida nueva empieza en casa', async ({ page }) => {
  test.setTimeout(90000);
  await start(page, '/?e2e-canvas');
  await page.getByTestId('intro-continue').click({ force: true });
  await page
    .getByRole('dialog', { name: 'Invitación privada' })
    .getByRole('button', { name: '×' })
    .click({ force: true });
  await expect(page.getByTestId('apartment-title')).toHaveText('Un lugar para volver');
  for (const id of ['place-cafe', 'place-roof', 'place-balcony']) {
    await page.getByTestId(id).evaluate((e) => (e as HTMLButtonElement).click());
    const title = page.getByTestId('apartment-title');
    await expect(title).not.toHaveText('Un lugar para volver');
    const was = await title.innerText();
    await cont(page);
    await expect(title).toHaveText(was);
  }
  await page.getByTestId('leave-apartment').click();
  await expect(page.locator('.game')).toHaveAttribute('data-player-position', /,/);
  await cont(page);
  await expect(page.getByTestId('apartment-scene')).toHaveCount(0);
  await expect(page.locator('.game')).toHaveAttribute('data-player-position', /,/, { timeout: 15000 });
  const at = await page.locator('.game').getAttribute('data-player-position');
  await page.keyboard.down('d');
  await page.waitForTimeout(400);
  await page.keyboard.up('d');
  expect(await page.locator('.game').getAttribute('data-player-position')).not.toBe(at);
});

test('la bitácora larga no deja un bloque negro sobre el juego en WebGL', async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1366, height: 650 });
  await start(page, '/?guide');
  await expect(page.getByTestId('story-dialogue')).toBeVisible();
  await page.evaluate(() => {
    const id = JSON.parse(localStorage.getItem('nullcity-auth-v1')!).playerId;
    localStorage.setItem(`nullcity:story:place:${id}`, 'cafe');
    localStorage.setItem(`nullcity:story:chapter1:${id}`, 'vault');
    localStorage.setItem(`nullcity:datavault:quest:${id}`, JSON.stringify({ opened: [1, 2, 3], ask: 4 }));
  });
  await cont(page);
  await expect(page.getByTestId('story-objective')).toHaveAttribute('data-target', 'console', { timeout: 15000 });
  await expect(page.getByTestId('apartment-scene')).toHaveAttribute('data-home-local-position', /,/, {
    timeout: 15000,
  });
  await page.waitForTimeout(500);
  await walkTo(page, 'cafe', 'console');
  await page.keyboard.press('e', { delay: 90 });
  const notes = page.getByTestId('quest-notes');
  await expect(notes).toBeVisible();
  expect(await notes.evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true);
  await page.waitForTimeout(600);
  const shot = (await page.screenshot()).toString('base64');
  const black = await page.evaluate(async (png) => {
    const i = new Image();
    i.src = 'data:image/png;base64,' + png;
    await i.decode();
    const c = document.createElement('canvas');
    c.width = i.width;
    c.height = i.height;
    const x = c.getContext('2d')!;
    x.drawImage(i, 0, 0);
    const d = x.getImageData(20, 70, 80, 200).data;
    let n = 0;
    for (let k = 0; k < d.length; k += 4) if (d[k] + d[k + 1] + d[k + 2] < 20) n++;
    return n / (d.length / 4);
  }, shot);
  expect(black).toBeLessThan(0.5);
});

test('Pausa permite guardar y salir, y un corte de red no borra la partida', async ({ page }) => {
  test.setTimeout(60000);
  await start(page, '/?e2e-canvas');
  await page.getByTestId('intro-continue').click({ force: true });
  await page
    .getByRole('dialog', { name: 'Invitación privada' })
    .getByRole('button', { name: '×' })
    .click({ force: true });
  await page.getByTestId('place-cafe').evaluate((e) => (e as HTMLButtonElement).click());
  await expect(page.getByTestId('apartment-title')).toHaveText('Café Lúmen');
  const who = () => page.evaluate(() => JSON.parse(localStorage.getItem('nullcity-auth-v1') ?? '{}').playerId);
  const id = await who();
  await page.getByTestId('pause-game').click();
  await expect(page.getByTestId('save-note')).toContainText('se guarda sola');
  await page.screenshot({ path: 'artifacts/security/pausa.png' });
  await page.getByTestId('save-exit').click();
  await expect(page.getByTestId('title-screen')).toBeVisible();
  let created = 0;
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith('/api/users')) created++;
  });
  // Sin red y con el servidor fallando: avisa y conserva la sesión.
  await page.route('**/api/session', (r) => r.abort());
  await page.getByTestId('continue-game').click();
  await expect(page.getByTestId('title-error')).toContainText('sigue guardada');
  expect(await who()).toBe(id);
  await page.unroute('**/api/session');
  await page.route('**/api/session', (r) =>
    r.fulfill({ status: 503, headers: { 'Access-Control-Allow-Origin': '*' } }),
  );
  await page.getByTestId('continue-game').click();
  await expect(page.getByTestId('title-error')).toContainText('503');
  expect(await who()).toBe(id);
  await page.unroute('**/api/session');
  await page.getByTestId('continue-game').click();
  await expect(page.getByTestId('apartment-title')).toHaveText('Café Lúmen', { timeout: 15000 });
  expect(await who()).toBe(id);
  expect(created).toBe(0);
});

test('si la conexión parpadea, los botones de lugar siguen funcionando', async ({ page }) => {
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill('Paz');
  await page.getByTestId('create-game').click();
  await page.getByTestId('recovery-dismiss').click({ force: true });
  await page.getByTestId('intro-continue').click({ force: true });
  await expect(page.locator('.connection')).toHaveText('CONECTADO', { timeout: 15000 });
  await page.evaluate(() => {
    (window as unknown as { __nullCitySocket: WebSocket }).__nullCitySocket.close();
    (document.querySelector('[data-testid=place-cafe]') as HTMLButtonElement).click();
  });
  await expect(page.getByTestId('apartment-title')).toHaveText('Café Lúmen');
  await expect(page.locator('.connection')).toHaveText('CONECTADO', { timeout: 15000 });
  await expect(page.getByTestId('apartment-title')).toHaveText('Café Lúmen');
});

import { test, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { openTool } from './gameplay-helpers';

async function create(page: Page, name: string, query = '?e2e-canvas') {
  await page.goto(`/${query}`);
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill(name);
  await page.getByTestId('create-game').click();
  await page.getByTestId('recovery-dismiss').click({ force: true });
  await page.getByTestId('intro-continue').click({ force: true });
  await expect(page.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
  const d = page.getByRole('dialog', { name: 'Invitación privada' });
  if (await d.count()) await d.getByRole('button', { name: '×' }).click({ force: true });
}
const shot = (p: Page, n: string) => p.screenshot({ path: `artifacts/story/${n}.png` });

test('inventario y mapa: a solas dicen qué hay, qué falta y dónde estoy', async ({ page }) => {
  mkdirSync('artifacts/story', { recursive: true });
  await page.setViewportSize({ width: 1366, height: 768 });
  await create(page, 'Ana', '?free-roam');
  await page.keyboard.press('i');
  const inv = page.getByTestId('inventory');
  await expect(page.getByTestId('inventory-coins')).toHaveText('0 monedas');
  await expect(page.getByTestId('item-lamp-cyan')).toContainText('Cuesta 4. Te faltan 4.');
  await expect(inv).toContainText('Todavía ninguno');
  await expect(inv).not.toContainText('{');
  await shot(page, 'inventario-vacio');
  await page.keyboard.press('Escape');
  await expect(inv).toHaveCount(0);
  await page.evaluate(() => {
    const id = JSON.parse(localStorage.getItem('nullcity-auth-v1')!).playerId;
    localStorage.setItem(
      `nullcity:datavault:narrative:${id}`,
      JSON.stringify({ 'datavault-1': 'done', 'sesion-1': 'done' }),
    );
  });
  await openTool(page, 'open-inventory');
  await expect(inv).toContainText('2 de 8');
  await expect(inv).toContainText('Lista de Tía Pixel');
  await shot(page, 'inventario-recuerdos');
  await inv.getByRole('button', { name: 'Cerrar' }).click();
  // El punto coincide con la posición real del personaje en ese lugar.
  await page.keyboard.press('m');
  await expect(page.getByTestId('map-here')).toHaveText('Estás en: Tu casa.');
  await expect(page.getByTestId('apartment-scene')).toHaveAttribute('data-home-local-position', /,/, {
    timeout: 20000,
  });
  await expect(page.getByTestId('map-player-marker')).toBeVisible();
  const [x] = (await page.getByTestId('apartment-scene').getAttribute('data-home-local-position'))!
      .split(',')
      .map(Number),
    me = page.getByTestId('map-player-marker');
  expect(parseFloat(await me.evaluate((e) => (e as HTMLElement).style.left))).toBeCloseTo(x / 9, 0);
  await shot(page, 'mapa-casa');
  await page.getByTestId('map-city').click();
  await expect(me).toHaveCount(0);
  await expect(page.getByTestId('map')).toContainText('Relé');
  await shot(page, 'mapa-calle');
  await page.setViewportSize({ width: 390, height: 844 });
  await shot(page, 'mapa-movil');
});

test('las 20 monedas de reparar la calle alcanzan para todo y la pareja lo ve', async ({ browser }) => {
  test.setTimeout(90000);
  const ca = await browser.newContext({ viewport: { width: 1280, height: 720 } }),
    cb = await browser.newContext({ viewport: { width: 1280, height: 720 } }),
    a = await ca.newPage(),
    b = await cb.newPage();
  try {
    await create(a, 'Raven');
    await a.getByTestId('room-code').click();
    const room = await a.getByTestId('city-room-code').innerText(),
      token = await a.getByTestId('invite-token').innerText();
    await a
      .getByRole('dialog', { name: 'Invitación privada' })
      .getByRole('button', { name: '×' })
      .click({ force: true });
    await b.goto('/?e2e-canvas');
    await b.getByTestId('join-game-menu').click();
    await b.getByTestId('player-name').fill('Vesper');
    await b.getByTestId('join-invitation').fill(`${room} ${token}`);
    await b.getByTestId('join-game').click();
    await b.getByTestId('recovery-dismiss').click({ force: true });
    await b.getByTestId('intro-continue').click({ force: true });
    // Las dos conexiones deben estar listas: una puede enterarse antes que la otra.
    for (const p of [a, b])
      await expect(p.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
    for (const p of [a, b])
      await p.evaluate(() =>
        (window as unknown as { __nullCitySocket: WebSocket }).__nullCitySocket.send(
          JSON.stringify({ type: 'action', action: 'activate-relay' }),
        ),
      );
    await expect(async () => {
      await a.keyboard.press('i');
      await expect(a.getByTestId('inventory-coins')).toHaveText('20 monedas', { timeout: 1500 });
    }).toPass({ timeout: 15000 });
    await a.getByRole('button', { name: 'Comprar por 10' }).click();
    await a.getByRole('button', { name: 'Comprar por 4' }).click();
    await a.getByRole('button', { name: 'Comprar por 6' }).click();
    await expect(a.getByTestId('inventory-coins')).toHaveText('0 monedas');
    await a.getByTestId('item-bot-rose').getByRole('button', { name: 'Poner' }).click();
    await expect(a.getByTestId('item-bot-rose').getByRole('button', { name: 'Quitar' })).toBeVisible();
    await a.getByTestId('item-lamp-cyan').getByRole('button', { name: 'Poner' }).click();
    await expect(a.getByTestId('item-lamp-cyan').getByRole('button', { name: 'Quitar' })).toBeVisible();
    await shot(a, 'inventario-comprado');
    await b.keyboard.press('i');
    await expect(b.getByTestId('item-bot-rose').getByRole('button', { name: 'Quitar' })).toBeVisible();
    await expect(b.getByTestId('inventory-coins')).toHaveText('20 monedas');
  } finally {
    await ca.close();
    await cb.close();
  }
});

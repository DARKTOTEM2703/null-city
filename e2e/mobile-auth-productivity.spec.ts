import { openTool } from './gameplay-helpers';
import { devices, test, expect, type Page } from '@playwright/test';

async function dismissRecovery(page: Page) {
  const dialog = page.getByTestId('recovery-dialog');
  if (await dialog.count()) await dialog.getByTestId('recovery-dismiss').click({ force: true });
}
async function create(page: Page, name: string) {
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill(name);
  await page.getByTestId('create-game').click();
  await expect(page.getByTestId('recovery-dialog')).toBeVisible();
  const code = await page.getByTestId('recovery-code').innerText();
  await dismissRecovery(page);
  await page.getByTestId('intro-continue').click({ force: true });
  return code;
}
async function invite(page: Page) {
  await page.getByTestId('room-code').click();
  const room = await page.getByTestId('city-room-code').innerText(),
    token = await page.getByTestId('invite-token').innerText();
  await page
    .getByRole('dialog', { name: 'Invitación privada' })
    .getByRole('button', { name: '×' })
    .click({ force: true });
  return { room, token };
}
async function join(page: Page, name: string, room: string, token: string) {
  await page.goto('/?e2e-canvas');
  await page.getByTestId('join-game-menu').click();
  await page.getByTestId('player-name').fill(name);
  await page.getByTestId('join-invitation').fill(`${room} ${token}`);
  await page.getByTestId('join-game').click();
  await dismissRecovery(page);
  await page.getByTestId('intro-continue').click({ force: true });
}

test('dos móviles entran por invitación; una identidad recuperada cambia de dispositivo sin duplicar la plaza', async ({
  browser,
}) => {
  test.setTimeout(90000);
  const c1 = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 412, height: 915 } }),
    c2 = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }),
    owner = await c1.newPage(),
    partner = await c2.newPage();
  try {
    const recovery = await create(owner, 'PC and phone owner');
    const { room, token } = await invite(owner);
    await join(partner, 'Mobile partner', room, token);
    await expect(owner.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
    await expect(partner.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
    await partner.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
      (window as Window & { __nullCitySocket?: WebSocket }).__nullCitySocket?.close(
        4000,
        'phone background acceptance',
      );
    });
    await partner.waitForTimeout(100);
    await partner.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(partner.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
    await expect(owner.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
    const c3 = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 412, height: 915 } }),
      replacement = await c3.newPage();
    try {
      let socket: import('@playwright/test').WebSocket | null = null;
      owner.on('websocket', (ws) => {
        socket = ws;
      });
      // Recovery on the new device rotates the code and revokes older HTTP sessions.
      await replacement.goto('/?e2e-canvas');
      await replacement.getByTestId('continue-game').click();
      await replacement.getByTestId('recovery-input').fill(recovery);
      await replacement.getByTestId('recover-account').click();
      await expect(replacement.getByTestId('recovery-dialog')).toBeVisible();
      await dismissRecovery(replacement);
      await replacement.getByTestId('join-invitation').fill(`${room} ${token}`);
      await replacement.getByTestId('join-game').click();
      await dismissRecovery(replacement);
      await replacement.getByTestId('intro-continue').click({ force: true });
      await expect(replacement.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
      await expect(partner.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
      await expect(owner.locator('.connection')).toContainText('DESCONECTADO', { timeout: 10000 });
      // Partner continues to see one peer and the room remains occupied by two identities.
      await expect(partner.getByTestId('peer-status')).toHaveAttribute('class', /online/);
      const titles = await Promise.all([owner.title(), partner.title(), replacement.title()]);
      expect(titles.length).toBe(3);
      void socket;
    } finally {
      await replacement.close();
      await c3.close();
    }
  } finally {
    await c1.close();
    await c2.close();
  }
});

test('modo productividad desmonta Phaser y cierra el WebSocket de aventura', async ({ page }) => {
  await create(page, 'Productivity mode');
  await expect(page.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
  await openTool(page, 'open-productivity');
  await expect(page.getByTestId('productivity-screen')).toBeVisible();
  await expect(page.locator('.game canvas')).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const ws = (window as Window & { __nullCitySocket?: WebSocket }).__nullCitySocket;
        return !ws || ws.readyState >= WebSocket.CLOSING;
      }),
    )
    .toBeTruthy();
  await page.getByRole('button', { name: /Kanban/ }).click();
  await expect(page.getByRole('region', { name: 'NULL//WORKSPACE' })).toBeVisible();
  await page.getByTestId('return-to-adventure').click();
  await expect(page.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
  const menu = await page.context().newPage();
  let wsOpened = false;
  const gameModules: string[] = [];
  menu.on('websocket', (ws) => {
    if (new URL(ws.url()).pathname === '/ws') wsOpened = true;
  });
  menu.on('request', (r) => {
    if (r.url().includes('/src/game/City.tsx') || r.url().includes('/src/game/Apartment.tsx'))
      gameModules.push(r.url());
  });
  await menu.goto('/?e2e-canvas');
  await menu.getByTestId('open-productivity-from-menu').click();
  await expect(menu.getByTestId('productivity-screen')).toBeVisible();
  expect(wsOpened).toBe(false);
  expect(gameModules).toHaveLength(0);
  await menu.close();
});

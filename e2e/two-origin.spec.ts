import { test, expect, type Page } from '@playwright/test';

async function create(page: Page, name: string) {
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill(name);
  await page.getByTestId('create-game').click();
  await expect(page.getByTestId('recovery-dialog')).toBeVisible();
  await page.getByTestId('recovery-dismiss').click();
  await page.getByTestId('intro-continue').click();
}
async function join(page: Page, name: string, room: string, invite: string) {
  await page.goto('/?e2e-canvas');
  await page.getByTestId('join-game-menu').click();
  await page.getByTestId('player-name').fill(name);
  await page.getByTestId('join-invitation').fill(`${room} ${invite}`);
  await page.getByTestId('join-game').click();
  await expect(page.getByTestId('recovery-dialog')).toBeVisible({ timeout: 10000 });
  await page.getByTestId('recovery-dismiss').click({ force: true });
  await expect(page.getByTestId('cinematic-intro')).toBeVisible();
  await page.getByTestId('intro-continue').click();
}

test('build estático Vite y backend Go en orígenes separados conservan WebSocket, REST y sesión', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(45000);
  const frontOrigin = new URL(String(baseURL)).origin,
    backendOrigin = process.env.TWO_ORIGIN_BACKEND || 'http://127.0.0.1:8080';
  expect(frontOrigin).not.toBe(backendOrigin);
  const ownerContext = await browser.newContext({ viewport: { width: 1280, height: 720 } }),
    guestContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const owner = await ownerContext.newPage(),
    guest = await guestContext.newPage();
  let socketTarget = '';
  owner.on('websocket', (socket) => {
    if (new URL(socket.url()).pathname === '/ws') socketTarget = new URL(socket.url()).origin;
  });
  try {
    await create(owner, 'Vercel owner');
    await expect(owner.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
    await owner.getByTestId('room-code').click();
    const room = await owner.getByTestId('city-room-code').innerText(),
      invite = await owner.getByTestId('invite-token').innerText();
    await owner
      .getByRole('dialog', { name: 'Invitación privada' })
      .getByRole('button', { name: '×' })
      .click({ force: true });
    await join(guest, 'Vercel mobile guest', room, invite);
    await expect(owner.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
    await expect(guest.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
    console.info('two-origin: authenticated sessions and cross-origin WebSocket connected');
    expect(socketTarget).toBe(backendOrigin.replace(/^http/, 'ws'));
    await owner.getByTestId('open-social').click();
    await owner.getByRole('button', { name: 'Ir al apartamento' }).click();
    await expect(owner.getByTestId('apartment-scene')).toBeVisible();
    await expect(guest.getByTestId('apartment-scene')).toBeVisible({ timeout: 5000 });
    await owner.getByTestId('place-cafe').evaluate((element) => (element as HTMLButtonElement).click());
    await expect(owner.getByTestId('apartment-title')).toHaveText('Café Lúmen');
    await expect(guest.getByTestId('apartment-title')).toHaveText('Café Lúmen', { timeout: 5000 });
    console.info('two-origin: shared world action propagated through WebSocket');
    const health = await owner.evaluate(async (origin) => (await fetch(`${origin}/health/db`)).status, backendOrigin);
    expect(health).toBe(200);
    await owner.evaluate(() => {
      (window as Window & { __nullCitySocket?: WebSocket }).__nullCitySocket?.close(
        4000,
        'two-origin reconnection test',
      );
    });
    await expect(owner.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
    await expect(owner.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
  } finally {
    await ownerContext.close();
    await guestContext.close();
  }
});

test('dos navegadores de escritorio en el origen estático conservan la partida cooperativa', async ({ browser }) => {
  const ownerContext = await browser.newContext({ viewport: { width: 1280, height: 720 } }),
    guestContext = await browser.newContext({ viewport: { width: 1440, height: 900 } }),
    owner = await ownerContext.newPage(),
    guest = await guestContext.newPage();
  try {
    await create(owner, `Static desktop A ${Date.now()}`);
    await expect(owner.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
    await owner.getByTestId('room-code').click();
    const room = await owner.getByTestId('city-room-code').innerText(),
      invite = await owner.getByTestId('invite-token').innerText();
    await owner
      .getByRole('dialog', { name: 'Invitación privada' })
      .getByRole('button', { name: '×' })
      .click({ force: true });
    await join(guest, `Static desktop B ${Date.now()}`, room, invite);
    await expect(owner.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
    await expect(guest.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
    await owner.getByTestId('open-social').click();
    await owner.getByRole('button', { name: 'Ir al apartamento' }).click();
    await expect(owner.getByTestId('apartment-scene')).toBeVisible();
    await expect(guest.getByTestId('apartment-scene')).toBeVisible({ timeout: 5000 });
    await owner.getByTestId('place-cafe').evaluate((element) => (element as HTMLButtonElement).click());
    await expect(owner.getByTestId('apartment-title')).toHaveText('Café Lúmen');
    await expect(guest.getByTestId('apartment-title')).toHaveText('Café Lúmen', { timeout: 5000 });
  } finally {
    await ownerContext.close();
    await guestContext.close();
  }
});

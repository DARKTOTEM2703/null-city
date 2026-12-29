import { openTool } from './gameplay-helpers';
import { devices, test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';

async function create(page: import('@playwright/test').Page, name: string) {
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill(name);
  await page.getByTestId('create-game').click();
  await expect(page.getByTestId('cinematic-intro')).toBeVisible();
  const recovery = page.getByTestId('recovery-dialog');
  if (await recovery.count()) {
    await recovery.getByTestId('recovery-dismiss').click({ force: true });
    await expect(recovery).toHaveCount(0);
  }
  await page.getByTestId('intro-continue').click({ force: true });
  await expect(page.getByTestId('apartment-scene')).toBeVisible();
}

test('PWA, Pixel emulado y pareja PC/móvil: retrato para estudiar y paisaje para explorar', async ({ browser }) => {
  test.setTimeout(90000);
  const mobile = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 412, height: 915 } }),
    desktop = await browser.newContext({ viewport: { width: 1280, height: 720 } }),
    phone = await mobile.newPage(),
    pc = await desktop.newPage();
  try {
    mkdirSync('artifacts/multiplayer', { recursive: true });
    await create(phone, 'Mobile Player');
    await expect(phone.locator('.apartment-stage .touch-controls')).toBeVisible();
    await expect(phone.locator('.orientation-tip')).toBeVisible();
    const manifest = await phone.request.get('/manifest.webmanifest');
    expect(manifest.ok()).toBeTruthy();
    expect((await manifest.json()).display).toBe('standalone');
    expect((await phone.request.get('/sw.js')).ok()).toBeTruthy();
    const roomDialog = phone.getByTestId('room-code');
    await roomDialog.click();
    const room = await phone.getByTestId('city-room-code').innerText(),
      invite = await phone.getByTestId('invite-token').innerText();
    await phone.getByRole('dialog', { name: 'Invitación privada' }).getByRole('button', { name: '×' }).click();
    await pc.goto('/?e2e-canvas');
    await pc.getByTestId('join-game-menu').click();
    await pc.getByTestId('player-name').fill('Desktop Partner');
    await pc.getByTestId('join-invitation').fill(`${room} ${invite}`);
    await pc.getByTestId('join-game').click();
    await expect(pc.getByTestId('cinematic-intro')).toBeVisible();
    const recovery = pc.getByTestId('recovery-dialog');
    if (await recovery.count()) {
      await recovery.getByTestId('recovery-dismiss').click({ force: true });
      await expect(recovery).toHaveCount(0);
    }
    await pc.getByTestId('intro-continue').click({ force: true });
    await expect(pc.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
    await expect(phone.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
    await expect(phone.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
    await expect(pc.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
    await phone.setViewportSize({ width: 915, height: 412 });
    await expect(phone.locator('.orientation-tip')).toBeHidden();
    await phone.getByTestId('leave-apartment').click();
    await expect(phone.locator('.game')).toBeVisible();
    const stick = phone.getByRole('group', { name: 'Joystick de movimiento' });
    const before = await phone.locator('.game').getAttribute('data-player-position'),
      box = await stick.boundingBox();
    if (!box) throw new Error('joystick missing');
    await phone.evaluate(
      ({ x, y }) => {
        const el = document.querySelector('.game-stage .touch-stick')!;
        el.dispatchEvent(
          new PointerEvent('pointerdown', {
            bubbles: true,
            pointerId: 33,
            pointerType: 'touch',
            clientX: x,
            clientY: y,
          }),
        );
        el.dispatchEvent(
          new PointerEvent('pointermove', {
            bubbles: true,
            pointerId: 33,
            pointerType: 'touch',
            clientX: x + 30,
            clientY: y,
          }),
        );
      },
      { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    );
    await phone.waitForTimeout(320);
    await phone.evaluate(() =>
      document
        .querySelector('.game-stage .touch-stick')!
        .dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 33, pointerType: 'touch' })),
    );
    await expect.poll(() => phone.locator('.game').getAttribute('data-player-position')).not.toBe(before);
    await expect(pc.locator('.game').getAttribute('data-peer-position')).not.toBeNull();
    await phone.screenshot({ path: 'artifacts/multiplayer/mobile-landscape-exploration.png', fullPage: false });
    await phone.evaluate(() => {
      (window as any).__nullCitySocket.close(4000, 'mobile resume acceptance');
    });
    await expect(phone.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
    await expect(phone.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
    await phone.setViewportSize({ width: 412, height: 915 });
    await openTool(phone, 'open-terminal');
    const editor = phone.getByLabel('Editor de práctica manual');
    await expect(editor).toBeVisible();
    await editor.fill('int energy = 3');
    await editor.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(el.value.length, el.value.length));
    await editor.locator('xpath=..').getByRole('button', { name: 'Insertar ;' }).click();
    await expect(editor).toHaveValue('int energy = 3;');
    await expect(phone.locator('.orientation-tip')).toBeHidden();
    await phone.screenshot({ path: 'artifacts/multiplayer/mobile-portrait-editor.png', fullPage: false });
    await pc.screenshot({ path: 'artifacts/multiplayer/mobile-pc-shared-party.png', fullPage: false });
  } finally {
    await mobile.close();
    await desktop.close();
  }
});

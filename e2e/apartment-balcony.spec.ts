import { openTool } from './gameplay-helpers';
import { test, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

async function dismiss(page: Page) {
  const recovery = page.getByTestId('recovery-dialog');
  await expect(recovery).toBeVisible();
  await recovery.getByTestId('recovery-dismiss').click({ force: true });
}
async function create(page: Page, name: string) {
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill(name);
  await page.getByTestId('create-game').click();
  await dismiss(page);
  await page.getByTestId('intro-continue').click({ force: true });
  await expect(page.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
}
async function invitation(page: Page) {
  await page.getByTestId('room-code').click();
  const room = await page.getByTestId('city-room-code').innerText(),
    token = await page.getByTestId('invite-token').innerText();
  await page
    .getByRole('dialog', { name: 'Invitación privada' })
    .getByRole('button', { name: '×' })
    .click({ force: true });
  return { room, token };
}
test('el balcón cozy nuevo se visita en pareja y sincroniza una pausa opcional', async ({ browser }) => {
  test.setTimeout(60000);
  const ca = await browser.newContext({ viewport: { width: 1280, height: 720 } }),
    cb = await browser.newContext({ viewport: { width: 1280, height: 720 } }),
    a = await ca.newPage(),
    b = await cb.newPage();
  try {
    await create(a, 'Balcony owner');
    await expect(a.getByTestId('apartment-scene')).toHaveAttribute('data-home-peer-visible', 'false');
    await expect(a.locator('.apartment-controls-hint')).toContainText('CAMINAR');
    const { room, token } = await invitation(a);
    await expect(a.getByTestId('apartment-onboarding')).toContainText('Muévete con WASD o las flechas.');
    mkdirSync('artifacts/multiplayer', { recursive: true });
    await a.screenshot({ path: 'artifacts/multiplayer/apartment-solo-operator.png' });
    await a.getByTestId('apartment-onboarding').getByRole('button', { name: 'OCULTAR GUÍA' }).click();
    await expect(a.locator('.apartment-controls-hint')).toHaveCount(0);
    await b.goto('/?e2e-canvas');
    await b.getByTestId('join-game-menu').click();
    await b.getByTestId('player-name').fill('Balcony partner');
    await b.getByTestId('join-invitation').fill(`${room} ${token}`);
    await b.getByTestId('join-game').click();
    await dismiss(b);
    await b.getByTestId('intro-continue').click({ force: true });
    await expect(a.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
    await expect(a.getByTestId('apartment-scene')).toHaveAttribute('data-home-peer-visible', 'true');
    await expect(b.getByTestId('apartment-scene')).toHaveAttribute('data-home-peer-visible', 'true');
    await expect(b.getByTestId('apartment-scene')).toBeVisible();
    const beforeLocal = await a.getByTestId('apartment-scene').getAttribute('data-home-local-position');
    await a.getByTestId('apartment-scene').click();
    await a.keyboard.down('D');
    await a.waitForTimeout(350);
    await a.keyboard.up('D');
    await expect
      .poll(() => a.getByTestId('apartment-scene').getAttribute('data-home-local-position'))
      .not.toBe(beforeLocal);
    await expect
      .poll(() => b.getByTestId('apartment-scene').getAttribute('data-home-peer-position'))
      .not.toBe('392,392');
    const horizontalPosition = await a.getByTestId('apartment-scene').getAttribute('data-home-local-position');
    await a.keyboard.down('W');
    await a.waitForTimeout(350);
    await a.keyboard.up('W');
    const verticalPosition = await a.getByTestId('apartment-scene').getAttribute('data-home-local-position');
    const [horizontalX, horizontalY] = horizontalPosition!.split(',').map(Number),
      [verticalX, verticalY] = verticalPosition!.split(',').map(Number);
    expect(Math.abs(verticalX - horizontalX)).toBeLessThanOrEqual(2);
    expect(verticalY).toBeLessThan(horizontalY);
    await a.keyboard.down('A');
    await a.waitForTimeout(350);
    await a.keyboard.up('A');
    await a.keyboard.down('W');
    await expect(a.getByTestId('apartment-context-prompt')).toContainText('Usar computadora', { timeout: 8000 });
    await a.keyboard.up('W');
    await a.keyboard.down('E');
    await a.waitForTimeout(80);
    await a.keyboard.up('E');
    await a.getByTestId('open-extras').click();
    await a.getByTestId('desk-menu').getByTestId('open-terminal').click();
    await expect(a.getByRole('dialog', { name: 'Laboratorios educativos' })).toBeVisible();
    await a.getByRole('button', { name: 'VOLVER AL MUNDO ×' }).click();
    await openTool(a, 'open-map');
    await expect(a.getByTestId('map-player-marker')).toBeVisible();
    const mapXBefore = await a.getByTestId('map-player-marker').evaluate((e) => (e as HTMLElement).style.left);
    await a.getByTestId('map').getByRole('button', { name: 'Cerrar' }).click();
    await a.keyboard.down('D');
    await a.waitForTimeout(180);
    await a.keyboard.up('D');
    await openTool(a, 'open-map');
    await expect
      .poll(() => a.getByTestId('map-player-marker').evaluate((e) => (e as HTMLElement).style.left))
      .not.toBe(mapXBefore);
    await a.getByTestId('map').getByRole('button', { name: 'Cerrar' }).click();
    await a.getByTestId('place-balcony').click();
    await expect(a.getByTestId('apartment-title')).toHaveText('El balcón compartido');
    await expect(b.getByTestId('apartment-title')).toHaveText('El balcón compartido');
    await expect(a.getByTestId('balcony-tea')).toBeVisible();
    await expect(b.getByTestId('balcony-tea')).toBeVisible();
    await a.waitForTimeout(500);
    await b.waitForTimeout(500);
    mkdirSync('artifacts/multiplayer', { recursive: true });
    await a.screenshot({ path: 'artifacts/multiplayer/shared-balcony-owner.png' });
    await b.screenshot({ path: 'artifacts/multiplayer/shared-balcony-partner.png' });
    await a.getByTestId('balcony-tea').click();
    await expect(a.getByTestId('apartment-social-status')).toContainText('Te pusiste a descansar');
    await expect(b.getByTestId('apartment-social-status')).toContainText('sentarse contigo');
    await b.getByTestId('social-space-back').click();
    await expect(a.getByTestId('apartment-title')).toHaveText('Un lugar para volver');
    await expect(b.getByTestId('apartment-title')).toHaveText('Un lugar para volver');
    // Quien se desconecta no se queda dibujado donde estuvo por última vez.
    await expect(a.getByTestId('apartment-scene')).toHaveAttribute('data-home-peer-visible', 'true');
    await cb.close();
    await expect(a.getByTestId('peer-status')).toContainText('PAREJA AUSENTE', { timeout: 15000 });
    for (const place of ['cafe', 'home']) {
      await a.getByTestId(`place-${place}`).click();
      await a.waitForTimeout(700);
      await expect(a.getByTestId('apartment-scene')).toHaveAttribute('data-home-peer-visible', 'false');
    }
  } finally {
    await ca.close();
    await cb.close();
  }
});

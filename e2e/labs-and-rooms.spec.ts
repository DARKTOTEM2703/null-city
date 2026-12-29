import { openTool } from './gameplay-helpers';
import { test, expect } from '@playwright/test';

async function dismissRecovery(page: Page) {
  if (await page.getByTestId('recovery-dialog').count()) await page.getByTestId('recovery-dismiss').click();
}

test('la sala privada rechaza una tercera persona desde el menú', async ({ browser }) => {
  const ownerContext = await browser.newContext(),
    guestContext = await browser.newContext(),
    outsiderContext = await browser.newContext();
  const owner = await ownerContext.newPage(),
    guest = await guestContext.newPage(),
    outsider = await outsiderContext.newPage();
  try {
    await owner.goto('/?e2e-canvas');
    await owner.getByTestId('new-game-menu').click();
    await owner.getByTestId('create-game').click();
    await expect(owner.getByTestId('cinematic-intro')).toBeVisible();
    await owner.getByTestId('recovery-dismiss').click();
    await owner.getByTestId('intro-continue').click();
    await expect(owner.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
    await owner.getByTestId('room-code').click();
    const room = await owner.getByTestId('city-room-code').innerText(),
      invite = await owner.getByTestId('invite-token').innerText();
    await owner
      .getByRole('dialog', { name: 'Invitación privada' })
      .getByRole('button', { name: '×' })
      .click({ force: true });
    await guest.goto('/?e2e-canvas');
    await guest.getByTestId('join-game-menu').click();
    await guest.getByTestId('join-invitation').fill(`${room} ${invite}`);
    await guest.getByTestId('join-game').click();
    await expect(guest.getByTestId('cinematic-intro')).toBeVisible();
    await guest.getByTestId('recovery-dismiss').click();
    await guest.getByTestId('intro-continue').click();
    await expect(owner.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
    await expect(guest.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
    await expect(owner.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
    await expect(guest.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
    await outsider.goto('/?e2e-canvas');
    await outsider.getByTestId('join-game-menu').click();
    await outsider.getByTestId('join-invitation').fill(`${room} ${invite}`);
    await outsider.getByTestId('join-game').click();
    await expect(outsider.getByTestId('lobby-error')).toContainText('sala está llena');
  } finally {
    await ownerContext.close();
    await guestContext.close();
    await outsiderContext.close();
  }
});

test('PGlite ejecuta, muestra y reinicia SQL', async ({ page }) => {
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('create-game').click();
  await expect(page.getByTestId('cinematic-intro')).toBeVisible();
  await page.getByTestId('recovery-dismiss').click();
  await page.getByTestId('intro-continue').click();
  await expect(page.getByTestId('room-code')).toBeVisible();
  await openTool(page, 'open-terminal');
  await expect(page.getByRole('heading', { name: /Data Vault/ })).toBeVisible();
  await page.getByRole('tab', { name: 'Modo libre' }).click();
  await page.getByRole('button', { name: /EJECUTAR CONSULTA/ }).click();
  await expect(page.locator('.sql-output')).toContainText('Teclado neon');
  await page.getByLabel('Consulta SQL educativa').fill('SELECT count(*) AS total FROM products;');
  await page.getByRole('button', { name: /EJECUTAR CONSULTA/ }).click();
  await expect(page.locator('.sql-output')).toContainText('6');
  await page.getByLabel('Consulta SQL educativa').fill('SELECT * FROM products;');
  await page.getByRole('button', { name: /REINICIAR BASE/ }).click();
  await page.getByRole('button', { name: /EJECUTAR CONSULTA/ }).click();
  await expect(page.locator('.sql-output')).toContainText('Terminal portátil');
});

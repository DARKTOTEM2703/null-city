import { test, expect } from '@playwright/test';

test('las herramientas de práctica están juntas en Extras y no se mezclan con el juego', async ({ page }) => {
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill('Eva');
  await page.getByTestId('create-game').click();
  await page.getByTestId('recovery-dismiss').click({ force: true });
  await page.getByTestId('intro-continue').click({ force: true });
  await expect(page.locator('.connection')).toHaveText('CONECTADO', { timeout: 15000 });
  const d = page.getByRole('dialog', { name: 'Invitación privada' });
  if (await d.count()) await d.getByRole('button', { name: '×' }).click({ force: true });
  const extras = ['open-terminal', 'open-voice', 'open-workspace', 'open-productivity'],
    menu = page.getByTestId('desk-menu');
  await page.getByTestId('pause-game').click();
  await page.getByTestId('open-desk').click();
  for (const id of ['open-route', 'open-notebook', 'open-map']) await expect(page.getByTestId(id)).toBeVisible();
  for (const id of extras) await expect(page.getByTestId(id)).toHaveCount(0);
  await page.screenshot({ path: 'artifacts/story/escritorio.png' });
  await page.getByTestId('open-extras').press('Enter');
  await expect(menu).toContainText('No hacen falta para terminar la historia');
  for (const id of extras) await expect(page.getByTestId(id)).toBeVisible();
  await expect(page.getByTestId('open-route')).toHaveCount(0);
  await page.screenshot({ path: 'artifacts/story/extras.png' });
  await expect(page.getByTestId('extras-back')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('open-extras')).toBeFocused();
  await page.getByTestId('open-extras').click();
  await page.getByTestId('open-workspace').click();
  await expect(menu).toHaveCount(0);
  await expect(page.getByRole('button', { name: '＋ NUEVA TAREA' })).toBeVisible();
});

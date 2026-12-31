import { test, expect } from '@playwright/test';

test('la bitácora guarda una sola vez, no pierde lo último y no reescribe al leer', async ({ page }) => {
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill('Ana');
  await page.getByTestId('create-game').click();
  await expect(page.getByTestId('cinematic-intro')).toBeVisible();
  if (await page.getByTestId('recovery-dialog').count()) await page.getByTestId('recovery-dismiss').click();
  await page.getByTestId('intro-continue').click();
  const writes: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/api/notebook') && ['POST', 'PUT'].includes(r.method())) writes.push(r.method());
  });
  const journal = page.getByRole('dialog', { name: 'Bitácora personal' }),
    titles = page.locator('.journal-list .journal-row b');
  await page.keyboard.press('b');
  await page.getByLabel('Título del apunte').fill('Una sola');
  await page.getByRole('button', { name: 'GUARDAR AHORA' }).dblclick();
  await expect(titles).toHaveText(['Una sola']);
  const area = await page.getByLabel('Contenido del apunte').boundingBox();
  expect(area!.width).toBeGreaterThan(400);
  await page.getByRole('button', { name: '＋ NUEVO APUNTE' }).click();
  await page.getByLabel('Contenido del apunte').fill('Solo el cuerpo');
  await page.getByRole('button', { name: /Cerrar bitácora/ }).click();
  await expect(journal).toHaveCount(0);
  await page.keyboard.press('b');
  await expect(titles).toHaveText(['Solo el cuerpo', 'Una sola']);
  const before = writes.length;
  await titles.getByText('Una sola').click();
  await page.waitForTimeout(1300);
  expect(writes.length).toBe(before);
  expect(writes.filter((m) => m === 'POST')).toHaveLength(2);
});

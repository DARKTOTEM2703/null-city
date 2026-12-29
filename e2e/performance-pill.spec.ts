import { test, expect } from '@playwright/test';

test('los FPS están apagados, F3 los muestra en una orilla y la calle no se dibuja desde casa', async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1366, height: 768 });
  // Cuenta cuadros dibujados por lienzo; los dos juegos usan Canvas 2D en esta prueba.
  await page.addInitScript(() => {
    const w = window as any;
    w.drawn = {};
    const real = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (...a: any[]) {
      const k = this.canvas.closest?.('.apartment-phaser') ? 'home' : this.canvas.closest?.('.game') ? 'city' : '';
      if (k) w.drawn[k] = (w.drawn[k] ?? 0) + 1;
      return (real as any).apply(this, a);
    };
  });
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill('Ana');
  await page.getByTestId('create-game').click();
  await page.getByTestId('recovery-dismiss').click({ force: true });
  await page.getByTestId('intro-continue').click({ force: true });
  await expect(page.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
  await page
    .getByRole('dialog', { name: 'Invitación privada' })
    .getByRole('button', { name: '×' })
    .click({ force: true });
  const pill = page.getByTestId('performance-overlay'),
    drawn = () => page.evaluate(() => ({ home: 0, city: 0, ...(window as any).drawn }));
  await expect(pill).toHaveCount(0);
  await page.keyboard.press('F3');
  await expect(pill).toHaveText(/^FPS \d+ \| 1% low \d+ \| \d+\.\d ms \| RTT \d+ ms$/, { timeout: 15000 });
  const box = (await pill.boundingBox())!;
  expect(box.x).toBe(0);
  expect(box.y + box.height).toBe(768);
  expect(box.height).toBeLessThanOrEqual(16);
  expect(box.width).toBeLessThan(340);
  await expect(pill).toHaveCSS('pointer-events', 'none');
  await page.screenshot({ path: 'artifacts/multiplayer/performance-pill.png' });
  let from = await drawn();
  await page.waitForTimeout(800);
  let to = await drawn();
  expect(to.home).toBeGreaterThan(from.home);
  expect(to.city).toBe(from.city);
  await page.getByTestId('leave-apartment').click();
  await expect(page.locator('.game')).toHaveAttribute('data-player-position', /,/);
  await page.waitForTimeout(300);
  from = await drawn();
  await page.waitForTimeout(800);
  to = await drawn();
  expect(to.city).toBeGreaterThan(from.city);
  // La calle despierta con sus controles listos y sin ejecutar nada pulsado en casa.
  const at = await page.locator('.game').getAttribute('data-player-position');
  await page.keyboard.down('d');
  await page.waitForTimeout(300);
  await page.keyboard.up('d');
  expect(await page.locator('.game').getAttribute('data-player-position')).not.toBe(at);
  await page.getByTestId('open-settings').click();
  const box2 = page.getByLabel('Mostrar FPS y latencia (F3)');
  await expect(box2).toBeChecked();
  await box2.uncheck();
  await expect(pill).toHaveCount(0);
});

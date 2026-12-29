import { openTool } from './gameplay-helpers';
import { test, expect, type Page } from '@playwright/test';

// Teclado real: las teclas del juego (WASD, E, flechas, espacio…) no deben bloquear la escritura.
const SAMPLE = 'wasd e hello world, ¿qué tal? ABC';
async function enter(page: Page) {
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill('Typing check');
  await page.getByTestId('create-game').click();
  const r = page.getByTestId('recovery-dialog');
  await expect(r).toBeVisible({ timeout: 10000 });
  await r.getByTestId('recovery-dismiss').click({ force: true });
  await page.getByTestId('intro-continue').click({ force: true });
  await expect(page.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
  const inv = page.getByRole('dialog', { name: 'Invitación privada' });
  if (await inv.count()) await inv.getByRole('button', { name: '×' }).click({ force: true });
}

test('se puede escribir con teclas reales en NULL//VOICE', async ({ page }) => {
  await enter(page);
  await openTool(page, 'open-voice');
  const box = page.getByTestId('voice-answer');
  await box.click();
  await page.keyboard.type(SAMPLE, { delay: 15 });
  await expect(box).toHaveValue(SAMPLE);
});

test('se puede escribir con teclas reales en la pantalla del café', async ({ page }) => {
  await enter(page);
  await page.evaluate(() => {
    const id = JSON.parse(localStorage.getItem('nullcity-auth-v1')!).playerId;
    localStorage.setItem(`nullcity:datavault:quest:${id}`, JSON.stringify({ opened: [1, 2, 3], ask: 1 }));
  });
  await page.getByTestId('place-cafe').evaluate((e) => (e as HTMLButtonElement).click());
  await page.getByTestId('talk-tia').click();
  await page.getByTestId('open-vault').click();
  const scene = page.getByTestId('apartment-scene'),
    at = async () => (await scene.getAttribute('data-home-local-position'))!.split(',').map(Number);
  await page.keyboard.down('w');
  await expect.poll(async () => (await at())[1], { timeout: 15000, intervals: [40] }).toBeLessThanOrEqual(276);
  await page.keyboard.up('w');
  await page.keyboard.down('d');
  await expect.poll(async () => (await at())[0], { timeout: 15000, intervals: [40] }).toBeGreaterThanOrEqual(725);
  await page.keyboard.up('d');
  await page.keyboard.press('e', { delay: 90 });
  await page.getByTestId('quest-skip').click();
  const editor = page.getByTestId('quest-sql');
  await editor.click();
  await page.keyboard.type('select name, stock from products where stock = 0', { delay: 15 });
  await expect(editor).toHaveValue('select name, stock from products where stock = 0');
  // Al acertar no queda un campo muerto; al pasar a la siguiente se puede escribir sin tocar nada más.
  await editor.press('Control+a');
  await page.keyboard.type('select name, stock from products');
  await page.getByTestId('quest-ask').click();
  await expect(page.getByTestId('quest-done')).toHaveText('select name, stock from products', { timeout: 60000 });
  await expect(editor).toHaveCount(0);
  await page.getByTestId('quest-next').click();
  // El hueco del ejemplo también se llena solo con el teclado.
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('quest-next')).toBeVisible({ timeout: 30000 });
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('quest-blank')).toBeFocused();
  await page.keyboard.type('25', { delay: 15 });
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('quest-next')).toHaveText('Ahora yo', { timeout: 30000 });
  await page.keyboard.press('Enter');
  await expect(editor).toBeFocused();
  await page.keyboard.type(' where stock = 0', { delay: 15 });
  await expect(editor).toHaveValue('select name, stock from products where stock = 0');
});

test('se puede escribir con teclas reales en nombre, bitácora y tareas', async ({ page }) => {
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  const name = page.getByTestId('player-name');
  await name.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Wendy de Asís', { delay: 10 });
  await expect(name).toHaveValue('Wendy de Asís');
  await enter(page);
  await openTool(page, 'open-notebook');
  const note = page.locator('.journal-editor textarea').first();
  await note.click();
  await page.keyboard.type(SAMPLE, { delay: 10 });
  await expect(note).toHaveValue(SAMPLE);
  await page.keyboard.press('Escape');
  await openTool(page, 'open-workspace');
  await page.getByRole('button', { name: '＋ NUEVA TAREA' }).click();
  const task = page.getByRole('textbox', { name: 'Tarea' });
  await task.click();
  await page.keyboard.type(SAMPLE, { delay: 10 });
  await expect(task).toHaveValue(SAMPLE);
});

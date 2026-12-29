import { test, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { walkTo } from './walk-helpers';

const OUT = 'artifacts/security';
async function create(page: Page, name: string) {
  mkdirSync(OUT, { recursive: true });
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill(name);
  await page.getByTestId('create-game').click();
  await page.getByTestId('recovery-dismiss').click({ force: true });
  await page.getByTestId('intro-continue').click({ force: true });
  await expect(page.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
  const d = page.getByRole('dialog', { name: 'Invitación privada' });
  if (await d.count()) await d.getByRole('button', { name: '×' }).click({ force: true });
}
/** Deja hechos el café y la primera parada; si se pide, retoma en un paso. */
const seed = (page: Page, step?: number) =>
  page.evaluate((n) => {
    const id = JSON.parse(localStorage.getItem('nullcity-auth-v1')!).playerId;
    localStorage.setItem(
      `nullcity:datavault:narrative:${id}`,
      JSON.stringify({ 'datavault-1': 'done', 'sesion-1': 'done' }),
    );
    if (n !== undefined)
      localStorage.setItem(`nullcity:security:neighbor:${id}`, JSON.stringify({ looked: [1, 2, 3], step: n }));
  }, step);
async function talk(p: Page) {
  const d = p.getByTestId('story-dialogue');
  await expect(d).toBeVisible({ timeout: 8000 });
  for (let i = 0; i < 30 && (await d.count()); i++) {
    await p.keyboard.press('e');
    await p.waitForTimeout(50);
  }
  await expect(d).toHaveCount(0);
  await p.waitForTimeout(400);
}
const start = async (page: Page) => {
  await page.getByTestId('quest-journal').click();
  await page.getByTestId('route-session').click();
};
async function use(page: Page, target: string, aimed = true) {
  if (aimed)
    await expect(page.getByTestId('story-objective')).toHaveAttribute('data-target', target, { timeout: 10000 });
  await page.waitForTimeout(350);
  await walkTo(page, 'doors', target);
  await page.waitForTimeout(150);
  await page.keyboard.press('e', { delay: 90 });
}

test('de abrir casas ajenas a dejar el permiso justo, siguiendo el objetivo', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1366, height: 768 });
  const shot = async (n: string) => {
    await page.waitForTimeout(450);
    await page.screenshot({ path: `${OUT}/v-${n}.png` });
  };
  await create(page, 'Ana');
  await seed(page);
  await page.getByTestId('quest-journal').click();
  await expect(page.getByTestId('route-map')).toContainText('Ahora: la puerta de al lado');
  await expect(page.getByTestId('route-sesion')).toContainText('Terminada');
  await shot('0-ruta');
  await page.getByTestId('route-session').click();
  await talk(page);
  const o = page.getByTestId('story-objective'),
    say = page.getByTestId('session-say'),
    next = page.getByTestId('session-next'),
    sql = page.getByTestId('session-sql'),
    card = page.getByTestId('session-card'),
    won = () => expect(say).toHaveClass(/win/, { timeout: 60000 });
  for (let n = 0; n < 3; n++) {
    await expect(o).toContainText(`${n} de 3`);
    await use(page, `session-${n + 1}`);
    await expect(card).toContainText('Se abrió');
  }
  await expect(card).toContainText('carta sin enviar');
  await shot('1-ajenas');
  await use(page, 'computer-ada');
  await page.getByTestId('session-option-0').press('Enter');
  await expect(say).toContainText('siguen abiertas');
  await page.getByTestId('session-option-1').press('Enter');
  await expect(say).toContainText('Tú tienes cuenta');
  await shot('2-regla');
  await page.getByTestId('session-option-2').press('Enter');
  await won();
  await next.press('Enter');
  await page.getByTestId('session-show').press('Enter');
  await won();
  await shot('3-ejemplo');
  await next.press('Enter');
  await page.getByTestId('session-blank').fill("'nova'");
  await page.getByTestId('session-blank').press('Enter');
  await won();
  await next.press('Enter');
  // Revisar solo el número deja pasar a quien no debe.
  await sql.fill('SELECT owner, inside FROM houses WHERE id = 4');
  await sql.press('Enter');
  await expect(say).toContainText('dejaría pasar a quien no debe', { timeout: 30000 });
  await sql.fill("SELECT owner, inside FROM houses WHERE id = 4 AND owner = 'pixel'");
  await sql.press('Enter');
  await won();
  await shot('4-cerradas');
  await expect(next).toHaveText('Ir a probarlas');
  await next.press('Enter');
  // Probar que no y probar que sí.
  await use(page, 'session-3');
  await expect(card).toContainText('No abre');
  await expect(card).not.toContainText('carta sin enviar');
  await shot('5-no-abre');
  await use(page, 'session-1');
  await expect(card).toContainText('probaste las dos cosas');
  await use(page, 'computer-ada');
  await expect(page.getByTestId('session-console')).toContainText('BORRAR toda la ciudad');
  await page.getByTestId('session-option-0').press('Enter');
  await expect(say).toContainText('Hizo falta anoche');
  await shot('6-de-mas');
  await page.getByTestId('session-option-1').press('Enter');
  await expect(say).toContainText('tampoco entras a tu casa');
  await shot('7-de-menos');
  await page.getByTestId('session-option-2').press('Enter');
  await won();
  await next.press('Enter');
  await sql.fill(
    "SELECT owner, can_delete FROM houses WHERE can_delete = 'todos' AND changed_at = '02:11' ORDER BY owner",
  );
  await sql.press('Enter');
  await won();
  await shot('8-rastro');
  await expect(next).toHaveText('Terminar');
  await next.press('Enter');
  await talk(page);
  await expect(o).toHaveCount(0);
  await page.getByTestId('quest-journal').click();
  await expect(page.getByTestId('route-map')).toContainText('Ahora: la pregunta con trampa');
  // La primera parada se puede repetir.
  await page.getByTestId('route-sesion').click();
  await expect(page.getByTestId('route-play')).toHaveText('Repetirla');
  await page.getByTestId('route-notebook').click();
  await expect(page.getByRole('dialog', { name: 'Bitácora personal' }).getByText(/^Seguridad · /)).toHaveCount(5);
  const practice = await page.evaluate(() =>
    Object.entries(localStorage)
      .filter(([k]) => k.includes('datavault:practice:'))
      .flatMap(([, v]) => JSON.parse(v)),
  );
  expect(practice.length).toBeGreaterThan(4);
  expect(practice.every((a: { evaluation: string }) => a.evaluation === 'not-evaluated')).toBe(true);
});

test('la prueba pide una ajena y luego la propia, y retoma tras salir', async ({ page }) => {
  test.setTimeout(60000);
  await create(page, 'Luz');
  await seed(page, 2);
  await start(page);
  await expect(page.getByTestId('story-dialogue')).toHaveCount(0);
  const card = page.getByTestId('session-card'),
    o = page.getByTestId('story-objective');
  await expect(o).toContainText('casa de Nova');
  await use(page, 'session-1', false);
  await expect(card).toContainText('Primero prueba una ajena');
  await use(page, 'session-2', false);
  await expect(card).toContainText('No abre');
  await expect(o).toContainText('entra a tu casa');
  await walkTo(page, 'doors', 'door');
  await page.keyboard.press('e', { delay: 90 });
  await expect(o).toHaveCount(0);
  await start(page);
  await expect(o).toContainText('casa de Nova');
});

test('en el teléfono caben la ficha y las tres opciones', async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 844, height: 390 });
  await create(page, 'Movil');
  await seed(page, 3);
  await start(page);
  await use(page, 'computer-ada');
  const fits = async (w: number, h: number) => {
    const b = (await page.getByTestId('session-console').boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(w);
    expect(b.y + b.height).toBeLessThanOrEqual(h);
    for (const n of [0, 1, 2])
      expect((await page.getByTestId(`session-option-${n}`).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  };
  await fits(844, 390);
  await page.screenshot({ path: `${OUT}/v-movil-h.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  await fits(390, 844);
  await page.screenshot({ path: `${OUT}/v-movil-v.png` });
});

import { test, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { walkTo } from './walk-helpers';

async function create(page: Page, name: string) {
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
/** Deja hecho el café y, si se pide, retoma en un paso. */
const seed = (page: Page, step?: number) =>
  page.evaluate((n) => {
    const id = JSON.parse(localStorage.getItem('nullcity-auth-v1')!).playerId;
    localStorage.setItem(`nullcity:datavault:narrative:${id}`, JSON.stringify({ 'datavault-1': 'done' }));
    if (n !== undefined)
      localStorage.setItem(`nullcity:security:session:${id}`, JSON.stringify({ looked: [1, 2, 3], step: n }));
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
async function start(page: Page) {
  await page.getByTestId('quest-journal').click();
  await page.getByTestId('route-session').click();
}
async function use(page: Page, target: string) {
  await expect(page.getByTestId('story-objective')).toHaveAttribute('data-target', target, { timeout: 10000 });
  await page.waitForTimeout(350);
  await walkTo(page, 'doors', target);
  await page.waitForTimeout(150);
  await page.keyboard.press('e', { delay: 90 });
}

test('de la primera puerta a la última, solo con teclado y siguiendo el objetivo', async ({ page }) => {
  test.setTimeout(120000);
  mkdirSync('artifacts/security', { recursive: true });
  await page.setViewportSize({ width: 1366, height: 768 });
  const shot = (n: string) => page.screenshot({ path: `artifacts/security/${n}.png` });
  await create(page, 'Ana');
  await seed(page);
  // Se puede empezar desde el café: la ruta lleva a casa.
  await page.getByTestId('place-cafe').evaluate((e) => (e as HTMLButtonElement).click());
  await expect(page.getByTestId('apartment-title')).toHaveText('Café Lúmen');
  await page.getByTestId('quest-journal').click();
  await expect(page.getByTestId('route-map')).toContainText('Ahora: la sesión abierta');
  await shot('0-ruta');
  await page.getByTestId('route-session').click();
  await talk(page);
  await expect(page.getByTestId('apartment-title')).toHaveText('Un lugar para volver');
  await expect(page.getByTestId('apartment-onboarding')).toBeHidden();
  await shot('1-puertas');
  const o = page.getByTestId('story-objective'),
    say = page.getByTestId('session-say'),
    next = page.getByTestId('session-next'),
    sql = page.getByTestId('session-sql'),
    won = () => expect(say).toHaveClass(/win/, { timeout: 60000 });
  for (let n = 0; n < 3; n++) {
    await expect(o).toContainText(`${n} de 3`);
    await use(page, `session-${n + 1}`);
    await expect(page.getByTestId('session-card')).toBeVisible();
  }
  await expect(page.getByTestId('session-card')).toContainText('02:16');
  await shot('2-miradas');
  await use(page, 'computer-ada');
  await page.getByTestId('session-show').press('Enter');
  await won();
  await page.waitForTimeout(500);
  await shot('3-ejemplo');
  await next.press('Enter');
  await page.getByTestId('session-blank').fill('cafe');
  await page.getByTestId('session-blank').press('Enter');
  await expect(say).toContainText('etiqueta llamada «cafe»', { timeout: 30000 });
  await page.getByTestId('session-blank').fill("'cafe'");
  await page.getByTestId('session-blank').press('Enter');
  await won();
  await next.press('Enter');
  await sql.fill("SELECT device, place FROM sessions WHERE device = 'Terminal de la calle'");
  await sql.press('Enter');
  await expect(say).toContainText('en otra cuenta ya no serviría', { timeout: 30000 });
  await sql.fill("SELECT device, place FROM sessions WHERE last_used = '02:16'");
  await sql.press('Enter');
  await won();
  await page.waitForTimeout(500);
  await shot('4-encontrada');
  await next.press('Enter');
  // La contraseña nueva no saca al intruso.
  await shot('5-clave');
  await page.getByTestId('session-option-0').press('Enter');
  await expect(say).toContainText('Corta y con mi nombre');
  await page.getByTestId('session-option-2').press('Enter');
  await expect(say).toContainText('sigue en rojo');
  await page.waitForTimeout(400);
  await shot('6-sigue-abierta');
  await next.press('Enter');
  await expect(page.getByTestId('session-console')).toHaveCount(0);
  await expect(o).toContainText('Cierra la puerta de la calle');
  await use(page, 'session-3');
  await expect(page.getByTestId('session-card')).toContainText('Se apagó');
  await page.waitForTimeout(400);
  await shot('7-cerrada');
  await use(page, 'computer-ada');
  await expect(page.getByTestId('session-console')).toContainText('Mándanos tu código');
  await page.getByTestId('session-option-0').press('Enter');
  await expect(say).toContainText('volvió a entrar');
  await page.waitForTimeout(400);
  await shot('8-engano');
  await page.getByTestId('session-option-1').press('Enter');
  await won();
  await next.press('Enter');
  await sql.fill('SELECT device, days_open FROM sessions WHERE days_open > 7');
  await sql.press('Enter');
  await expect(say).toHaveClass(/win|miss/, { timeout: 30000 });
  if (!/win/.test((await say.getAttribute('class')) ?? '')) {
    await sql.fill('SELECT device, days_open FROM sessions WHERE days_open > 7 ORDER BY days_open');
    await sql.press('Enter');
  }
  await won();
  await page.waitForTimeout(500);
  await shot('9-caducan');
  await expect(next).toHaveText('Terminar');
  await next.press('Enter');
  await expect(page.getByTestId('story-dialogue')).toBeVisible();
  await talk(page);
  await expect(o).toHaveCount(0);
  await page.getByTestId('quest-journal').click();
  await expect(page.getByTestId('route-map')).toContainText('Ahora: la puerta de al lado');
  await page.getByTestId('route-notebook').click();
  const book = page.getByRole('dialog', { name: 'Bitácora personal' });
  await expect(book.getByText(/^Seguridad · /)).toHaveCount(5);
  const practice = await page.evaluate(() =>
    Object.entries(localStorage)
      .filter(([k]) => k.includes('datavault:practice:'))
      .flatMap(([, v]) => JSON.parse(v)),
  );
  expect(practice.length).toBeGreaterThan(4);
  expect(practice.every((a: { evaluation: string }) => a.evaluation === 'not-evaluated')).toBe(true);
});

test('retoma donde quedó, y salir de casa la deja en pausa', async ({ page }) => {
  test.setTimeout(60000);
  await create(page, 'Luz');
  await seed(page, 2);
  await start(page);
  await expect(page.getByTestId('story-dialogue')).toHaveCount(0);
  const o = page.getByTestId('story-objective');
  await expect(o).toContainText('Cierra la puerta de la calle');
  // Otra puerta u otro aparato no la cierran.
  await page.waitForTimeout(350);
  await walkTo(page, 'doors', 'session-2');
  await page.keyboard.press('e', { delay: 90 });
  await expect(page.getByTestId('session-card')).toContainText('Busca la roja');
  await expect(o).toContainText('Cierra la puerta');
  await walkTo(page, 'doors', 'door');
  await page.keyboard.press('e', { delay: 90 });
  await expect(o).toHaveCount(0);
  await expect(page.getByTestId('session-card')).toHaveCount(0);
  await start(page);
  await expect(o).toContainText('Cierra la puerta de la calle');
  // Escape aleja de la computadora sin abrir la pausa.
  await use(page, 'session-3');
  await use(page, 'computer-ada');
  await expect(page.getByTestId('session-console')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('session-console')).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Juego en pausa' })).toHaveCount(0);
});

test('en el teléfono caben la pantalla, las opciones y las puertas', async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 844, height: 390 });
  await create(page, 'Movil');
  await seed(page, 3);
  await start(page);
  await use(page, 'computer-ada');
  const box = (await page.getByTestId('session-console').boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(390);
  for (const n of [0, 1, 2])
    expect((await page.getByTestId(`session-option-${n}`).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  mkdirSync('artifacts/security', { recursive: true });
  await page.screenshot({ path: 'artifacts/security/movil-horizontal.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'artifacts/security/movil-vertical.png' });
  const tall = (await page.getByTestId('session-console').boundingBox())!;
  expect(tall.x).toBeGreaterThanOrEqual(0);
  expect(tall.x + tall.width).toBeLessThanOrEqual(390);
});

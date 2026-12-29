import { test, expect, type Page } from '@playwright/test';

async function create(page: Page, name: string) {
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill(name);
  await page.getByTestId('create-game').click();
  await page.getByTestId('recovery-dismiss').click({ force: true });
  await page.getByTestId('intro-continue').click({ force: true });
  await expect(page.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
}
async function invitation(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Invitación privada' });
  if (!(await dialog.count())) await page.getByTestId('room-code').click();
  const room = await page.getByTestId('city-room-code').innerText(),
    token = await page.getByTestId('invite-token').innerText();
  await dialog.getByRole('button', { name: '×' }).click({ force: true });
  return `${room} ${token}`;
}
/** Arranca con las cajas ya abiertas; caminar hasta ellas lo cubre story-chapter1. */
async function toConsole(page: Page, ask: number) {
  await page.evaluate((n) => {
    const id = JSON.parse(localStorage.getItem('nullcity-auth-v1')!).playerId;
    localStorage.setItem(`nullcity:datavault:quest:${id}`, JSON.stringify({ opened: [1, 2, 3], ask: n }));
  }, ask);
  await page.getByTestId('place-cafe').evaluate((e) => (e as HTMLButtonElement).click());
  await expect(page.getByTestId('apartment-title')).toHaveText('Café Lúmen');
  await page.getByTestId('talk-tia').click();
  await page.getByTestId('open-vault').click();
  await expect(page.getByTestId('story-objective')).toHaveAttribute('data-target', 'console');
}
async function walkToConsole(page: Page) {
  const scene = page.getByTestId('apartment-scene');
  for (const [key, done] of [
    ['w', (x: number, y: number) => y <= 276],
    ['d', (x: number, y: number) => x >= 725],
  ] as const) {
    await page.keyboard.down(key);
    await expect
      .poll(
        async () => {
          const [x, y] = (await scene.getAttribute('data-home-local-position'))!.split(',').map(Number);
          return done(x, y);
        },
        { timeout: 20000, intervals: [40] },
      )
      .toBe(true);
    await page.keyboard.up(key);
  }
  await expect(page.getByTestId('apartment-context-prompt')).toContainText('Preguntarle a la pantalla');
  await page.keyboard.press('e', { delay: 90 });
  await expect(page.getByTestId('quest-console')).toBeVisible();
  if (await page.getByTestId('quest-skip').count()) await page.getByTestId('quest-skip').click();
}
const ask = async (p: Page, q: string) => {
  await p.getByTestId('quest-sql').fill(q);
  await p.getByTestId('quest-sql').press('Enter');
};

test('la pantalla explica los errores, no se deja borrar ni colgar y no acepta respuestas copiadas', async ({
  page,
}) => {
  test.setTimeout(150000);
  await create(page, 'Vault solo');
  await invitation(page);
  await toConsole(page, 3);
  await walkToConsole(page);
  const say = page.getByTestId('quest-say');
  await ask(page, 'SELECT nombre FROM products');
  await expect(say).toContainText('No hay ninguna etiqueta llamada «nombre»', { timeout: 60000 });
  await ask(page, 'WITH d AS (DELETE FROM products RETURNING *) SELECT * FROM d');
  await expect(say).toContainText('solo contesta preguntas');
  await ask(page, 'SELECT count(*) FROM generate_series(1, 2000000000)');
  await expect(say).toContainText('se cansó de pensar', { timeout: 20000 });
  await ask(
    page,
    "SELECT name, stock FROM products WHERE name IN ('Cable de datos','Mouse óptico','Monitor curvo','Terminal portátil') ORDER BY stock, name",
  );
  await expect(say).toContainText('mañana llegan otras', { timeout: 60000 });
  await expect(page.getByTestId('quest-notes')).toContainText('ORDER BY');
  await page.getByTestId('quest-more').click();
  await expect(page.getByTestId('quest-hint')).toBeVisible();
  await ask(page, 'SELECT name, stock FROM products WHERE stock < 5 ORDER BY stock, name');
  await expect(say).toHaveClass(/win/, { timeout: 30000 });
  await expect(page.getByTestId('quest-note-urgentes')).toContainText('Lo que funcionó');
  // Escape aleja de la pantalla sin abrir la pausa.
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('quest-console')).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Juego en pausa' })).toHaveCount(0);
  const practice = await page.evaluate(
    () =>
      Object.entries(localStorage)
        .filter(([k]) => k.includes('datavault:practice:'))
        .map(([, v]) => JSON.parse(v))[0],
  );
  expect(practice.every((a: { evaluation: string }) => a.evaluation === 'not-evaluated')).toBe(true);
  expect(practice.some((a: { passed: boolean }) => !a.passed)).toBe(true);
  expect(practice.at(-1).passed).toBe(true);
});

test('la bitácora se llena sola en la cuenta, sin duplicarse, y la ruta muestra lo que sigue', async ({ page }) => {
  test.setTimeout(150000);
  await create(page, 'Vault notas');
  await invitation(page);
  await toConsole(page, 3);
  await walkToConsole(page);
  await page.getByTestId('quest-again').click();
  await expect(page.getByTestId('quest-demo')).toContainText('ORDER BY stock, name');
  await page.getByTestId('quest-show').click();
  await expect(page.getByTestId('quest-say')).toHaveClass(/win/, { timeout: 60000 });
  await page.getByTestId('quest-next').click();
  await page.getByTestId('quest-blank').fill('stock');
  await page.getByTestId('quest-try').click();
  await expect(page.getByTestId('quest-say')).toContainText('no en ese orden', { timeout: 30000 });
  await page.getByTestId('quest-blank').fill('name');
  await page.getByTestId('quest-try').click();
  await expect(page.getByTestId('quest-say')).toHaveClass(/win/, { timeout: 30000 });
  await page.getByTestId('quest-next').click();
  const saved = page.waitForResponse((r) => r.url().endsWith('/api/notebook') && r.request().method() === 'POST', {
    timeout: 60000,
  });
  await ask(page, 'SELECT name, stock FROM products WHERE stock < 5 ORDER BY stock, name');
  expect((await saved).ok()).toBe(true);
  await page.getByTestId('quest-close').click();
  await page.getByTestId('quest-journal').click();
  await expect(page.getByTestId('route-map')).not.toContainText('Todavía no se puede jugar');
  await page.getByTestId('route-inyeccion').click();
  await expect(page.getByTestId('route-detail')).toContainText('A05:2025 Injection');
  await expect(page.getByTestId('route-play')).toHaveText('Jugarla ya');
  await page.screenshot({ path: 'artifacts/story/11-ruta.png' });
  await page.getByTestId('route-notebook').click();
  const book = page.getByRole('dialog', { name: 'Bitácora personal' });
  await expect(book.getByText('SQL · Filtrar y ordenar')).toHaveCount(1);
  await book.getByText('SQL · Filtrar y ordenar').click();
  await expect(book.locator('.journal-editor textarea').first()).toHaveValue(
    /ORDER BY stock, name {2}-- de menos a más/,
  );
  await page.keyboard.press('Escape');
  // Desde la ruta se llega al reto esté donde esté.
  await page.getByTestId('place-home').evaluate((e) => (e as HTMLButtonElement).click());
  await expect(page.getByTestId('apartment-title')).toHaveText('Un lugar para volver');
  await page.getByTestId('quest-journal').click();
  await page.getByTestId('route-cafe').click();
  await expect(page.getByTestId('apartment-title')).toHaveText('Café Lúmen');
  await expect(page.getByTestId('story-objective')).toHaveAttribute('data-target', 'console');
});

test('en pareja una pregunta correcta sirve a las dos, pero el reto propio lo resuelve cada quien', async ({
  browser,
}) => {
  test.setTimeout(150000);
  const ca = await browser.newContext({ viewport: { width: 1280, height: 720 } }),
    cb = await browser.newContext({ viewport: { width: 1280, height: 720 } }),
    a = await ca.newPage(),
    b = await cb.newPage();
  try {
    await create(a, 'Vault A');
    const invite = await invitation(a);
    await b.goto('/?e2e-canvas');
    await b.getByTestId('join-game-menu').click();
    await b.getByTestId('player-name').fill('Vault B');
    await b.getByTestId('join-invitation').fill(invite);
    await b.getByTestId('join-game').click();
    await b.getByTestId('recovery-dismiss').click({ force: true });
    await b.getByTestId('intro-continue').click({ force: true });
    await expect(a.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
    await toConsole(a, 3);
    await toConsole(b, 3);
    await walkToConsole(a);
    await walkToConsole(b);
    await expect(a.getByTestId('quest-console')).toContainText('Túrnense');
    await ask(a, 'SELECT name, stock FROM products WHERE stock < 5 ORDER BY stock, name');
    await expect(a.getByTestId('quest-say')).toHaveClass(/win/, { timeout: 60000 });
    await expect(b.getByTestId('quest-say')).toContainText('Tu pareja lo resolvió', { timeout: 60000 });
    await a.getByTestId('quest-next').click();
    await b.getByTestId('quest-next').click();
    // Petición individual: que A la resuelva no se la resuelve a B, ni la bloquea.
    await ask(a, 'SELECT name, category FROM products WHERE stock > 10 ORDER BY name');
    await expect(a.getByTestId('quest-say')).toHaveClass(/win/, { timeout: 60000 });
    await expect(b.getByTestId('quest-ask')).toBeVisible();
    await expect(b.getByTestId('quest-console')).toHaveAttribute('data-ask', 'solo-baratos');
    await ca.close();
    await ask(b, 'SELECT name, price_cents FROM products WHERE price_cents < 5000 ORDER BY price_cents, name');
    await expect(b.getByTestId('quest-say')).toHaveClass(/win/, { timeout: 60000 });
    await b.getByTestId('quest-next').click();
    await expect(b.getByTestId('quest-console')).toHaveCount(0);
  } finally {
    await ca.close();
    await cb.close();
  }
});

import { test, expect, type Page } from '@playwright/test';

const id = (p: Page) => p.evaluate(() => JSON.parse(localStorage.getItem('nullcity-auth-v1')!).playerId as string);
const online = (p: Page) => expect(p.locator('.connection')).toHaveText('CONECTADO', { timeout: 15000 });

test('recargar vuelve al juego, y otro equipo continúa la misma historia y misión', async ({ page, browser }) => {
  test.setTimeout(90000);
  await page.goto('/?e2e-canvas&guide');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill('Ana');
  await page.getByTestId('create-game').click();
  const code = await page.getByTestId('recovery-code').innerText();
  await page.getByTestId('recovery-dismiss').click();
  const party = await page.evaluate(
    () => JSON.parse(localStorage.getItem('nullcity-party-v1')!) as { room: string; inviteToken: string },
  );
  await page.evaluate(
    (p) => {
      localStorage.setItem(`nullcity:story:chapter1:${p}`, 'done');
      localStorage.setItem(
        `nullcity:datavault:narrative:${p}`,
        JSON.stringify({ 'datavault-1': 'done', 'sesion-1': 'done' }),
      );
      localStorage.setItem(`nullcity:security:neighbor:${p}`, JSON.stringify({ looked: [1, 2, 3], step: 2 }));
    },
    await id(page),
  );
  // Recargar: sin menú y sin tocar nada.
  await page.reload();
  await online(page);
  await expect(page.getByTestId('title-screen')).toHaveCount(0);
  await page.getByTestId('pause-game').click();
  await expect(page.getByTestId('save-note')).toContainText('en tu cuenta');
  await page.getByTestId('save-exit').click();
  await expect(page.getByTestId('title-screen')).toBeVisible();
  // Tras salir a propósito, recargar se queda en el menú.
  await page.reload();
  await expect(page.getByTestId('title-screen')).toBeVisible();
  const other = await browser.newContext(),
    b = await other.newPage();
  try {
    await b.goto('/?e2e-canvas&guide');
    await b.getByTestId('continue-game').click();
    await b.getByTestId('recovery-input').fill(code);
    await b.getByTestId('recover-account').click();
    await b.getByTestId('recovery-dismiss').click();
    await b.getByTestId('join-invitation').fill(`${party.room} ${party.inviteToken}`);
    await b.getByTestId('join-game').click();
    await online(b);
    await expect(b.getByTestId('story-dialogue')).toHaveCount(0);
    await b.getByTestId('quest-journal').click();
    await expect(b.getByTestId('route-map')).toContainText('Ahora: la puerta de al lado');
    await expect(b.getByTestId('route-sesion')).toContainText('Terminada');
    await b.getByTestId('route-session').click();
    await expect(b.getByTestId('story-objective')).toContainText('casa de Nova', { timeout: 10000 });
    // La sesión vieja quedó revocada: al recargar avisa en el menú y no crea otra cuenta.
    let created = 0;
    page.on('request', (r) => {
      if (r.method() === 'POST' && r.url().endsWith('/api/users')) created++;
    });
    await page.getByTestId('continue-game').click();
    await expect(page.getByTestId('title-error')).toContainText('La sesión venció');
    expect(created).toBe(0);
  } finally {
    await other.close();
  }
});

test('si la cuenta no responde, se juega igual y se guarda después', async ({ page }) => {
  test.setTimeout(60000);
  await page.route('**/api/save', (r) => r.abort());
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill('Luz');
  await page.getByTestId('create-game').click();
  await page.getByTestId('recovery-dismiss').click();
  await online(page);
  await page.getByTestId('intro-continue').click({ force: true });
  await page
    .getByRole('dialog', { name: 'Invitación privada' })
    .getByRole('button', { name: '×' })
    .click({ force: true });
  await page.getByTestId('place-cafe').evaluate((e) => (e as HTMLButtonElement).click());
  await expect(page.getByTestId('apartment-title')).toHaveText('Café Lúmen');
  await page.unroute('**/api/save');
  const saved = page.waitForResponse((r) => r.url().endsWith('/api/save') && r.request().method() === 'PUT' && r.ok(), {
    timeout: 25000,
  });
  expect((await (await saved).request().postDataJSON()).save.place).toBe('cafe');
});

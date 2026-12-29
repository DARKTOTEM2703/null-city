import { test, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { makeRound } from '../src/security/duo';
import { walkTo } from './walk-helpers';

const OUT = 'artifacts/security';
/** La semilla viaja en los latidos: la prueba la lee de ahí para saber qué puerta toca. */
const watch = (p: Page) => {
  const beat = { last: '' };
  p.on('websocket', (ws) =>
    ws.on('framesent', (f) => {
      const m = /"duo-state","data":"([\d.]+)"/.exec(String(f.payload));
      if (m) beat.last = m[1];
    }),
  );
  return beat;
};
async function enter(p: Page, name: string, invite?: string) {
  await p.goto('/?e2e-canvas');
  await p.getByTestId(invite ? 'join-game-menu' : 'new-game-menu').click();
  await p.getByTestId('player-name').fill(name);
  if (invite) {
    await p.getByTestId('join-invitation').fill(invite);
    await p.getByTestId('join-game').click();
  } else await p.getByTestId('create-game').click();
  await p.getByTestId('recovery-dismiss').click({ force: true });
  await p.getByTestId('intro-continue').click({ force: true });
  await expect(p.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
  const d = p.getByRole('dialog', { name: 'Invitación privada' });
  if (await d.count()) await d.getByRole('button', { name: '×' }).click({ force: true });
}
const press = async (p: Page) => {
  await p.keyboard.press('e', { delay: 90 });
  await p.waitForTimeout(400);
};
const round = (p: Page, n: number | string) =>
  expect(p.getByTestId('duo-panel')).toHaveAttribute('data-round', String(n), { timeout: 8000 });
async function close(p: Page, door: number) {
  await expect(p.locator('.apartment-phaser')).toHaveAttribute('data-home-local-position', /,/);
  await walkTo(p, 'doors', `session-${door}`);
  await p.waitForTimeout(150);
  await press(p);
  await expect(p.getByTestId('duo-card')).toContainText('pulsa E otra vez');
  await press(p);
}

test('entre dos: se turnan pista y puertas, y la final se cierra a la vez', async ({ browser }) => {
  test.setTimeout(120000);
  mkdirSync(OUT, { recursive: true });
  const ca = await browser.newContext({ viewport: { width: 1280, height: 720 } }),
    cb = await browser.newContext({ viewport: { width: 1280, height: 720 } }),
    a = await ca.newPage(),
    b = await cb.newPage(),
    beat = watch(a);
  try {
    await enter(a, 'Ana');
    await a.getByTestId('room-code').click();
    const code = `${await a.getByTestId('city-room-code').innerText()} ${await a.getByTestId('invite-token').innerText()}`;
    await a
      .getByRole('dialog', { name: 'Invitación privada' })
      .getByRole('button', { name: '×' })
      .click({ force: true });
    await enter(b, 'Luz', code);
    await expect(a.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
    await a.getByTestId('quest-journal').click();
    await a.getByTestId('route-duo').click();
    await round(a, 'espera');
    await expect(b.getByTestId('duo-invite')).toBeVisible();
    await b.screenshot({ path: `${OUT}/duo-0-invitacion.png` });
    await b.getByTestId('duo-accept').click();
    await round(a, 0);
    await round(b, 0);
    const seed = Number(beat.last.split('.')[0]);
    expect(seed).toBeGreaterThan(0);
    // Cada quien ve solo su mitad.
    await expect(a.getByTestId('duo-clue')).toHaveCount(1);
    await expect(b.getByTestId('duo-clue')).toHaveCount(0);
    await walkTo(a, 'doors', 'session-2');
    await press(a);
    await expect(a.getByTestId('duo-card')).toContainText('solo las ve tu pareja');
    await expect(a.getByTestId('duo-card').locator('dl')).toHaveCount(0);
    const first = makeRound(seed, 0).clues[0].door,
      wrong = first === 3 ? 2 : 3;
    await close(b, wrong);
    await expect(b.getByTestId('duo-card')).toContainText('Esa no era');
    await round(b, 0);
    await expect(a.getByTestId('duo-panel')).toContainText('Tu pareja está viendo');
    await a.screenshot({ path: `${OUT}/duo-1-pista.png` });
    await b.screenshot({ path: `${OUT}/duo-2-puertas.png` });
    await close(b, first);
    await round(a, 1);
    await round(b, 1);
    await expect(b.getByTestId('duo-clue')).toHaveCount(1);
    await expect(a.getByTestId('duo-clue')).toHaveCount(0);
    await b.getByTestId('duo-words').click();
    await expect(b.getByTestId('duo-clue')).toContainText('además');
    await close(a, makeRound(seed, 1).clues[0].door);
    await round(b, 2);
    await close(b, makeRound(seed, 2).clues[0].door);
    await round(a, 3);
    await round(b, 3);
    const last = makeRound(seed, 3);
    await expect(a.getByTestId('duo-clue')).toContainText('days_open > 20');
    await expect(b.getByTestId('duo-clue')).toContainText("last_used < '12:00'");
    await close(a, last.clues[0].door);
    await expect(a.getByTestId('duo-card')).toContainText('Aguanta');
    await round(a, 3);
    await expect(b.getByTestId('duo-panel')).toContainText('ya sujetó la suya');
    await b.screenshot({ path: `${OUT}/duo-3-final.png` });
    await close(b, last.clues[1].door);
    await round(a, 4);
    await round(b, 4);
    await a.waitForTimeout(500);
    await a.screenshot({ path: `${OUT}/duo-4-fin.png` });
    // Otra ronda arrastra a las dos personas; salir no vuelve a invitar a quien se fue.
    await b.getByTestId('duo-again').click();
    await round(b, 0);
    await round(a, 0);
    await b.getByTestId('duo-leave').click();
    await expect(b.getByTestId('duo-panel')).toHaveCount(0);
    await b.waitForTimeout(2500);
    await expect(b.getByTestId('duo-invite')).toHaveCount(0);
    await expect(a.getByTestId('duo-panel')).toContainText('se alejó', { timeout: 12000 });
    await a.getByTestId('duo-solo').click();
    await expect(a.getByTestId('duo-say')).toContainText('Bit te lee la pista');
  } finally {
    await ca.close();
    await cb.close();
  }
});

test('a solas con Bit, de principio a fin y también en teléfono', async ({ page }) => {
  test.setTimeout(90000);
  await enter(page, 'Sol');
  await page.getByTestId('quest-journal').click();
  await expect(page.getByTestId('route-duo')).toHaveText('Jugar con Bit');
  await page.getByTestId('route-duo').click();
  await round(page, 0);
  const seed = Number(await page.getByTestId('duo-panel').getAttribute('data-seed'));
  for (let n = 0; n < 3; n++) {
    await close(page, makeRound(seed, n).clues[0].door);
    await round(page, n + 1);
  }
  await expect(page.getByTestId('duo-clue')).toHaveCount(2);
  for (const [w, h, name] of [
    [844, 390, 'horizontal'],
    [390, 844, 'vertical'],
    [1280, 720, ''],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(300);
    const box = (await page.getByTestId('duo-panel').boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(w);
    expect(box.y + box.height).toBeLessThan(h * 0.6);
    if (name) await page.screenshot({ path: `${OUT}/duo-movil-${name}.png` });
  }
  for (const c of makeRound(seed, 3).clues) await close(page, c.door);
  await round(page, 4);
  await expect(page.getByTestId('duo-say')).toContainText('Bit no ayudó');
  await page.getByTestId('duo-leave').click();
  await expect(page.getByTestId('duo-panel')).toHaveCount(0);
});

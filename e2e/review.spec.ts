import { test, expect, type Page } from '@playwright/test';
import { DISTRICTS } from '../src/academy/levels';
import type { Task } from '../src/academy/types';
import { openTool } from './gameplay-helpers';
async function enter(page: Page, name: string) {
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill(name);
  await page.getByTestId('create-game').click();
  const code = await page.getByTestId('recovery-code').innerText();
  await page.getByTestId('recovery-dismiss').click({ force: true });
  await page.getByTestId('intro-continue').click({ force: true });
  const d = page.getByRole('dialog', { name: 'Invitación privada' });
  if (await d.count()) await d.getByRole('button', { name: '×' }).click({ force: true });
  await openTool(page, 'open-city');
  return code;
}
async function solve(page: Page, t: Task) {
  if (t.k === 'code') {
    await page.getByTestId('ac-code').fill(t.ref);
    await page.getByTestId('ac-run').click();
  } else if (t.k === 'pick') await page.getByTestId(`ac-option-${t.ok}`).click();
  else if (t.k === 'bug') await page.getByTestId(`ac-line-${t.bad}`).click();
  else if (t.k === 'gap') {
    for (const [i, g] of t.gaps.entries()) await page.getByTestId(`ac-gap-${i}`).fill(String(g[0]));
    await page.getByTestId('ac-run').click();
  } else if (t.k === 'order') {
    for (const i of t.lines.keys()) await page.getByTestId(`ac-piece-${i}`).click();
    await page.getByTestId('ac-run').click();
  } else throw new Error(t.k);
}

test('lo encendido vuelve a repasarse otro día, sin apagar luces ni repetir el mismo día', async ({ page }) => {
  test.setTimeout(90000);
  await page.clock.install();
  await enter(page, 'Repaso');
  await expect(page.getByTestId('ac-review')).toHaveCount(0);
  const [one] = DISTRICTS[0].levels;
  await page.getByTestId('ac-d1').click();
  await page.getByTestId('ac-l1').click();
  for (const t of one.tasks) {
    await expect(page.getByRole('heading', { name: t.task, exact: true })).toBeVisible();
    await solve(page, t);
    await page.getByTestId('ac-next').click();
  }
  await page.getByTestId('ac-back').click();
  await expect(page.getByTestId('ac-count')).toHaveText('1 de 120 luces encendidas');
  await expect(page.getByTestId('ac-review')).toHaveCount(0);
  await page.getByTestId('ac-close').click();
  await page.clock.fastForward('25:00:00');
  await openTool(page, 'open-city');
  const go = page.getByTestId('ac-review');
  await expect(go).toHaveText('Repasar un reto');
  for (const [w, h] of [
    [390, 844],
    [1366, 768],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await go.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `artifacts/academy/repaso-${w}.png` });
    expect(await page.getByTestId('academy').evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  }
  await go.click();
  await expect(page.getByTestId('ac-round')).toHaveText('Repaso 1 de 1');
  await expect(page.locator('.ac-learn')).not.toHaveAttribute('open');
  const shown = await page.locator('.ac-task h3').innerText();
  await solve(
    page,
    one.tasks.find((t) => t.task === shown)!,
  );
  await page.getByTestId('ac-next').click();
  await expect(page.getByTestId('ac-rested')).toBeVisible();
  await expect(page.getByTestId('ac-count')).toHaveText('1 de 120 luces encendidas');
  await expect(page.getByTestId('ac-review')).toHaveCount(0);
});

test('el repaso viaja con la cuenta: lo hecho hoy en un equipo no se pide otra vez en el otro', async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  const code = await enter(page, 'Dos equipos'),
    saved = page.waitForResponse(
      (r) =>
        r.url().endsWith('/api/save') &&
        r.ok() &&
        Boolean((r.request().postDataJSON() as { save?: { review?: object } } | null)?.save?.review) &&
        '1-1' in (r.request().postDataJSON() as { save: { review: object } }).save.review,
    );
  await page.getByTestId('ac-d1').click();
  await page.getByTestId('ac-l1').click();
  for (const t of DISTRICTS[0].levels[0].tasks) {
    await expect(page.getByRole('heading', { name: t.task, exact: true })).toBeVisible();
    await solve(page, t);
    await page.getByTestId('ac-next').click();
  }
  await saved;
  const party = await page.evaluate(
    () => JSON.parse(localStorage.getItem('nullcity-party-v1')!) as { room: string; inviteToken: string },
  );
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 } }),
    b = await phone.newPage();
  try {
    await b.clock.install();
    await b.goto('/?e2e-canvas');
    await b.getByTestId('continue-game').click();
    await b.getByTestId('recovery-input').fill(code);
    await b.getByTestId('recover-account').click();
    await b.getByTestId('recovery-dismiss').click();
    await b.getByTestId('join-invitation').fill(`${party.room} ${party.inviteToken}`);
    await b.getByTestId('join-game').click();
    await b.getByTestId('intro-continue').click({ force: true });
    await openTool(b, 'open-city');
    await expect(b.getByTestId('ac-count')).toHaveText('1 de 120 luces encendidas');
    await expect(b.getByTestId('ac-review')).toHaveCount(0);
    await b.getByTestId('ac-close').click();
    await b.clock.fastForward('25:00:00');
    await openTool(b, 'open-city');
    await expect(b.getByTestId('ac-review')).toHaveText('Repasar un reto');
  } finally {
    await phone.close();
  }
});

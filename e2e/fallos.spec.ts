import { test, expect } from '@playwright/test';
import { FALLOS } from '../src/academy/levels/fallos';
import { openTool } from './gameplay-helpers';

test('fallas reales: las siete lecciones se resuelven de principio a fin', async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill('Fallos');
  await page.getByTestId('create-game').click();
  await page.getByTestId('recovery-dismiss').click({ force: true });
  await page.getByTestId('intro-continue').click({ force: true });
  const d = page.getByRole('dialog', { name: 'Invitación privada' });
  if (await d.count()) await d.getByRole('button', { name: '×' }).click({ force: true });
  await openTool(page, 'open-city');
  await page.getByTestId('ac-fallos').click();
  await page.getByTestId('ac-fault-F1').click();
  for (const lesson of FALLOS) {
    for (const task of lesson.tasks) {
      await expect(page.getByRole('heading', { name: task.task })).toBeVisible();
      if (task.k === 'pick') await page.getByRole('button', { name: task.options[task.ok][0] }).click();
      else if (task.k === 'gap') {
        for (const [i, g] of task.gaps.entries()) await page.getByTestId(`ac-gap-${i}`).fill(String(g[0]));
        await page.getByTestId('ac-gap-0').press('Enter');
      } else if (task.k === 'code' || task.k === 'sql') {
        await page.getByTestId('ac-code').fill(task.ref);
        await page.getByTestId('ac-code').press('Control+Enter');
      }
      await expect(page.getByText(task.win)).toBeVisible();
      await page.screenshot({ path: `artifacts/fallos/${lesson.id}.png` });
      // El botón de avanzar toma el foco al resolver.
      await page.keyboard.press('Enter');
    }
  }
  await expect(page.getByTestId('ac-faults')).toContainText('7 de 7 reparadas');
  await page.setViewportSize({ width: 360, height: 740 });
  await page.screenshot({ path: 'artifacts/fallos/lista-360.png' });
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('ac-go')).toBeVisible();
  expect(errors).toEqual([]);
});

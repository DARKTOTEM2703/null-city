import type { Page } from '@playwright/test';
import { traceAnswers } from '../src/academy/judge';
import type { Task } from '../src/academy/types';

/** Resuelve un reto por la interfaz, con la respuesta de referencia. */
export async function solve(page: Page, t: Task) {
  const run = page.getByTestId('ac-run');
  if (t.k === 'code' || t.k === 'sql' || t.k === 'web') {
    await page.getByTestId('ac-code').fill(t.ref);
    await run.click();
  } else if (t.k === 'gap') {
    for (const [i, g] of t.gaps.entries()) await page.getByTestId(`ac-gap-${i}`).fill(String(g[0]));
    await run.click();
  } else if (t.k === 'trace') {
    for (const [i, a] of traceAnswers(t).entries()) await page.getByTestId(`ac-trace-${i}`).fill(a);
    await run.click();
  } else if (t.k === 'pick') await page.getByTestId(`ac-option-${t.ok}`).click();
  else if (t.k === 'bug') await page.getByTestId(`ac-line-${t.bad}`).click();
  else if (t.k === 'order') {
    for (const i of t.lines.keys()) await page.getByTestId(`ac-piece-${i}`).click();
    await run.click();
  } else
    for (const s of t.steps) {
      await page.getByTestId('ac-term').fill(s.sample);
      await page.getByTestId('ac-term').press('Enter');
    }
}

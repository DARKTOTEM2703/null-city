import { expect, type Page } from '@playwright/test';

export async function walkToInteraction(
  page: Page,
  name: 'nova' | 'terminal',
  box: { minX: number; maxX: number; minY: number; maxY: number },
) {
  const game = page.locator('.game');
  for (let attempt = 0; attempt < 50; attempt++) {
    if ((await game.getAttribute('data-nearby-interaction')) === name) return;
    const [x, y] = ((await game.getAttribute('data-player-position')) || '275,320').split(',').map(Number);
    const key =
      x < box.minX
        ? 'ArrowRight'
        : x > box.maxX
          ? 'ArrowLeft'
          : y < box.minY
            ? 'ArrowDown'
            : y > box.maxY
              ? 'ArrowUp'
              : '';
    if (!key) break;
    await page.keyboard.down(key);
    await page.waitForTimeout(50);
    await page.keyboard.up(key);
    await page.waitForTimeout(25);
  }
  await expect(game).toHaveAttribute('data-nearby-interaction', name, { timeout: 2000 });
}

/** Las herramientas ya no están en la barra: viven en el escritorio, accesible también desde Pausa. */
export async function openTool(
  page: Page,
  id:
    | 'open-notebook'
    | 'open-city'
    | 'open-terminal'
    | 'open-voice'
    | 'open-workspace'
    | 'open-map'
    | 'open-inventory'
    | 'open-productivity'
    | 'fullscreen',
) {
  await page.getByTestId('pause-game').click();
  await page.getByTestId('open-desk').click();
  if (['open-terminal', 'open-voice', 'open-workspace', 'open-productivity'].includes(id))
    await page.getByTestId('open-extras').click();
  await page.getByTestId(id).click();
}

/** La reparación de la calle se abre desde la ruta (Misión). Para cerrarla basta pulsar Misión otra vez. */
export async function openStreetMission(page: Page) {
  await page.getByTestId('quest-journal').click();
  await page.getByTestId('route-street').click();
}

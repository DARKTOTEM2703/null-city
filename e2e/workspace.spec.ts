import { openTool } from './gameplay-helpers';
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

async function dismissWelcome(page: Page) {
  await expect(page.getByTestId('cinematic-intro')).toBeVisible();
  const recovery = page.getByTestId('recovery-dialog');
  if (await recovery.count()) await page.getByTestId('recovery-dismiss').click({ force: true });
  await page.getByTestId('intro-continue').click({ force: true });
}
async function enter(page: Page, name: string) {
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill(name);
  await page.getByTestId('create-game').click();
  await dismissWelcome(page);
}

test('NULL//WORKSPACE keeps personal tasks private and shared tasks read-only for the partner', async ({ browser }) => {
  const a = await browser.newContext({ viewport: { width: 1280, height: 800 } }),
    b = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const owner = await a.newPage(),
    partner = await b.newPage();
  try {
    await enter(owner, 'Workspace Owner');
    await owner.getByTestId('room-code').click();
    const room = await owner.getByTestId('city-room-code').innerText(),
      invite = await owner.getByTestId('invite-token').innerText();
    await owner
      .getByRole('dialog', { name: 'Invitación privada' })
      .getByRole('button', { name: '×' })
      .click({ force: true });
    await partner.goto('/?e2e-canvas');
    await partner.getByTestId('join-game-menu').click();
    await partner.getByTestId('player-name').fill('Workspace Partner');
    await partner.getByTestId('join-invitation').fill(`${room} ${invite}`);
    await partner.getByTestId('join-game').click();
    await dismissWelcome(partner);
    await openTool(owner, 'open-workspace');
    await owner.getByRole('button', { name: '＋ NUEVA TAREA' }).click();
    await owner.getByRole('textbox', { name: 'Tarea' }).fill('Revisar el PR del relé');
    await owner.getByLabel('Detalle').fill('Comprobar permisos y pruebas.');
    await owner.getByLabel('Visibilidad').selectOption('shared');
    await owner.getByRole('button', { name: 'GUARDAR TAREA' }).click();
    await expect(owner.getByRole('heading', { name: 'Revisar el PR del relé' })).toBeVisible();
    await owner.getByRole('button', { name: '＋ NUEVA TAREA' }).click();
    await owner.getByRole('textbox', { name: 'Tarea' }).fill('Duda privada de Java');
    await owner.getByLabel('Visibilidad').selectOption('private');
    await owner.getByRole('button', { name: 'GUARDAR TAREA' }).click();
    await expect(owner.getByRole('heading', { name: 'Duda privada de Java' })).toBeVisible();
    await openTool(partner, 'open-workspace');
    await expect(partner.getByRole('heading', { name: 'Revisar el PR del relé' })).toBeVisible();
    await expect(partner.getByRole('heading', { name: 'Duda privada de Java' })).toHaveCount(0);
    await expect(partner.getByText('Compartida por tu pareja · solo lectura')).toBeVisible();
    mkdirSync('artifacts/workspace', { recursive: true });
    await partner.screenshot({ path: 'artifacts/workspace/shared-board-partner-readonly.png' });
    await owner.getByLabel('Estado de Revisar el PR del relé').selectOption('doing');
    await expect(owner.getByLabel('Estado de Revisar el PR del relé')).toHaveValue('doing');
    await owner.getByRole('button', { name: 'Cerrar espacio de trabajo' }).click();
    await openTool(owner, 'open-workspace');
    await expect(owner.getByRole('heading', { name: 'Revisar el PR del relé' })).toBeVisible();
    await expect(owner.getByRole('heading', { name: 'Duda privada de Java' })).toBeVisible();
  } finally {
    await a.close();
    await b.close();
  }
});

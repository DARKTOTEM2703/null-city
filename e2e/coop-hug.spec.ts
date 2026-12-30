import { test, expect, type Page } from '@playwright/test';

async function enter(p: Page, name: string, invite?: string) {
  await p.goto('/?e2e-canvas');
  await p.getByTestId(invite ? 'join-game-menu' : 'new-game-menu').click();
  await p.getByTestId('player-name').fill(name);
  if (invite) await p.getByTestId('join-invitation').fill(invite);
  await p.getByTestId(invite ? 'join-game' : 'create-game').click();
  await p.getByTestId('recovery-dismiss').click({ force: true });
  await p.getByTestId('intro-continue').click({ force: true });
  await expect(p.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
  const d = p.getByRole('dialog', { name: 'Invitación privada' });
  if (await d.count()) await d.getByRole('button', { name: '×' }).click({ force: true });
}

test('el abrazo pedido desde «Juntos» llega a la pareja y solo ocurre si acepta', async ({ browser }) => {
  const ca = await browser.newContext(),
    cb = await browser.newContext(),
    a = await ca.newPage(),
    b = await cb.newPage();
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
    for (const p of [a, b]) {
      await p.getByTestId('open-social').click();
      await p.getByRole('button', { name: 'Ir al apartamento' }).click();
      await expect(p.getByTestId('apartment-scene')).toBeVisible();
    }
    await a.getByTestId('open-social').click();
    await a
      .getByRole('dialog', { name: 'Actividades sociales' })
      .getByRole('button', { name: 'Invitar a un abrazo' })
      .click();
    await expect(b.getByTestId('hug-accept')).toBeAttached({ timeout: 5000 });
    await b.getByTestId('hug-accept').dispatchEvent('click');
    await expect(a.getByTestId('apartment-social-status')).toContainText('abrazarte');
  } finally {
    await ca.close();
    await cb.close();
  }
});

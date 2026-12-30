import { test, expect, type Browser, type Page } from '@playwright/test';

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

/** Ana crea la partida y Luz entra con su invitación; ambas empiezan en el apartamento. */
async function pair(browser: Browser) {
  const ca = await browser.newContext(),
    cb = await browser.newContext(),
    a = await ca.newPage(),
    b = await cb.newPage();
  await enter(a, 'Ana');
  await a.getByTestId('room-code').click();
  const code = `${await a.getByTestId('city-room-code').innerText()} ${await a.getByTestId('invite-token').innerText()}`;
  await a.getByRole('dialog', { name: 'Invitación privada' }).getByRole('button', { name: '×' }).click({ force: true });
  await enter(b, 'Luz', code);
  await expect(a.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
  const close = async () => {
    await ca.close();
    await cb.close();
  };
  return { a, b, close };
}

const together = async (p: Page) => {
  await p.getByTestId('open-social').click();
  return p.getByRole('dialog', { name: 'Actividades sociales' });
};
const goHome = async (p: Page) => {
  await (await together(p)).getByRole('button', { name: 'Ir al apartamento' }).click();
  await expect(p.getByTestId('apartment-scene')).toBeVisible();
};
const goOut = async (p: Page) => {
  await p.getByTestId('leave-apartment').click();
  await expect(p.getByTestId('apartment-scene')).toHaveCount(0);
};
const invite = async (p: Page) => (await together(p)).getByRole('button', { name: 'Invitar a un abrazo' }).click();
const banner = (p: Page) => p.getByTestId('hug-banner');

test('en el apartamento el abrazo pedido desde «Juntos» se ve y solo ocurre si acepta', async ({ browser }) => {
  const { a, b, close } = await pair(browser);
  try {
    for (const p of [a, b]) await goHome(p);
    await invite(a);
    await expect(banner(a)).toContainText('Invitación enviada');
    await b.getByTestId('hug-accept').click();
    for (const p of [a, b]) await expect(banner(p)).toContainText('Se dieron un abrazo');
    await expect(a.getByTestId('apartment-scene')).toHaveAttribute('data-home-social-pose', 'hug');
  } finally {
    await close();
  }
});

test('en la calle el abrazo se puede aceptar o declinar y no se ofrece lo que ahí no se ve', async ({ browser }) => {
  const { a, b, close } = await pair(browser);
  try {
    for (const p of [a, b]) await goOut(p);
    const menu = await together(a);
    await expect(menu.getByRole('button', { name: 'Invitar a un abrazo' })).toBeVisible();
    for (const name of ['Sentarse juntos', 'Bailar', 'Estudiar en pareja'])
      await expect(menu.getByRole('button', { name })).toHaveCount(0);
    await menu.getByRole('button', { name: 'Invitar a un abrazo' }).click();
    await expect(banner(a)).toContainText('Invitación enviada');
    await b.getByTestId('hug-accept').click();
    for (const p of [a, b]) await expect(banner(p)).toContainText('Se dieron un abrazo');

    await invite(a);
    await b.getByTestId('hug-decline').click();
    await expect(banner(a)).toContainText('declinada');
  } finally {
    await close();
  }
});

test('la invitación llega a quien está en la calle y sigue pendiente al entrar a casa', async ({ browser }) => {
  const { a, b, close } = await pair(browser);
  try {
    await goOut(b);
    await invite(a);
    await expect(b.getByTestId('hug-accept')).toBeVisible();
    await goHome(b);
    await b.getByTestId('hug-accept').click();
    await expect(banner(a)).toContainText('Se dieron un abrazo');
  } finally {
    await close();
  }
});

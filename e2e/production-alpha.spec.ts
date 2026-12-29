import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const inviteA = process.env.NULLCITY_ALPHA_INVITE_A || 'local-alpha-invite-a-not-a-real-secret-2026';
test.skip(
  process.env.NULLCITY_RUN_PRODUCTION_ALPHA_E2E !== 'YES',
  'requires APP_ENV=production and fresh local one-use invite slots',
);

async function finishWelcome(page: Page) {
  await expect(page.getByTestId('boot-welcome')).toBeVisible();
  for (let step = 0; step < 4; step++) await page.getByTestId('welcome-next').click();
  await expect(page.getByTestId('boot-welcome')).toHaveCount(0);
}

test('APP_ENV production: dos invitaciones, reinicio, recuperación y tercer alta denegada', async ({ browser }) => {
  test.setTimeout(process.env.NULLCITY_PROLONGED_TEST === 'YES' ? 480000 : 120000);
  const ownerContext = await browser.newContext(),
    guestContext = await browser.newContext(),
    thirdContext = await browser.newContext();
  const owner = await ownerContext.newPage(),
    guest = await guestContext.newPage(),
    third = await thirdContext.newPage();
  try {
    await owner.goto('/?e2e-canvas');
    await owner.getByTestId('new-game-menu').click();
    await owner.getByTestId('player-name').fill('Alpha One');
    await owner.getByTestId('signup-code').fill(inviteA);
    await owner.getByTestId('create-game').click();
    await expect(owner.getByTestId('recovery-dialog')).toBeVisible();
    const ownerRecovery = await owner.getByTestId('recovery-code').innerText();
    await owner.getByTestId('recovery-dismiss').click();
    await expect(owner.getByTestId('cinematic-intro')).toBeVisible();
    await owner.getByTestId('intro-continue').click();
    await finishWelcome(owner);
    const room = await owner.getByTestId('room-code').innerText();
    const invite = await owner.getByTestId('invite-token').innerText();

    await guest.goto('/?e2e-canvas');
    await guest.getByTestId('join-game-menu').click();
    await guest.getByTestId('player-name').fill('Alpha Two');
    await guest.getByTestId('join-invitation').fill(`${room} ${invite}`);
    await guest.getByTestId('join-game').click();
    await expect(guest.getByTestId('recovery-dialog')).toBeVisible();
    await expect(guest.getByTestId('recovery-code')).toHaveText(/^[a-f0-9]{64}$/);
    await guest.getByTestId('recovery-dismiss').click();
    await expect(guest.getByTestId('cinematic-intro')).toBeVisible();
    await guest.getByTestId('intro-continue').click();
    await finishWelcome(guest);
    await expect(owner.getByTestId('peer-status')).toContainText('COMPAÑERO CONECTADO');
    await expect(guest.getByTestId('peer-status')).toContainText('COMPAÑERO CONECTADO');
    const beforePosition = await guest.locator('.game').getAttribute('data-peer-position');
    await owner.locator('.game canvas').click();
    await owner.keyboard.down('ArrowRight');
    await owner.waitForTimeout(700);
    await owner.keyboard.up('ArrowRight');
    await expect
      .poll(() => guest.locator('.game').getAttribute('data-peer-position'), { timeout: 5000 })
      .not.toBe(beforePosition);
    await owner.getByRole('button', { name: 'ACTIVAR RELÉ' }).click();
    await expect(owner.getByTestId('relay-event-count')).toContainText('1');
    await guest.getByRole('button', { name: 'ACTIVAR RELÉ' }).click();
    await expect(guest.getByTestId('relay-event-count')).toContainText('2');

    const restartContainer = process.env.NULLCITY_TEST_RESTART_CONTAINER;
    if (restartContainer) {
      execFileSync('docker', ['restart', '--time', '1', restartContainer], { stdio: 'pipe' });
      await expect(owner.locator('.connection')).toContainText('SERVIDOR CONECTADO', { timeout: 30000 });
      await expect(guest.locator('.connection')).toContainText('SERVIDOR CONECTADO', { timeout: 30000 });
      await expect(owner.getByTestId('room-code')).toHaveText(room);
      await expect(guest.getByTestId('room-code')).toHaveText(room);
      await expect(owner.getByTestId('peer-status')).toContainText('COMPAÑERO CONECTADO', { timeout: 30000 });
      await expect(guest.getByTestId('peer-status')).toContainText('COMPAÑERO CONECTADO', { timeout: 30000 });
    }
    if (process.env.NULLCITY_PROLONGED_TEST === 'YES') {
      await owner.waitForTimeout(300000);
      await expect(owner.locator('.connection')).toContainText('SERVIDOR CONECTADO');
      await expect(guest.locator('.connection')).toContainText('SERVIDOR CONECTADO');
      await expect(owner.getByTestId('peer-status')).toContainText('COMPAÑERO CONECTADO');
      await expect(guest.getByTestId('peer-status')).toContainText('COMPAÑERO CONECTADO');
    }

    await owner.evaluate(() => localStorage.removeItem('nullcity-auth-v1'));
    await owner.reload();
    await owner.getByTestId('continue-game').click();
    await owner.getByTestId('recovery-input').fill(ownerRecovery);
    await owner.getByTestId('recover-account').click();
    await expect(owner.getByTestId('recovery-dialog')).toBeVisible();
    const rotatedRecovery = await owner.getByTestId('recovery-code').innerText();
    expect(rotatedRecovery).not.toBe(ownerRecovery);
    await owner.getByTestId('recovery-dismiss').click();
    await owner.getByTestId('continue-game').click();
    await expect(owner.getByTestId('room-code')).toHaveText(room);
    await expect(owner.getByTestId('peer-status')).toContainText('COMPAÑERO CONECTADO', { timeout: 30000 });
    await owner.getByRole('button', { name: 'LABORATORIOS' }).click();
    await expect(owner.getByRole('heading', { name: /Data Vault/ })).toBeVisible();
    await owner.getByRole('tab', { name: 'Modo libre' }).click();
    await owner.getByRole('button', { name: /EJECUTAR CONSULTA/ }).click();
    await expect(owner.locator('.sql-output')).toContainText('Teclado neon');
    await owner.getByRole('button', { name: 'VOLVER AL JUEGO' }).click();
    const manualEditor = owner.getByLabel('Editor de práctica manual');
    await manualEditor.scrollIntoViewIfNeeded();
    for (let step = 0; step < 12; step++) await owner.getByRole('button', { name: 'OTRO RETO →' }).click();
    await manualEditor.fill('function sumar(a, b) { return a + b; }\nconst resultado = sumar(2, 3);');
    await owner.getByRole('button', { name: 'VALIDAR MI INTENTO' }).click();
    await expect(owner.locator('.training-output')).toContainText(
      'Ejecución deshabilitada en producción por la política CSP',
    );

    await third.goto('/?e2e-canvas');
    await third.getByTestId('new-game-menu').click();
    await third.getByTestId('player-name').fill('Unauthorized Third');
    await third.getByTestId('signup-code').fill(inviteA);
    await third.getByTestId('create-game').click();
    await expect(third.getByTestId('lobby-error')).toContainText('invitación', { timeout: 10000 });
    await expect(third.getByTestId('room-code')).toHaveCount(0);
  } finally {
    await ownerContext.close();
    await guestContext.close();
    await thirdContext.close();
  }
});

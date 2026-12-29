import { mkdirSync } from 'node:fs';
import { test, expect } from '@playwright/test';

test('el menú ilustrado y las pantallas de acceso se leen como una aventura', async ({ page }) => {
  mkdirSync('artifacts/title', { recursive: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?e2e-canvas');
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Menú principal' })).toBeVisible();
  await page.screenshot({ path: 'artifacts/title/main-menu-1440x900.png' });
  await page.getByTestId('new-game-menu').click();
  await expect(page.getByTestId('auth-create')).toBeVisible();
  await expect(page.getByTestId('avatar-goth')).toBeVisible();
  await expect(page.getByTestId('avatar-cyberpunk')).toBeVisible();
  await page.screenshot({ path: 'artifacts/title/new-game-1440x900.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'artifacts/title/new-game-mobile-390x844.png' });
  await page.getByTestId('auth-back').click();
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await page.getByTestId('join-game-menu').click();
  await expect(page.getByTestId('auth-join')).toBeVisible();
  await expect(page.getByTestId('join-invitation')).toBeVisible();
  const room = 'AA1440',
    token = 'a'.repeat(64);
  await page.getByTestId('join-invitation').fill(`${room} ${token}`);
  await expect(page.getByTestId('join-invitation-ready')).toContainText(`sala ${room}`);
  await expect(page.getByTestId('signup-code')).toHaveCount(0);
  await expect(page.getByTestId('join-game')).toContainText('CREAR CUENTA Y ENTRAR');
  await page.screenshot({ path: 'artifacts/title/join-invitation-ready-390x844.png' });
  const authScroll = await page.locator('.auth-screen').evaluate((element) => ({
    overflow: getComputedStyle(element).overflowY,
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
  }));
  expect(authScroll.overflow).toBe('auto');
  expect(authScroll.scrollHeight).toBeGreaterThan(authScroll.clientHeight);
  await page.getByTestId('join-game').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('join-game')).toBeEnabled();
  await page.getByRole('button', { name: 'Cambiar o volver a pegar el enlace' }).click();
  await page.getByTestId('join-invitation').fill(`${room} token-incompleto`);
  await expect(page.getByTestId('join-invitation-ready')).toHaveCount(0);
  await expect(page.getByTestId('join-game')).toBeDisabled();
});

test('crear una partida muestra una invitación completa y fácil de compartir', async ({ page }) => {
  const room = 'AA1440',
    token = 'b'.repeat(64);
  await page.route('**/api/users', (route) =>
    route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ id: 'owner-test', sessionToken: 'session-test', recoveryCode: 'c'.repeat(64) }),
    }),
  );
  await page.route('**/api/rooms', (route) =>
    route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ room, token }) }),
  );
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('create-game').click();
  await page.getByTestId('recovery-dismiss').click({ force: true });
  await page.getByTestId('intro-continue').click({ force: true });
  const dialog = page.getByRole('dialog', { name: 'Invitación privada' });
  await expect(dialog).toBeVisible();
  const link = await dialog.getByTestId('invite-share-text').inputValue();
  expect(link).toContain(`#join=${encodeURIComponent(`${room} ${token}`)}`);
  await expect(dialog.getByText('Invita a tu pareja')).toBeVisible();
  await dialog.getByTestId('copy-party-invite').click();
  await expect(dialog.getByRole('status')).toContainText(/Invitación copiada|No se pudo copiar automáticamente/);
  await page.screenshot({ path: 'artifacts/title/party-invitation-modal.png' });
});

test('abrir el link de pareja completa la invitación sin teclear sala ni token', async ({ page }) => {
  const room = 'AA1440',
    token = 'd'.repeat(64);
  await page.goto(`/#join=${encodeURIComponent(`${room} ${token}`)}`);
  await expect(page.getByTestId('auth-join')).toBeVisible();
  await expect(page.getByTestId('join-invitation-ready')).toContainText(`sala ${room}`);
  await expect(page.getByTestId('join-game')).toBeEnabled();
});

test('explica cuando la invitación de registro no puede autorizar el alta', async ({ page }) => {
  await page.route('**/api/users', (route) => route.fulfill({ status: 403, body: 'signup denied' }));
  await page.goto(`/#join=${encodeURIComponent(`AA1440 ${'e'.repeat(64)}`)}`);
  await expect(page.getByTestId('signup-code')).toHaveCount(0);
  await page.getByTestId('join-game').click();
  await expect(page.getByTestId('lobby-error')).toContainText('invitación de sala');
});

test('una invitación completa autoriza el alta de la pareja y entra en la sala', async ({ page }) => {
  const room = 'AA1440',
    token = 'f'.repeat(64);
  let payload: any;
  let joinedRoute = false;
  await page.route('**/api/users', async (route) => {
    payload = route.request().postDataJSON();
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({
        id: 'partner-test',
        name: 'Vane',
        sessionToken: 'partner-session',
        recoveryCode: 'g'.repeat(64),
        room,
        roleSlot: 'guest',
      }),
    });
  });
  await page.route('**/api/rooms/join', (route) => {
    joinedRoute = true;
    return route.fulfill({ status: 500, body: 'should not run' });
  });
  await page.goto(`/#join=${encodeURIComponent(`${room} ${token}`)}`);
  await page.getByTestId('player-name').fill('Vane');
  await expect(page.getByTestId('signup-code')).toHaveCount(0);
  await page.getByTestId('join-game').click();
  await expect(page.getByTestId('recovery-dialog')).toBeVisible();
  expect(payload).toEqual({ name: 'Vane', room, inviteToken: token });
  expect(joinedRoute).toBe(false);
  await expect(page.getByTestId('apartment-scene')).toBeVisible();
  await expect(page.getByTestId('peer-status')).toContainText(/PAREJA/);
});

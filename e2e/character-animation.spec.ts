import { openStreetMission } from './gameplay-helpers';
import { mkdirSync } from 'node:fs';
import { test, expect, type BrowserContext, type Page } from '@playwright/test';

const videoDir = 'artifacts/animations/raw';

async function setupNew(page: Page, name: string, avatar: 'goth' | 'cyberpunk') {
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill(name);
  await page.getByTestId(avatar === 'goth' ? 'avatar-goth' : 'avatar-cyberpunk').click();
  await page.getByTestId('create-game').click();
  await page.getByTestId('recovery-dismiss').click({ force: true });
  await page.getByTestId('intro-continue').click({ force: true });
  await openStreetMission(page);
}

async function moveAndCheck(local: Page, remote: Page, key: string, facing: string, avatar: 'goth' | 'cyberpunk') {
  const localScene = local.locator('.game');
  const remoteScene = remote.locator('.game');
  await local.locator('.game canvas').click();
  await local.keyboard.down(key);
  await expect(localScene).toHaveAttribute('data-player-facing', facing, { timeout: 3000 });
  await expect(localScene).toHaveAttribute('data-player-animation', `${avatar}-walk-${facing}`, { timeout: 3000 });
  await expect(remoteScene).toHaveAttribute('data-peer-facing', facing, { timeout: 5000 });
  await expect(remoteScene).toHaveAttribute('data-peer-animation', `${avatar}-walk-${facing}`, { timeout: 3000 });
  const localFrames: string[] = [],
    remoteFrames: string[] = [];
  for (let sample = 0; sample < 8; sample++) {
    localFrames.push((await localScene.getAttribute('data-player-frame')) || '');
    remoteFrames.push((await remoteScene.getAttribute('data-peer-frame')) || '');
    await local.waitForTimeout(80);
  }
  expect(new Set(localFrames.filter(Boolean)).size, `local ${facing} frames: ${localFrames.join(',')}`).toBeGreaterThan(
    1,
  );
  expect(
    new Set(remoteFrames.filter(Boolean)).size,
    `remote ${facing} frames: ${remoteFrames.join(',')}`,
  ).toBeGreaterThan(1);
  await local.waitForTimeout(320);
  await local.keyboard.up(key);
  await expect(localScene).toHaveAttribute('data-player-animation', `${avatar}-idle-${facing}`, { timeout: 3000 });
}

async function moveHomeAndCheck(local: Page, remote: Page, key: string, facing: string, avatar: 'goth' | 'cyberpunk') {
  const localScene = local.getByTestId('apartment-scene');
  const remoteScene = remote.getByTestId('apartment-scene');
  await localScene.click();
  await local.keyboard.down(key);
  await expect(localScene).toHaveAttribute('data-home-local-facing', facing, { timeout: 3000 });
  await expect(localScene).toHaveAttribute('data-home-local-animation', `${avatar}-walk-${facing}`, { timeout: 3000 });
  await expect(remoteScene).toHaveAttribute('data-home-peer-facing', facing, { timeout: 5000 });
  await expect(remoteScene).toHaveAttribute('data-home-peer-animation', `${avatar}-walk-${facing}`, { timeout: 3000 });
  const localFrames: string[] = [],
    remoteFrames: string[] = [];
  for (let sample = 0; sample < 8; sample++) {
    localFrames.push((await localScene.getAttribute('data-home-local-frame')) || '');
    remoteFrames.push((await remoteScene.getAttribute('data-home-peer-frame')) || '');
    await local.waitForTimeout(80);
  }
  expect(new Set(localFrames.filter(Boolean)).size).toBeGreaterThan(1);
  expect(new Set(remoteFrames.filter(Boolean)).size).toBeGreaterThan(1);
  await local.waitForTimeout(320);
  await local.keyboard.up(key);
  await expect(localScene).toHaveAttribute('data-home-local-animation', `${avatar}-idle-${facing}`, { timeout: 3000 });
}

test('dos protagonistas recorren los cuatro ciclos en ambos clientes; graba la sesión', async ({ browser }) => {
  test.setTimeout(90000);
  mkdirSync(videoDir, { recursive: true });
  const options = {
    viewport: { width: 900, height: 600 },
    recordVideo: { dir: videoDir, size: { width: 900, height: 600 } },
  };
  const firstContext: BrowserContext = await browser.newContext(options);
  const secondContext: BrowserContext = await browser.newContext(options);
  const first = await firstContext.newPage();
  const second = await secondContext.newPage();
  const firstVideo = first.video();
  const secondVideo = second.video();
  try {
    await setupNew(first, 'Animación gótica', 'goth');
    await first.getByTestId('room-code').click();
    const room = await first.getByTestId('city-room-code').innerText();
    const invite = await first.getByTestId('invite-token').innerText();
    await first
      .getByRole('dialog', { name: 'Invitación privada' })
      .getByRole('button', { name: '×' })
      .click({ force: true });

    await second.goto('/?e2e-canvas');
    await second.getByTestId('join-game-menu').click();
    await second.getByTestId('player-name').fill('Animación cyberpunk');
    await second.getByTestId('avatar-cyberpunk').click();
    await second.getByTestId('join-invitation').fill(`${room} ${invite}`);
    await second.getByTestId('join-game').click();
    await second.getByTestId('recovery-dismiss').click({ force: true });
    await second.getByTestId('intro-continue').click({ force: true });
    await openStreetMission(second);
    await expect(first.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
    await expect(first.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });

    await first.getByTestId('adventure-wake').click();
    await second.getByTestId('adventure-wake').click();
    await first.getByTestId('quest-journal').click();
    await second.getByTestId('quest-journal').click();
    const compactReview =
      '.rpg-header,.rpg-breadcrumb,.hud-quest-pill,.scene-label,.scene-bottom,.adventure-flow,.orientation-tip,.rpg-party-share{display:none!important}.rpg-main{padding:0!important;margin:0!important}.rpg-play-layout{display:block!important;gap:0!important}.rpg-world{border:0!important;border-radius:0!important;box-shadow:none!important}.rpg-canvas .game{height:100vh!important;aspect-ratio:auto!important;min-height:0!important}';
    await first.addStyleTag({ content: compactReview });
    await second.addStyleTag({ content: compactReview });
    await first.locator('.game canvas').click();
    await second.locator('.game canvas').click();
    await first.waitForTimeout(500);
    await second.waitForTimeout(500);

    // Move both sprites clear of the left quest HUD so the recorded review shows their whole bodies.
    await first.keyboard.down('d');
    await first.waitForTimeout(1400);
    await first.keyboard.up('d');
    await second.keyboard.down('d');
    await second.waitForTimeout(1400);
    await second.keyboard.up('d');
    await expect(first.locator('.game')).toHaveAttribute('data-peer-facing', 'right');

    // La calle mide ~140 px de alto: subir al borde para tener recorrido en el tramo «abajo».
    await first.keyboard.down('w');
    await first.waitForTimeout(1400);
    await first.keyboard.up('w');
    for (const [key, facing] of [
      ['s', 'down'],
      ['w', 'up'],
      ['a', 'left'],
      ['d', 'right'],
    ]) {
      await moveAndCheck(first, second, key, facing, 'goth');
    }
    await second.keyboard.down('w');
    await second.waitForTimeout(1400);
    await second.keyboard.up('w');
    for (const [key, facing] of [
      ['s', 'down'],
      ['w', 'up'],
      ['a', 'left'],
      ['d', 'right'],
    ]) {
      await moveAndCheck(second, first, key, facing, 'cyberpunk');
    }
    await first.waitForTimeout(500);
    await first.screenshot({ path: 'artifacts/animations/two-characters-city.png' });
    await second.screenshot({ path: 'artifacts/animations/partner-view-city.png' });

    await first.getByTestId('open-social').click();
    await first
      .getByRole('dialog', { name: 'Actividades sociales' })
      .getByRole('button', { name: 'Ir al apartamento' })
      .click();
    await expect(first.getByTestId('apartment-scene')).toBeVisible();
    await second.getByTestId('open-social').click();
    await second
      .getByRole('dialog', { name: 'Actividades sociales' })
      .getByRole('button', { name: 'Ir al apartamento' })
      .click();
    await expect(second.getByTestId('apartment-scene')).toBeVisible();
    const reviewCss = `${compactReview}.apartment-labels,.apartment-dialogue,.apartment-onboarding,.apartment-controls-hint,.apartment-context-prompt{display:none!important}`;
    await first.addStyleTag({ content: reviewCss });
    await second.addStyleTag({ content: reviewCss });
    await first.waitForTimeout(500);
    await first.getByTestId('apartment-scene').click();
    await first.keyboard.down('d');
    await first.waitForTimeout(900);
    await first.keyboard.up('d');
    await second.getByTestId('apartment-scene').click();
    await second.keyboard.down('d');
    await second.waitForTimeout(900);
    await second.keyboard.up('d');
    for (const [key, facing] of [
      ['s', 'down'],
      ['w', 'up'],
      ['a', 'left'],
      ['d', 'right'],
    ]) {
      await moveHomeAndCheck(first, second, key, facing, 'goth');
    }
    for (const [key, facing] of [
      ['s', 'down'],
      ['w', 'up'],
      ['a', 'left'],
      ['d', 'right'],
    ]) {
      await moveHomeAndCheck(second, first, key, facing, 'cyberpunk');
    }
    await first.screenshot({ path: 'artifacts/animations/two-characters-apartment.png' });
  } finally {
    await firstContext.close();
    await secondContext.close();
    if (firstVideo) await firstVideo.saveAs('artifacts/animations/goth-local-and-remote.webm');
    if (secondVideo) await secondVideo.saveAs('artifacts/animations/cyberpunk-local-and-remote.webm');
  }
});

import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { walkToInteraction, openStreetMission } from './gameplay-helpers';

async function enter(page: any, name: string) {
  await page.goto('/?e2e-canvas');
  await page.getByTestId(name === 'Ada' ? 'new-game-menu' : 'join-game-menu').click();
  await page.getByTestId('player-name').fill(name);
  await page.getByTestId(name === 'Ada' ? 'avatar-goth' : 'avatar-cyberpunk').click();
}

test('el generador de Boot Sequence requiere diagnóstico, operación y revisión de ambas personas', async ({
  browser,
}) => {
  test.setTimeout(60000);
  const a = await browser.newContext({ viewport: { width: 1360, height: 900 } }),
    b = await browser.newContext({ viewport: { width: 1360, height: 900 } });
  const first = await a.newPage(),
    second = await b.newPage();
  try {
    await enter(first, 'Ada');
    await first.getByTestId('create-game').click();
    await first.getByTestId('recovery-dismiss').click();
    await first.getByTestId('intro-continue').click();
    await openStreetMission(first);
    await first.getByTestId('room-code').click();
    const room = await first.getByTestId('city-room-code').innerText(),
      invite = await first.getByTestId('invite-token').innerText();
    await first
      .getByRole('dialog', { name: 'Invitación privada' })
      .getByRole('button', { name: '×' })
      .click({ force: true });
    await expect(first.getByRole('dialog', { name: 'Invitación privada' })).toHaveCount(0);
    await enter(second, 'Grace');
    await second.getByTestId('join-invitation').fill(`${room} ${invite}`);
    await second.getByTestId('join-game').click();
    await second.getByTestId('recovery-dismiss').click();
    await second.getByTestId('intro-continue').click();
    await openStreetMission(second);
    await expect(first.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
    await expect(second.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
    await expect(first.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
    await expect(second.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
    await first.getByTestId('adventure-wake').click();
    await second.getByTestId('adventure-wake').click();
    await expect(first.locator('.game')).toHaveAttribute('data-peer-position', '350,320');
    await expect(second.locator('.game')).toHaveAttribute('data-peer-position', '275,320');
    await first.getByTestId('quest-journal').click();
    await second.getByTestId('quest-journal').click();
    await first.locator('.game canvas').click();
    await walkToInteraction(first, 'terminal', { minX: 75, maxX: 140, minY: 225, maxY: 300 });
    await first.keyboard.down('e');
    await first.waitForTimeout(180);
    await first.keyboard.up('e');
    await expect(first.getByTestId('generator-puzzle')).toBeVisible();
    await expect(second.getByTestId('generator-puzzle')).toBeVisible();
    await expect(first.locator('.game')).toHaveAttribute(
      'data-nova-dialogue',
      'El terminal conserva una firma borrada a las 02:17.',
    );
    await expect(second.locator('.game')).toHaveAttribute(
      'data-nova-dialogue',
      'El terminal conserva una firma borrada a las 02:17.',
    );
    await expect(first.getByTestId('generator-clue')).toContainText('línea roja');
    await expect(second.getByTestId('generator-clue')).toHaveCount(0);
    await expect(first.getByTestId('adventure-flow')).toHaveAttribute('data-step', 'generator');
    await expect(first.getByTestId('adventure-flow')).toContainText('GENERATOR · GUARDADO');
    await first.reload();
    await expect(first.locator('.connection')).toContainText('CONECTADO', { timeout: 15000 });
    await openStreetMission(first);
    await expect(first.getByTestId('adventure-flow')).toHaveAttribute('data-step', 'generator');
    await expect(first.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 15000 });
    await second.getByTestId('generator-switch-0').click();
    await second.getByTestId('generator-switch-2').click();
    await second.getByTestId('generator-plan-send').click();
    await expect(first.getByTestId('generator-partner-plan')).toContainText('L1:ON · L2:OFF · L3:ON');
    mkdirSync('artifacts/multiplayer', { recursive: true });
    await first.screenshot({ path: 'artifacts/multiplayer/generator-owner.png' });
    await second.screenshot({ path: 'artifacts/multiplayer/generator-operator.png' });
    await first.getByTestId('generator-review').click();
    await second.getByTestId('generator-run').click();
    await expect(first.getByTestId('robot-puzzle')).toBeVisible();
    await expect(second.getByTestId('robot-puzzle')).toBeVisible();
    await second.getByTestId('robot-command-F').click();
    await second.getByTestId('robot-command-R').click();
    await second.getByTestId('robot-command-F').click();
    await second.getByTestId('robot-command-F').click();
    await second.getByRole('button', { name: /ENVIAR PARA REVISIÓN/ }).click();
    await expect(first.getByTestId('partner-program')).toContainText('FRFF');
    await first.getByTestId('robot-review').click();
    await second.getByTestId('robot-run').click();
    await expect(first.getByTestId('adventure-flow')).toBeHidden();
    await expect(second.getByTestId('adventure-flow')).toBeHidden();
    await expect(first.locator('.game')).toHaveAttribute('data-robot-at-relay', 'true', { timeout: 6000 });
    await expect(second.locator('.game')).toHaveAttribute('data-robot-at-relay', 'true', { timeout: 6000 });
    mkdirSync('artifacts/multiplayer', { recursive: true });
    await first.screenshot({ path: 'artifacts/multiplayer/robot-reached-relay.png' });
    await first.evaluate(() => {
      const socket = (window as any).__nullCitySocket as WebSocket | undefined;
      if (!socket) throw new Error('authenticated game socket not available');
      socket.close(4000, 'local reconnect acceptance');
    });
    await expect(first.locator('.connection')).toContainText('CONECTADO', { timeout: 12000 });
    await expect(first.getByTestId('adventure-flow')).toBeHidden();
    await expect(first.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA', { timeout: 12000 });
    await openStreetMission(first);
    await expect(first.getByTestId('open-java-lesson')).toBeVisible();
  } finally {
    await a.close();
    await b.close();
  }
});

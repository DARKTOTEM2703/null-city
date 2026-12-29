import { mkdirSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { walkToInteraction, openTool, openStreetMission } from './gameplay-helpers';

async function createSession(page: import('@playwright/test').Page) {
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill('Voice learner');
  await page.getByTestId('create-game').click();
  const recovery = page.getByTestId('recovery-dialog');
  await expect(recovery).toBeVisible({ timeout: 10000 });
  await recovery.getByTestId('recovery-dismiss').click();
  await expect(page.getByTestId('cinematic-intro')).toBeVisible();
  await page.getByTestId('intro-continue').click();
  await expect(page.getByTestId('pause-game')).toBeVisible();
}

test('NULL//VOICE abre desde el mundo y productividad; respuesta escrita, guía y nota privada', async ({ page }) => {
  await createSession(page);
  await openTool(page, 'open-voice');
  await expect(page.getByTestId('voice-academy')).toBeVisible();
  await page.getByRole('button', { name: /Café Lúmen A1/ }).click();
  await expect(page.getByText('What drink would you like?')).toBeVisible();
  mkdirSync('artifacts/voice', { recursive: true });
  await page.screenshot({ path: 'artifacts/voice/cafe-a1-desktop.png' });
  await page.getByTestId('voice-answer').fill('A coffee, please. Could I also have some water?');
  await page.getByTestId('voice-check').click();
  await expect(page.getByTestId('voice-feedback')).toContainText('El pedido se entiende');
  await page.getByTestId('voice-save-note').click();
  await expect(page.locator('.voice-message')).toContainText('bitácora privada');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'artifacts/voice/cafe-a1-mobile.png' });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByTestId('voice-close').click();
  await openTool(page, 'open-voice');
  await page.getByRole('button', { name: /Café Lúmen A1/ }).click();
  await expect(page.getByText('Hello! What drink would you like?')).toBeVisible();
  await page.getByTestId('voice-close').click();
  await openTool(page, 'open-notebook');
  await expect(page.getByText('Café Lúmen: práctica')).toHaveCount(2);
  await page.getByRole('button', { name: 'Cerrar bitácora' }).click();
  await openTool(page, 'open-productivity');
  await expect(page.getByTestId('productivity-screen')).toBeVisible();
  await expect(page.locator('.game canvas')).toHaveCount(0);
  await page.getByRole('button', { name: /NULL\/\/VOICE/ }).click();
  await expect(page.getByTestId('voice-academy')).toBeVisible();
  await expect(page.getByLabel('Nivel de inglés')).toHaveValue('A1');
  await page.getByLabel('Nivel de inglés').selectOption('A2');
  await page.getByTestId('voice-close').click();
  await page.getByRole('button', { name: /NULL\/\/VOICE/ }).click();
  await expect(page.getByLabel('Nivel de inglés')).toHaveValue('A2');
});

test('interactuar con Nova abre la conversación de inglés desde el escenario', async ({ page }) => {
  await createSession(page);
  await page.getByRole('dialog', { name: 'Invitación privada' }).getByRole('button', { name: '×' }).click();
  await openStreetMission(page);
  await page.getByTestId('adventure-wake').click();
  await page.getByTestId('quest-journal').click();
  await walkToInteraction(page, 'nova', { minX: 390, maxX: 420, minY: 300, maxY: 340 });
  await page.keyboard.down('e');
  await page.waitForTimeout(160);
  await page.keyboard.up('e');
  await expect(page.getByTestId('voice-academy')).toBeVisible();
  await expect(page.getByText('What’s your name?')).toBeVisible();
  await page.getByTestId('voice-close').click();
  await openStreetMission(page);
  await expect(page.getByTestId('nova-branch-dialogue')).toBeVisible();
});

test('la entrada por voz requiere consentimiento y deja editable la transcripción', async ({ page }) => {
  await page.addInitScript(() => {
    class FakeRecognition {
      lang = '';
      continuous = false;
      interimResults = false;
      onresult: any = null;
      onerror: any = null;
      onend: any = null;
      start() {
        this.onresult?.({ results: [[{ transcript: 'Hi, my name is Alex.' }]] });
        this.onend?.();
      }
      stop() {
        this.onend?.();
      }
    }
    (window as any).SpeechRecognition = FakeRecognition;
  });
  await createSession(page);
  await openTool(page, 'open-voice');
  await page.getByTestId('voice-mic').click();
  await expect(page.locator('.voice-message')).toContainText('acepta primero');
  await page.locator('.voice-consent input').check();
  await page.getByTestId('voice-mic').click();
  await expect(page.getByTestId('voice-answer')).toHaveValue('Hi, my name is Alex.');
  await expect(page.locator('.voice-message')).toContainText('Transcripción editable');
});

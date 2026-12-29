import { openTool } from './gameplay-helpers';
import { test, expect } from '@playwright/test';

async function enterGame(page: import('@playwright/test').Page, name: string, canvas = true) {
  await page.goto(canvas ? '/?e2e-canvas' : '/?free-roam');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill(name);
  await page.getByTestId('create-game').click();
  await expect(page.getByTestId('cinematic-intro')).toBeVisible();
  if (await page.getByTestId('recovery-dialog').count()) await page.getByTestId('recovery-dismiss').click();
  await page.getByTestId('intro-continue').click();
}

test('RPG inmersivo, nota privada/compartida, preferencias y dos contextos', async ({ browser }, testInfo) => {
  test.setTimeout(120000);
  const a = await browser.newContext({ viewport: { width: 1280, height: 720 } }),
    b = await browser.newContext({ viewport: { width: 1920, height: 1080 } }),
    pa = await a.newPage(),
    pb = await b.newPage();
  try {
    await enterGame(pa, 'Raven');
    await expect(pa.locator('.rpg-app')).toBeVisible();
    await expect(pa.locator('.rpg-hud')).toBeVisible();
    await expect(pa.getByTestId('apartment-scene')).toBeVisible();
    await pa.keyboard.press('b');
    await expect(pa.getByRole('dialog', { name: 'Bitácora personal' })).toBeVisible();
    await pa.getByRole('button', { name: /Cerrar bitácora/ }).click();
    await pa.keyboard.press('j');
    await pa.getByTestId('route-street').click();
    await expect(pa.getByTestId('adventure-flow')).toBeVisible();
    await pa.getByTestId('quest-journal').click();
    await pa.getByTestId('room-code').click();
    const room = await pa.getByTestId('city-room-code').innerText(),
      invite = await pa.getByTestId('invite-token').innerText();
    await pa.getByRole('dialog', { name: 'Invitación privada' }).getByRole('button', { name: '×' }).click();
    await pb.goto('/?e2e-canvas');
    await pb.getByTestId('join-game-menu').click();
    await pb.getByTestId('player-name').fill('Vesper');
    await pb.getByTestId('join-invitation').fill(`${room} ${invite}`);
    await pb.getByTestId('join-game').click();
    await expect(pb.getByTestId('cinematic-intro')).toBeVisible();
    if (await pb.getByTestId('recovery-dialog').count()) await pb.getByTestId('recovery-dismiss').click();
    await pb.getByTestId('intro-continue').click();
    await expect(pa.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA');
    await expect(pb.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA');
    await openTool(pa, 'fullscreen');
    await expect.poll(() => pa.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
    await pa.screenshot({ path: 'artifacts/multiplayer/rpg-fullscreen.png', fullPage: false, animations: 'disabled' });
    await openTool(pa, 'fullscreen');
    await expect.poll(() => pa.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
    await openTool(pa, 'open-notebook');
    await pa.getByLabel('Título del apunte').fill('Mi concepto privado');
    await pa.getByLabel('Contenido del apunte').fill('Una variable guarda un dato con nombre.');
    await pa.getByRole('button', { name: 'GUARDAR AHORA' }).click();
    await expect(pa.getByText('Mi concepto privado')).toBeVisible();
    await pa.getByRole('button', { name: /Cerrar bitácora/ }).click();
    await pa.reload();
    await expect(pa.locator('.rpg-app')).toBeVisible();
    await openTool(pa, 'open-notebook');
    await expect(pa.getByText('Mi concepto privado')).toBeVisible();
    await pa.screenshot({
      path: 'artifacts/multiplayer/rpg-notebook-private.png',
      fullPage: true,
      animations: 'disabled',
    });
    await openTool(pb, 'open-notebook');
    await expect(pb.getByText('Mi concepto privado')).toHaveCount(0, { timeout: 1500 });
    await pb.getByRole('button', { name: /Cerrar bitácora/ }).click();
    await pa.getByText('Mi concepto privado').click();
    await pa.getByLabel('Visibilidad del apunte').selectOption('shared');
    await pa.getByRole('button', { name: 'GUARDAR AHORA' }).click();
    await expect(pb.getByTestId('pause-game')).toBeVisible();
    await openTool(pb, 'open-notebook');
    await expect(pb.getByText('Mi concepto privado')).toBeVisible();
    await pa.getByRole('button', { name: /Cerrar bitácora/ }).click();
    await pa.getByTestId('open-settings').click();
    const savedPrefs = pa.waitForResponse(
      (response) => response.url().includes('/api/preferences') && response.request().method() === 'PUT',
    );
    await pa.getByLabel('Calidad').selectOption('medium');
    await savedPrefs;
    await expect(pa.getByLabel('Límite de cuadros').locator('option[value="165"]')).toHaveCount(1);
    await expect(pa.getByLabel('Límite de cuadros').locator('option[value="240"]')).toHaveCount(1);
    await pa.getByLabel('Renderizador').selectOption('canvas');
    let fpsSaved = pa.waitForResponse(
      (response) => response.url().includes('/api/preferences') && response.request().method() === 'PUT',
    );
    await pa.getByLabel('Límite de cuadros').selectOption('165');
    await fpsSaved;
    fpsSaved = pa.waitForResponse(
      (response) => response.url().includes('/api/preferences') && response.request().method() === 'PUT',
    );
    await pa.getByLabel('Límite de cuadros').selectOption('240');
    await fpsSaved;
    fpsSaved = pa.waitForResponse(
      (response) => response.url().includes('/api/preferences') && response.request().method() === 'PUT',
    );
    await pa.getByLabel('Límite de cuadros').selectOption('144');
    await fpsSaved;
    await pa.getByLabel('Mostrar FPS y latencia (F3)').check();
    await expect(pa.getByText('Preferencias guardadas')).toBeVisible();
    await pa.screenshot({
      path: 'artifacts/multiplayer/rpg-settings-1280x720.png',
      fullPage: true,
      animations: 'disabled',
    });
    await pa.keyboard.press('Escape');
    await expect(pa.getByRole('dialog', { name: 'Configuración del juego' })).toHaveCount(0, { timeout: 1000 });
    await expect
      .poll(() => pa.locator('.apartment-phaser canvas').evaluate((canvas: HTMLCanvasElement) => canvas.width))
      .toBe(675);
    await expect(pa.getByTestId('performance-overlay')).toContainText(/FPS \d+/);
    await expect(pa.getByTestId('performance-overlay')).toContainText('1% low');
    await expect(pa.getByTestId('performance-overlay')).toHaveAttribute('data-renderer', 'Canvas');
    await expect(pa.getByTestId('performance-overlay')).toHaveAttribute('data-limit', '144');
    await expect.poll(async () => pa.getByTestId('performance-overlay').innerText()).toMatch(/RTT \d+ ms/);
    const diagText = await pa.getByTestId('performance-overlay').innerText();
    console.info(`Canvas E2E sample at 1280x720: ${diagText.replaceAll('\n', ' | ')}`);
    await testInfo.attach('canvas-performance-sample.txt', { body: diagText, contentType: 'text/plain' });
    await pa.screenshot({
      path: 'artifacts/multiplayer/rpg-performance-canvas.png',
      fullPage: false,
      animations: 'disabled',
    });
    await pa.setViewportSize({ width: 1920, height: 1080 });
    await openTool(pa, 'open-map');
    await pa.screenshot({
      path: 'artifacts/multiplayer/rpg-minimap-1920x1080.png',
      fullPage: true,
      animations: 'disabled',
    });
    await expect(pa.locator('.rpg-hud')).toBeVisible();
    await pa.getByRole('dialog', { name: 'Mapa' }).getByRole('button', { name: 'Cerrar' }).click();
    await pa.getByTestId('pause-game').click();
    await expect(pa.getByRole('dialog', { name: 'Juego en pausa' })).toContainText(/TU PAREJA SIGUE EN LA PARTIDA/i);
    await expect(pb.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA');
    await pa.getByRole('dialog', { name: 'Juego en pausa' }).getByRole('button', { name: 'VOLVER A JUGAR' }).click();
  } finally {
    await a.close();
    await b.close();
  }
});

test('Gamepad API simulado: detección, stick analógico y acción rápida', async ({ page }) => {
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = {
      id: 'Xbox controller (simulated)',
      index: 0,
      mapping: 'standard',
      connected: true,
      axes: [0, 0, 0, 0],
      buttons,
      timestamp: 0,
      hand: '',
      hapticActuators: [],
      vibrationActuator: null,
    };
    (window as any).__nullCityPad = pad;
    Object.defineProperty(Navigator.prototype, 'getGamepads', {
      configurable: true,
      value: () => [(window as any).__nullCityPad],
    });
  });
  await enterGame(page, 'Controller Test');
  await page.waitForTimeout(1400);
  await page.getByTestId('open-settings').click();
  await expect(page.getByText(/Mando: conectado/)).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByTestId('leave-apartment').click();
  await expect(page.locator('.game')).toBeVisible();
  const before = await page.locator('.game').getAttribute('data-player-position');
  await page.evaluate(() => {
    (window as any).__nullCityPad.axes[0] = 0.9;
  });
  await page.waitForTimeout(550);
  await page.evaluate(() => {
    (window as any).__nullCityPad.axes[0] = 0;
  });
  await expect.poll(() => page.locator('.game').getAttribute('data-player-position')).not.toBe(before);
  await page.evaluate(() => {
    (window as any).__nullCityPad.buttons[3].pressed = true;
  });
  await expect(page.getByRole('dialog', { name: 'Bitácora personal' })).toBeVisible();
  await page.evaluate(() => {
    (window as any).__nullCityPad.buttons[3].pressed = false;
  });
  await page.getByRole('button', { name: 'Cerrar bitácora' }).click();
});

test('Phaser.AUTO usa el renderizador disponible y muestra diagnóstico local', async ({ page }, testInfo) => {
  test.setTimeout(60000);
  page.on('websocket', (ws) => {
    if (ws.url().endsWith('/ws')) {
      ws.on('framesent', (frame) => {
        if (typeof frame.payload === 'string' && frame.payload.includes('"type":"ping"'))
          console.info('Diagnostic ping frame sent');
      });
      ws.on('framereceived', (frame) => {
        if (typeof frame.payload === 'string' && frame.payload.includes('"type":"pong"'))
          console.info('Diagnostic pong frame received');
      });
    }
  });
  await enterGame(page, 'Auto Renderer', false);
  await page.getByTestId('open-settings').click();
  await page.getByLabel('Mostrar FPS y latencia (F3)').check();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('performance-overlay')).toContainText(/FPS \d+/);
  await expect(page.getByTestId('performance-overlay')).toContainText('1% low');
  await expect(page.getByTestId('performance-overlay')).toHaveAttribute('data-limit', '0');
  await expect(page.getByTestId('performance-overlay')).toHaveAttribute('data-renderer', /WebGL|Canvas/);
  await expect.poll(async () => page.getByTestId('performance-overlay').innerText()).toMatch(/RTT \d+ ms/);
  const sample = await page.getByTestId('performance-overlay').innerText();
  const rendererInfo = await page.locator('.game canvas').evaluate((canvas: HTMLCanvasElement) => {
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return 'Canvas 2D';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'WebGL renderer information unavailable';
  });
  console.info(`AUTO E2E sample at 1280x720: ${sample.replaceAll('\n', ' | ')} · browser renderer ${rendererInfo}`);
  await testInfo.attach('auto-render-performance-1280x720.txt', {
    body: `${sample}\nBrowser renderer: ${rendererInfo}`,
    contentType: 'text/plain',
  });
  await page.screenshot({
    path: 'artifacts/multiplayer/rpg-performance-auto-1280x720.png',
    fullPage: false,
    animations: 'disabled',
  });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.waitForTimeout(1200);
  await expect.poll(async () => page.getByTestId('performance-overlay').innerText()).toMatch(/FPS \d+/);
  const sample1080 = await page.getByTestId('performance-overlay').innerText();
  console.info(`AUTO E2E sample at 1920x1080: ${sample1080.replaceAll('\n', ' | ')}`);
  await testInfo.attach('auto-render-performance-1920x1080.txt', { body: sample1080, contentType: 'text/plain' });
  await page.screenshot({
    path: 'artifacts/multiplayer/rpg-performance-auto-1920x1080.png',
    fullPage: false,
    animations: 'disabled',
  });
});

test('Phaser.AUTO conserva el juego cuando WebGL no está disponible', async ({ page }) => {
  await page.addInitScript(() => {
    const native = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type: string, ...args: any[]) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
      return native.call(this, type as any, ...(args as any));
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await enterGame(page, 'Canvas Fallback', false);
  await page.getByTestId('leave-apartment').click();
  await expect(page.locator('.game')).toBeVisible();
  await page.getByTestId('open-settings').click();
  await page.getByLabel('Mostrar FPS y latencia (F3)').check();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('performance-overlay')).toHaveAttribute('data-renderer', 'Canvas');
  await expect(page.getByTestId('performance-overlay')).toContainText(/FPS/);
});

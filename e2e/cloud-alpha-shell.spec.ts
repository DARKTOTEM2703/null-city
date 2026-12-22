import {expect, test} from '@playwright/test';

test('@cloud Cloud Run alpha serves the game to two independent browser contexts and keeps signup gated', async ({browser, request}) => {
  const firstContext = await browser.newContext();
  const secondContext = await browser.newContext();
  const first = await firstContext.newPage();
  const second = await secondContext.newPage();
  try {
    const health = await request.get('/health/db');
    expect(health.ok()).toBeTruthy();
    expect(await health.json()).toMatchObject({database: 'connected'});

    for (const [page, name] of [[first, 'Alpha UI One'], [second, 'Alpha UI Two']] as const) {
      const response = await page.goto('/');
      expect(response?.status()).toBe(200);
      await expect(page.getByTestId('title-screen')).toBeVisible();
      await page.getByTestId('new-game-menu').click();
      await expect(page.getByTestId('player-name')).toBeVisible();
      await expect(page.getByTestId('create-game')).toBeVisible();
      await expect(page.getByTestId('join-game')).toBeDisabled();
      await page.getByTestId('player-name').fill(name);
      await page.getByTestId('signup-code').fill('not-a-real-alpha-invite');
      await page.getByTestId('create-game').click();
      await expect(page.getByTestId('lobby-error')).toContainText('invitación');
      await expect(page.getByTestId('room-code')).toHaveCount(0);
    }
  } finally {
    await firstContext.close();
    await secondContext.close();
  }
});

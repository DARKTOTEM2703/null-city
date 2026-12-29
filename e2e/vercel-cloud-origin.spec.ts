import { test, expect } from '@playwright/test';

const backend = 'https://null-city-fgb3wcbcda-uc.a.run.app';

test('@cloud Vercel publica el shell y permite API/WSS únicamente hacia Cloud Run', async ({
  page,
  request,
  baseURL,
}) => {
  test.setTimeout(20000);
  const shell = await page.goto('/');
  expect(shell?.status()).toBe(200);
  await expect(page.getByTestId('title-screen')).toBeVisible();
  expect(await page.locator('meta[property="og:image"]').getAttribute('content')).toBe(
    'https://null-city-tau.vercel.app/og-nullcity-v2.jpg',
  );
  expect(await page.locator('meta[name="twitter:card"]').getAttribute('content')).toBe('summary_large_image');
  const preview = await request.get('https://null-city-tau.vercel.app/og-nullcity-v2.jpg');
  expect(preview.status()).toBe(200);
  expect(preview.headers()['content-type']).toContain('image/jpeg');
  expect(preview.headers()['cache-control']).toContain('immutable');
  const script = await page.locator('script[type="module"][src]').first().getAttribute('src');
  expect(script).toMatch(/^\/assets\/.*-[\w-]+\.js$/);
  const asset = await request.get(new URL(script!, String(baseURL)).toString());
  expect(asset.status()).toBe(200);
  expect(asset.headers()['cache-control']).toContain('immutable');
  const protectedAPI = await page.evaluate(async (origin) => {
    const response = await fetch(`${origin}/api/workspace/tasks`);
    return response.status;
  }, backend);
  expect(protectedAPI).toBe(401);
  const websocket = await page.evaluate(
    (origin) =>
      new Promise<string>((resolve) => {
        const socket = new WebSocket(`${origin.replace(/^https:/, 'wss:')}/ws`);
        const timer = window.setTimeout(() => {
          socket.close();
          resolve('timeout');
        }, 4000);
        socket.onopen = () => {
          window.clearTimeout(timer);
          socket.close(1000, 'origin smoke complete');
          resolve('opened');
        };
        socket.onerror = () => {
          window.clearTimeout(timer);
          resolve('error');
        };
      }),
    backend,
  );
  expect(websocket).toBe('opened');
});

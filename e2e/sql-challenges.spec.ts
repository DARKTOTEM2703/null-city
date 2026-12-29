import { openTool } from './gameplay-helpers';
import { expect, test } from '@playwright/test';

const solutions: Record<string, string> = {
  '1 · Agotados': 'SELECT name FROM products WHERE stock = 0 ORDER BY name',
  '2 · Lo más caro': 'SELECT name, price_cents FROM products ORDER BY price_cents DESC LIMIT 3',
  '3 · Conteo por categoría': 'SELECT category, COUNT(*) AS total FROM products GROUP BY category ORDER BY category',
  '4 · Valor de inventario':
    'SELECT category, SUM(stock * price_cents) AS valor FROM products GROUP BY category HAVING SUM(stock * price_cents) > 100000 ORDER BY category',
  '5 · Pedidos con nombre':
    'SELECT o.id, p.name, o.quantity FROM orders o JOIN products p ON p.id = o.product_id ORDER BY o.id',
  '6 · Nunca pedidos':
    'SELECT p.name FROM products p LEFT JOIN orders o ON o.product_id = p.id WHERE o.id IS NULL ORDER BY p.name',
};

test('los seis retos SQL se resuelven desde la UI con PGlite real', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill('SQL learner');
  await page.getByTestId('create-game').click();
  const recovery = page.getByTestId('recovery-dialog');
  await expect(recovery).toBeVisible({ timeout: 10000 });
  await recovery.getByTestId('recovery-dismiss').click();
  await expect(page.getByTestId('cinematic-intro')).toBeVisible();
  await page.getByTestId('intro-continue').click();
  await openTool(page, 'open-terminal');
  await expect(page.getByRole('heading', { name: /Data Vault/ })).toBeVisible();
  const editor = page.getByLabel('Consulta SQL educativa'),
    verdict = page.locator('.sql-verdict');
  const check = page.getByRole('button', { name: /COMPROBAR/ });
  // Respuesta incorrecta: no marca el reto.
  await editor.fill('SELECT name FROM products');
  await expect(check).toBeEnabled({ timeout: 30000 });
  await check.click();
  await expect(verdict).toHaveClass(/bad/);
  await expect(verdict).toContainText('fila');
  // Escritura rechazada.
  await editor.fill('DROP TABLE products');
  await check.click();
  await expect(verdict).toContainText('solo se permiten consultas SELECT');
  let solved = 0;
  for (const [title, sql] of Object.entries(solutions)) {
    await page.getByRole('tab', { name: title }).click();
    await editor.fill(sql);
    await check.click();
    await expect(verdict).toHaveClass(/ok/, { timeout: 15000 });
    await expect(verdict).toContainText('Correcto');
    solved++;
    await expect(page.getByRole('tab', { name: `✓ ${title}` })).toBeVisible();
  }
  expect(solved).toBe(6);
  await expect(page.getByText('Resueltos: 6/6')).toBeVisible();
  // La práctica queda local y no escribe progreso de dominio.
  const stored = await page.evaluate(() =>
    Object.entries(localStorage)
      .filter(([k]) => k.startsWith('nullcity:sql-practice:'))
      .map(([, v]) => JSON.parse(v)),
  );
  expect(stored[0]).toHaveLength(6);
});

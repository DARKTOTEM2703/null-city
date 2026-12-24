import { expect, it } from 'vitest';
import campaign from '../content/campaign.json';
import { SECURITY_ROUTE } from './route';

it('la ruta de ciberseguridad solo anuncia temas que ya están en el catálogo y no se presenta como jugable', () => {
  const catalog = JSON.stringify(campaign);
  for (const s of SECURITY_ROUTE.stops) expect(catalog, s.id).toContain(s.owasp);
  expect(new Set(SECURITY_ROUTE.stops.map((s) => s.id)).size).toBe(6);
  expect(SECURITY_ROUTE.ready).toBe(false);
});

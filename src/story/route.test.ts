import { expect, it } from 'vitest';
import campaign from '../content/campaign.json';
import { STOPS } from '../security/stops';
import { SECURITY_ROUTE } from './route';

it('la ruta de ciberseguridad solo anuncia temas que ya están en el catálogo y solo abre las paradas listas', () => {
  const catalog = JSON.stringify(campaign);
  for (const s of SECURITY_ROUTE.stops) expect(catalog, s.id).toContain(s.owasp);
  expect(new Set(SECURITY_ROUTE.stops.map((s) => s.id)).size).toBe(6);
  expect(SECURITY_ROUTE.stops.filter((s) => s.ready).map((s) => s.id)).toEqual(STOPS.map((s) => s.id));
  for (const s of SECURITY_ROUTE.stops) expect(Boolean(s.now), s.id).toBe(Boolean(s.ready));
});

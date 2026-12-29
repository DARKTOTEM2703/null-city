import { expect, it, vi } from 'vitest';
import { parseInvitation } from './session';

vi.mock('../api', () => ({ call: vi.fn() }));
const token = 'a1'.repeat(32);
it('la invitación se lee del enlace o del texto, y nada más', () => {
  const ok = { room: 'AB12CD', token };
  expect(parseInvitation(`https://x.app/#join=${encodeURIComponent(`AB12CD ${token}`)}`)).toEqual(ok);
  expect(parseInvitation(`  ab12cd   ${token} `)).toEqual(ok);
  for (const bad of ['', 'AB12CD', `AB12CD ${token} x`, `AB1 ${token}`, 'AB12CD zz', '#join=%E0%A4%A'])
    expect(parseInvitation(bad)).toBeNull();
});

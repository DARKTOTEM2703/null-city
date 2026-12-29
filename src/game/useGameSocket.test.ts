import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class FakeSocket {
  static OPEN = 1;
  static all: FakeSocket[] = [];
  readyState = 1;
  sent: any[] = [];
  closedWith: number | undefined;
  onopen = () => {};
  onmessage = (_: { data: string }) => {};
  onclose = (_: { code: number; reason: string }) => {};
  onerror = () => {};
  constructor(public url: string) {
    FakeSocket.all.push(this);
  }
  send(raw: string) {
    this.sent.push(JSON.parse(raw));
  }
  close(code?: number) {
    this.closedWith = code;
    this.readyState = 3;
  }
  receive(message: object) {
    this.onmessage({ data: JSON.stringify(message) });
  }
}
const party = {
  room: 'ABCD',
  inviteToken: 'inv',
  sessionToken: 'ses',
  playerId: 'yo',
  avatar: 'goth',
  roleSlot: 'owner',
} as const;
const events = () => ({ onStatus: vi.fn(), onPeer: vi.fn(), onAction: vi.fn(), onMessage: vi.fn() });
let open: typeof import('./useGameSocket').openGameSocket;

beforeEach(async () => {
  vi.useFakeTimers();
  FakeSocket.all = [];
  vi.stubGlobal(
    'window',
    Object.assign(globalThis, { location: { protocol: 'http:', host: 'localhost', hostname: 'localhost' } }),
  );
  vi.stubGlobal('WebSocket', FakeSocket);
  ({ openGameSocket: open } = await import('./useGameSocket'));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('conexión de la sala', () => {
  it('se autentica antes de entrar y entrega los mensajes del mundo', () => {
    const e = events();
    open(party, e);
    const s = FakeSocket.all[0];
    s.onopen();
    expect(s.sent.map((m) => m.type)).toEqual(['authenticate', 'join']);
    s.receive({ type: 'joined' });
    expect(e.onStatus).toHaveBeenLastCalledWith('connected');
    s.receive({ type: 'peer-joined', playerId: 'otra' });
    expect(e.onMessage).toHaveBeenCalledTimes(1);
  });
  it.each([4001, 4003])('el cierre %i es definitivo', (code) => {
    const e = events();
    open(party, e);
    FakeSocket.all[0].onclose({ code, reason: '' });
    vi.advanceTimersByTime(60000);
    expect(FakeSocket.all).toHaveLength(1);
    expect(e.onStatus).toHaveBeenLastCalledWith('disconnected');
    expect(e.onAction).toHaveBeenCalledWith('connection-error', 'yo', 'session moved to another device');
  });
  it('una caída normal reconecta con espera', () => {
    const e = events();
    open(party, e);
    FakeSocket.all[0].onclose({ code: 1006, reason: '' });
    expect(e.onStatus).toHaveBeenLastCalledWith('reconnecting');
    vi.advanceTimersByTime(1999);
    expect(FakeSocket.all).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(FakeSocket.all).toHaveLength(2);
  });
  it('un rechazo del servidor cierra con 4003', () => {
    const e = events();
    open(party, e);
    FakeSocket.all[0].receive({ type: 'room-full' });
    expect(FakeSocket.all[0].closedWith).toBe(4003);
    expect(e.onAction).toHaveBeenCalledWith('connection-error', 'yo', 'room-full');
  });
  it('al salir no reconecta', () => {
    const e = events();
    open(party, e).close();
    FakeSocket.all[0].onclose({ code: 1000, reason: '' });
    vi.advanceTimersByTime(60000);
    expect(FakeSocket.all).toHaveLength(1);
  });
});

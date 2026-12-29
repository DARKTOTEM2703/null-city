import { WS_BASE } from '../api';
import { announcePresence, type LinkStatus, type Party } from './sessionTypes';

/** Códigos de cierre definitivos: la sesión pasó a otro dispositivo (4001) o el servidor rechazó la entrada (4003). */
export const CLOSE_REPLACED = 4001;
export const CLOSE_DENIED = 4003;
const CLOSE_HEARTBEAT = 4000,
  PING_EVERY = 3000,
  PONG_TIMEOUT = 12000;
const DENIED = ['unauthorized', 'room-denied', 'room-full'];

export type GameSocketEvents = {
  onStatus: (status: LinkStatus) => void;
  onPeer: (connected: boolean) => void;
  onAction: (action: string, playerId: string, data?: string) => void;
  /** Mensajes del mundo; la conexión, el latido y los rechazos se atienden aquí. */
  onMessage: (message: any) => void;
};
export type GameSocket = {
  isOpen: () => boolean;
  send: (message: object) => void;
  resume: () => void;
  close: () => void;
};

export const reconnectDelay = (retry: number) => Math.min(1000 * 2 ** Math.min(retry, 5), 15000);

/**
 * Abre la conexión de la sala y la mantiene viva. No es un hook de React: vive dentro del
 * mismo efecto que crea la escena de Phaser, para que ambas se abran y cierren juntas.
 */
export function openGameSocket(party: Party, { onStatus, onPeer, onAction, onMessage }: GameSocketEvents): GameSocket {
  let socket: WebSocket | null = null,
    retry = 0,
    stopped = false,
    terminalFailure = false,
    lastPongAt = 0;
  let timer: number | undefined, pingTimer: number | undefined;
  const shared = window as any;
  const isOpen = () => socket?.readyState === WebSocket.OPEN;
  const send = (message: object) => {
    if (isOpen()) socket!.send(JSON.stringify(message));
  };
  const ping = () => send({ type: 'ping', sentAt: performance.now() });
  const heartbeat = () => {
    if (!isOpen()) return;
    if (lastPongAt && performance.now() - lastPongAt > PONG_TIMEOUT) {
      socket!.close(CLOSE_HEARTBEAT, 'heartbeat timeout');
      return;
    }
    ping();
  };
  const connect = () => {
    if (stopped) return;
    onStatus(retry ? 'reconnecting' : 'connecting');
    socket = new WebSocket(`${WS_BASE}/ws`);
    socket.onopen = () => {
      retry = 0;
      lastPongAt = performance.now();
      socket?.send(JSON.stringify({ type: 'authenticate', token: party.sessionToken }));
      socket?.send(
        JSON.stringify({ type: 'join', room: party.room, token: party.inviteToken, character: party.avatar }),
      );
    };
    socket.onmessage = (event) => {
      const m = JSON.parse(event.data);
      if (DENIED.includes(m.type)) {
        terminalFailure = true;
        onStatus('disconnected');
        onAction('connection-error', party.playerId, m.type);
        socket?.close(CLOSE_DENIED, m.type);
      } else if (m.type === 'pong') {
        lastPongAt = performance.now();
        shared.__nullcityDiagnostics = {
          ...shared.__nullcityDiagnostics,
          latencyMs: Math.max(0, performance.now() - Number(m.sentAt || performance.now())),
        };
      } else if (m.type === 'joined') {
        onStatus('connected');
        onPeer(false);
        shared.__nullCitySocket = socket;
        if (pingTimer) clearInterval(pingTimer);
        pingTimer = window.setInterval(heartbeat, PING_EVERY);
        announcePresence();
      } else onMessage(m);
    };
    socket.onclose = (event) => {
      if (shared.__nullCitySocket === socket) shared.__nullCitySocket = null;
      if (pingTimer) clearInterval(pingTimer);
      pingTimer = undefined;
      onPeer(false);
      if (stopped) return;
      if (terminalFailure || event.code === CLOSE_REPLACED || event.code === CLOSE_DENIED) {
        onStatus('disconnected');
        onAction('connection-error', party.playerId, event.reason || 'session moved to another device');
        return;
      }
      retry++;
      onStatus('reconnecting');
      timer = window.setTimeout(connect, reconnectDelay(retry));
    };
    socket.onerror = () => socket?.close();
  };
  connect();
  return {
    isOpen,
    send,
    resume: () => {
      if (isOpen()) ping();
      else if (!timer) connect();
    },
    close: () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      if (pingTimer) clearInterval(pingTimer);
      socket?.close();
    },
  };
}

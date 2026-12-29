export type AvatarChoice = 'goth' | 'cyberpunk';
export type Party = {
  room: string;
  inviteToken: string;
  sessionToken: string;
  playerId: string;
  avatar: AvatarChoice;
  roleSlot: 'owner' | 'guest';
};
export type LinkStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

// This module stays outside the Phaser chunk for the lightweight productivity mode.
/** Avisa a la pareja. Devuelve false si ahora no hay conexión. */
export function sendWorldAction(action: string, data?: string): boolean {
  const socket = (window as Window & { __nullCitySocket?: WebSocket }).__nullCitySocket;
  if (socket?.readyState !== WebSocket.OPEN) return false;
  socket.send(JSON.stringify({ type: 'action', action, ...(data ? { data } : {}) }));
  return true;
}

/** Lugar y posición propios. Viajan juntos para que la pareja solo se vea si comparten escena. */
export type PresencePlace = 'home' | 'city' | 'cafe' | 'roof' | 'balcony';
export const presence: { place: PresencePlace; x: number; y: number } = { place: 'home', x: 392, y: 392 };
export function announcePresence() {
  const socket = (window as Window & { __nullCitySocket?: WebSocket }).__nullCitySocket;
  if (socket?.readyState === WebSocket.OPEN)
    socket.send(JSON.stringify({ type: 'move', x: presence.x, y: presence.y, data: presence.place }));
}

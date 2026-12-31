const isLoopback = (hostname: string) =>
  hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]' || hostname === '::1';
function resolveBackendOrigin() {
  const configured = import.meta.env.VITE_BACKEND_ORIGIN?.trim();
  if (!configured)
    return import.meta.env.DEV
      ? `${window.location.protocol === 'https:' ? 'https' : 'http'}://${window.location.hostname}:8080`
      : '';
  let url: URL;
  try {
    url = new URL(configured);
  } catch {
    throw new Error('VITE_BACKEND_ORIGIN debe ser un origen URL válido.');
  }
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash)
    throw new Error('VITE_BACKEND_ORIGIN solo puede contener protocolo, host y puerto.');
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLoopback(url.hostname)))
    throw new Error('El backend público debe usar HTTPS. HTTP solo se permite en loopback local.');
  return url.origin;
}
export const API_BASE = resolveBackendOrigin();
export const WS_BASE = API_BASE
  ? API_BASE.replace(/^https:/, 'wss:').replace(/^http:/, 'ws:')
  : `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}`;

export type CallInit = Omit<RequestInit, 'body' | 'headers'> & {
  /** Lo que se manda; se convierte a JSON. */ json?: unknown;
};
/** La única puerta al servidor: pone la dirección, la sesión y el formato. Cada pantalla decide qué hacer con la respuesta. */
export function call(path: string, token?: string, { json, ...init }: CallInit = {}): Promise<Response> {
  const headers: Record<string, string> = {};
  if (json !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(API_BASE + path, { ...init, headers, body: json === undefined ? undefined : JSON.stringify(json) });
}
/** Para listas y formularios: devuelve el dato o lanza un mensaje que se puede mostrar. «denied»: qué decir si no hay permiso. */
export async function callJson<T>(path: string, token: string, denied: string, init?: CallInit): Promise<T> {
  const res = await call(path, token, init).catch(() => {
    throw new Error('No hay conexión con el juego. No se guardó; inténtalo de nuevo en un momento.');
  });
  if (!res.ok) throw new Error(res.status === 403 ? denied : `No se pudo guardar (${res.status}).`);
  return res.status === 204 ? (undefined as T) : res.json();
}

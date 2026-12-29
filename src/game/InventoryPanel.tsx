import { useCallback, useEffect, useRef, useState } from 'react';
import { call, type CallInit } from '../api';
import { KEEPSAKES, type Keepsake } from '../story/keepsakes';
import { itemViews, toggled, type HomeState } from './homeItems';
import './panels.css';

type Props = {
  room: string;
  token: string;
  keepsakes: Keepsake[];
  /** Avisa a la escena y a la pareja que cambió el hogar. */ onChanged: () => void;
  onEarn: () => void;
  onClose: () => void;
};
/** Lo que llevas: monedas, objetos del hogar y recuerdos de la historia. */
export function InventoryPanel({ room, token, keepsakes, onChanged, onEarn, onClose }: Props) {
  const [home, setHome] = useState<HomeState | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const close = useRef<HTMLButtonElement>(null);
  const load = useCallback(async () => {
    const res = await call(`/api/apartment?room=${encodeURIComponent(room)}`, token);
    if (!res.ok) throw new Error();
    setHome(await res.json());
  }, [token, room]);
  const retry = useCallback(() => {
    setError('');
    load().catch(() => setError('No se pudo abrir tu inventario. Revisa la conexión.'));
  }, [load]);
  useEffect(() => {
    close.current?.focus();
    retry();
  }, [retry]);
  const change = async (path: string, init: CallInit) => {
    setBusy(true);
    setError('');
    try {
      const res = await call(path, token, init);
      // 409: la pareja lo compró antes o cambió el saldo. Se vuelve a leer para mostrar lo real.
      if (!res.ok && res.status !== 409) throw new Error();
      await load();
      onChanged();
    } catch {
      setError('No se pudo guardar el cambio. Inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  };
  const buy = (id: string) => void change('/api/apartment/purchase', { method: 'POST', json: { room, itemId: id } });
  const use = (id: string) => home && void change('/api/apartment', { method: 'PUT', json: toggled(home, id) });
  const items = home ? itemViews(home) : [];
  return (
    <div
      className="desk-shade"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section className="game-panel" role="dialog" aria-modal="true" aria-label="Inventario" data-testid="inventory">
        <header>
          <h2>Lo que llevas</h2>
          <button ref={close} onClick={onClose}>
            Cerrar
          </button>
        </header>
        <h3>
          Para la casa
          {home && (
            <span data-testid="inventory-coins">
              {home.coins} {home.coins === 1 ? 'moneda' : 'monedas'}
            </span>
          )}
        </h3>
        {error && (
          <p role="alert">
            {error} {!home && <button onClick={retry}>Reintentar</button>}
          </p>
        )}
        {!home && !error && <p>Abriendo…</p>}
        <ul>
          {items.map((i) => (
            <li key={i.id} data-testid={`item-${i.id}`}>
              <span>
                <b>{i.name}</b>
                {i.what}
              </span>
              {i.owned ? (
                <button disabled={busy} aria-pressed={i.inUse} onClick={() => use(i.id)}>
                  {i.inUse ? 'Quitar' : 'Poner'}
                </button>
              ) : i.missing ? (
                <em>
                  Cuesta {i.cost}. Te {i.missing === 1 ? 'falta' : 'faltan'} {i.missing}.
                </em>
              ) : (
                <button className="main" disabled={busy} onClick={() => buy(i.id)}>
                  Comprar por {i.cost}
                </button>
              )}
            </li>
          ))}
        </ul>
        {items.some((i) => !i.owned && i.missing) && (
          <p>
            Ganas 20 monedas una vez, al reparar la calle con tu pareja.{' '}
            <button onClick={onEarn}>Reparar la calle</button>
          </p>
        )}
        <h3>
          Recuerdos
          <span>
            {keepsakes.length} de {KEEPSAKES.length}
          </span>
        </h3>
        {keepsakes.length ? (
          <ul>
            {keepsakes.map((k) => (
              <li key={k.mission}>
                <span>
                  <b>{k.name}</b>
                  {k.what}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p>Todavía ninguno. Te quedas con uno al terminar cada misión.</p>
        )}
      </section>
    </div>
  );
}

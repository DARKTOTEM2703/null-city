import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import petSheet from '../assets/nullcity-pet.png';
import { DONE, FINAL, OOPS, encode, makeRound, merge, myClues, myDoors, type Beat, type Game, type Slot } from './duo';
import { COLUMNS, SESSIONS } from './session';
import type { DoorView } from './SessionQuest';
import '../datavault/quest.css';
import './session.css';

type Props = {
  roleSlot: Slot;
  peerConnected: boolean;
  /** Último latido de la pareja, con la hora en que llegó. */
  peer: (Beat & { at: number }) | null;
  onSend: (action: string, data?: string) => void;
  onView: (view: DoorView) => void;
  onSuccess: () => void;
  onDone: () => void;
  zone: MutableRefObject<((name: string) => void) | null>;
};
const BEAT = 2000;
export const AWAY = 7000;
const ALL = SESSIONS.map((s) => s.id);
const deviceOf = (id: number) => SESSIONS.find((s) => s.id === id)!.device;

export function DuoQuest({ roleSlot, peerConnected, peer, onSend, onView, onSuccess, onDone, zone }: Props) {
  const [solo, setSolo] = useState(!peerConnected);
  const [game, setGame] = useState<Game>(() => ({ seed: peerConnected ? 0 : fresh(), round: 0 }));
  const [door, setDoor] = useState(0);
  const [held, setHeld] = useState<number[]>([]);
  const [line, setLine] = useState('');
  const [words, setWords] = useState(false);
  const [flash, setFlash] = useState<number[]>([]);
  const [now, setNow] = useState(Date.now);
  const misses = useRef(0);
  const cheer = useRef(onSuccess);
  cheer.current = onSuccess;
  const together = !solo && peerConnected && peer !== null && now - peer.at < AWAY;
  const { seed, round } = game;
  const playing = seed > 0 && round < DONE;
  const puzzle = useMemo(() => (seed && round < DONE ? makeRound(seed, round) : null), [seed, round]);
  const mine = puzzle ? myDoors(puzzle, round, roleSlot, solo) : [];
  const clues = puzzle ? myClues(puzzle, round, roleSlot, solo) : [];
  const ready = mine.length > 0 && mine.every((id) => held.includes(id));
  const peerHeld = together && peer.seed === seed && peer.round === round && peer.held ? peer.door : 0;

  // Latido: al cambiar algo y cada dos segundos.
  const beat = encode({ seed, round, door: held[0] ?? door, held: !solo && round === FINAL && ready });
  useEffect(() => {
    if (solo) return;
    onSend('duo-state', beat);
    const timer = window.setInterval(() => onSend('duo-state', beat), BEAT);
    return () => clearInterval(timer);
  }, [beat, solo, onSend]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (solo || !peer) return;
    setNow(Date.now());
    setGame((g) => (!g.seed && !peer.seed ? (roleSlot === 'owner' ? { seed: fresh(), round: 0 } : g) : merge(g, peer)));
  }, [peer, solo, roleSlot]);
  // La final se cierra cuando las dos puertas están sujetas.
  useEffect(() => {
    if (playing && round === FINAL && ready && (solo || peerHeld)) setGame((g) => ({ ...g, round: DONE }));
  }, [playing, round, ready, solo, peerHeld]);

  // Ronda nueva: se ve un momento la puerta cerrada y todo vuelve a empezar.
  const before = useRef<{ game: Game; doors: number[] }>({ game, doors: [] });
  useEffect(() => {
    const last = before.current;
    before.current = { game, doors: puzzle?.clues.map((c) => c.door) ?? [] };
    if (last.game.seed === seed && last.game.round === round) return;
    setDoor(0);
    setHeld([]);
    setWords(false);
    setLine('');
    if (last.game.seed !== seed || round <= last.game.round) return setFlash([]);
    cheer.current();
    setFlash(last.doors);
    if (round === DONE) return; // las puertas del final se quedan cerradas
    const timer = window.setTimeout(() => setFlash([]), 1600);
    return () => clearTimeout(timer);
  }, [game, seed, round, puzzle]);

  const closed = useMemo(
    () => [...new Set([...flash, ...held, ...(peerHeld ? [peerHeld] : [])])],
    [flash, held, peerHeld],
  );
  const closing = mine.length && door && !held.includes(door) ? door : 0;
  useEffect(
    () =>
      onView({
        looked: ALL,
        closed,
        lit: null,
        red: [],
        name: deviceOf,
        verb: (id) => (id === closing ? 'Cerrar esta puerta' : 'Mirar esta puerta'),
      }),
    [closed, closing, onView],
  );

  zone.current = (name) => {
    if (!playing || !name.startsWith('session-')) return;
    const id = Number(name.slice(8));
    if (!mine.length) return setLine('Las etiquetas solo las ve tu pareja. Léele la pista.');
    if (held.includes(id)) return setLine('Ya la tienes sujeta.');
    if (id !== door) {
      setDoor(id);
      return setLine('Si es esta, pulsa E otra vez para cerrarla.');
    }
    if (!mine.includes(id)) {
      misses.current += 1;
      return setLine(OOPS[misses.current % OOPS.length]);
    }
    if (round < FINAL) return setGame((g) => ({ ...g, round: g.round + 1 }));
    setHeld((h) => [...h, id]);
    setLine(solo ? 'Sujeta. Falta la otra.' : 'Sujeta. Aguanta mientras tu pareja encuentra la suya.');
  };

  const row = puzzle?.doors.find((d) => d.id === door);
  const seen = together && peer.round === round && peer.door ? SESSIONS.find((s) => s.id === peer.door)?.device : '';
  const say = !seed
    ? 'Esperando a tu pareja. Ya le llegó la invitación.'
    : round === DONE
      ? solo
        ? 'Todas cerradas. Bit dice que ayudó. Bit no ayudó.'
        : 'Las cerraron a la vez. Nadie entra en esta casa sin permiso.'
      : solo
        ? round === FINAL
          ? 'La última: dos puertas a la vez.'
          : 'Bit te lee la pista. Busca la puerta que la cumple.'
        : round === FINAL
          ? 'La última: cada quien tiene la pista de la otra persona.'
          : mine.length
            ? 'Pregúntale a tu pareja qué puerta es. Tú ves las etiquetas.'
            : 'Tú tienes la pista. Léesela a tu pareja, que ve las etiquetas.';

  return (
    <>
      <section
        className="duo-panel"
        aria-label="Ronda de puertas"
        data-testid="duo-panel"
        data-round={seed ? round : 'espera'}
        data-seed={seed}
      >
        <span className="quest-bit" style={{ backgroundImage: `url(${petSheet})` }} aria-hidden="true" />
        <div>
          {playing && (
            <small>
              Ronda {round + 1} de {DONE}
            </small>
          )}
          <p role="status" data-testid="duo-say">
            {say}
          </p>
          {clues.map((c) => (
            <div key={c.sql} className="duo-clue" data-testid="duo-clue">
              <code>{c.sql}</code>
              {words && <span>{c.words}</span>}
            </div>
          ))}
          {playing && !solo && !together && (
            <p className="duo-away">Tu pareja se alejó. Puedes esperar o seguir con Bit.</p>
          )}
          {playing && !solo && together && !mine.length && seen && (
            <p className="duo-away">Tu pareja está viendo: {seen}</p>
          )}
          {playing && round === FINAL && peerHeld > 0 && !ready && (
            <p className="duo-away">Tu pareja ya sujetó la suya. Te espera.</p>
          )}
        </div>
        <footer>
          {clues.length > 0 && (
            <button type="button" data-testid="duo-words" aria-pressed={words} onClick={() => setWords(!words)}>
              {words ? 'Solo la pista' : 'Dímelo en palabras'}
            </button>
          )}
          {round === DONE && (
            <button
              type="button"
              className="duo-go"
              data-testid="duo-again"
              onClick={() => setGame({ seed: seed + 1, round: 0 })}
            >
              Otra ronda
            </button>
          )}
          {round === DONE && (
            <button type="button" data-testid="duo-dance" onClick={() => onSend('dance')}>
              Bailar para celebrar
            </button>
          )}
          {!solo && (!seed || (playing && !together)) && (
            <button
              type="button"
              data-testid="duo-solo"
              onClick={() => {
                setSolo(true);
                if (!seed) setGame({ seed: fresh(), round: 0 });
              }}
            >
              Jugar con Bit
            </button>
          )}
          <button type="button" data-testid="duo-leave" onClick={onDone}>
            Salir
          </button>
        </footer>
      </section>
      {playing && (line || row) && (
        <aside className="quest-card" data-testid="duo-card" aria-live="polite">
          {row && mine.length > 0 && (
            <>
              <strong>{row.device}</strong>
              <dl>
                {COLUMNS.filter((c) => c.code !== 'device').map((c) => (
                  <div key={c.code}>
                    <dt>{c.code}</dt>
                    <dd>{row[c.code]}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
          <p>{line}</p>
        </aside>
      )}
    </>
  );
}
const fresh = () => 1000 + Math.floor(Math.random() * 9000);

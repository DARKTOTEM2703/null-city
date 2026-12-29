import type { Panels } from './usePanels';
import type { World } from './useWorld';

type Props = { panels: Panels; world: World; saving: boolean; onSaveAndExit: () => void };
export function PauseMenu({ panels, world, saving, onSaveAndExit }: Props) {
  /** Cada opción quita la pausa y hace lo suyo. */
  const then = (act: () => void) => () => {
    panels.close('pause');
    act();
  };
  const replay = () => {
    panels.close('journal');
    world.travel('home');
    world.setStep('wake');
  };
  return (
    <div className="pause-shade">
      <section className="pause-menu" role="dialog" aria-label="Juego en pausa">
        <small>PAUSA LOCAL · TU PAREJA SIGUE EN LA PARTIDA</small>
        <h2>Respira un momento</h2>
        <p>La pausa bloquea tus controles locales y no congela ni detiene a la otra persona.</p>
        <p data-testid="save-note">
          <b>Tu partida se guarda sola.</b> Tu historia y tus misiones quedan en tu cuenta.
        </p>
        <button onClick={() => panels.close('pause')}>VOLVER A JUGAR</button>
        <button onClick={then(() => panels.open('settings'))}>CONFIGURACIÓN</button>
        {world.guided ? (
          <button data-testid="skip-story" onClick={then(world.finishStory)}>
            SALTAR LA HISTORIA
          </button>
        ) : (
          <>
            <button data-testid="open-desk" onClick={then(() => panels.open('desk'))}>
              MI ESCRITORIO
            </button>
            <button data-testid="replay-story" onClick={then(replay)}>
              REPETIR EL CAPÍTULO 1
            </button>
          </>
        )}
        <button data-testid="save-exit" disabled={saving} onClick={onSaveAndExit}>
          {saving ? 'GUARDANDO…' : 'GUARDAR Y SALIR'}
        </button>
      </section>
    </div>
  );
}

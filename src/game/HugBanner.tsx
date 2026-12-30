import type { Hug } from './together';

const TEXT: Record<NonNullable<Hug>, string> = {
  invited: 'Tu pareja te invita a un abrazo. Tú decides.',
  sent: 'Invitación enviada; el abrazo solo ocurre si tu pareja acepta.',
  hugged: 'Se dieron un abrazo ♡',
  declined: 'Invitación declinada; pueden seguir con calma.',
};

/** El abrazo en curso, a la vista en la calle y en el apartamento. */
export function HugBanner({ hug, onAnswer }: { hug: Hug; onAnswer: (accept: boolean) => void }) {
  if (!hug) return null;
  return (
    <div className="duo-invite hug-banner" role="status" data-testid="hug-banner">
      <span>{TEXT[hug]}</span>
      {hug === 'invited' && (
        <>
          <button className="duo-go" data-testid="hug-accept" onClick={() => onAnswer(true)}>
            Sí, aceptar
          </button>
          <button data-testid="hug-decline" onClick={() => onAnswer(false)}>
            Ahora no
          </button>
        </>
      )}
    </div>
  );
}

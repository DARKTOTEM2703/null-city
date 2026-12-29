export type Scene = 'nova' | 'cafe' | 'standup' | 'help' | 'incident' | 'review';
export function assessVoiceReply(text: string, scene: Scene) {
  const clean = text.trim(),
    words = clean.split(/\s+/).filter(Boolean),
    lower = clean.toLowerCase();
  const hasGreeting = /\b(hi|hello|good evening|good morning|hey)\b/.test(lower);
  const hasPolite = /\b(please|could i|thank you|thanks)\b/.test(lower);
  const hasSubject = /\b(i|we|it|he|she|they|you|someone|my name|yesterday|today)\b/.test(lower);
  const hasDrink = /\b(would like|coffee|tea|water|juice)\b/.test(lower);
  const punct = /[.!?]$/.test(clean);
  const notes: string[] = [];
  if (scene === 'nova' && !/\b(my name is|i am|i'm|i’m)\b/.test(lower))
    notes.push('Para presentarte, prueba “My name is…” (Me llamo…) o “I’m…” (Soy…).');
  if (scene === 'cafe' && !hasDrink)
    notes.push('Incluye el nombre de una bebida: coffee (café), tea (té) o water (agua).');
  if (scene === 'standup' && !/\b(yesterday|today|worked|fixed|tested|will|i'll|i’ll)\b/.test(lower))
    notes.push('Menciona una acción de ayer o de hoy. Por ejemplo: “Yesterday, I tested…”');
  if (
    scene === 'help' &&
    !/\b(can't|can’t|cannot|don't|don’t|doesn't|doesn’t|need|error|problem|stuck|help)\b/.test(lower)
  )
    notes.push('Di cuál es el problema: “I can’t…” (No puedo…) o “I get an error…” (Me sale un error…).');
  if (scene === 'incident' && !/\b(at|since|ago|yesterday|today|started|\d{1,2}:\d{2})\b/.test(lower))
    notes.push('Agrega cuándo empezó: “It started at 2:11” o “since yesterday”.');
  if (scene === 'review' && !/\b(suggest|change|improve|could|should|good|works|clear|clearer|better)\b/.test(lower))
    notes.push('Di algo que funciona y algo que cambiarías: “It works well. I suggest…”');
  if (scene !== 'cafe' && !hasSubject && words.length)
    notes.push('Una oración suele necesitar quién hace la acción: I (yo), we (nosotros) o el nombre de una persona.');
  if (!punct && words.length) notes.push('Puedes cerrar la idea con punto o signo de puntuación.');
  const clarity =
    scene === 'cafe'
      ? hasDrink
        ? 'El pedido se entiende'
        : 'Incluye una bebida en tu pedido'
      : words.length >= 4
        ? 'Mensaje con una idea identificable'
        : 'Añade unas palabras para completar tu idea';
  return {
    words: words.length,
    signals: [
      hasGreeting ? 'Saludo incluido' : 'Puedes empezar con hi o good evening',
      hasPolite ? 'Expresión amable incluida' : 'Prueba please o thank you',
      scene === 'cafe'
        ? hasDrink
          ? 'Pedido con una bebida'
          : 'Falta mencionar la bebida'
        : hasSubject
          ? 'La idea menciona quién participa'
          : 'Revisa el sujeto de la oración',
    ],
    notes,
    clear: clarity,
  };
}

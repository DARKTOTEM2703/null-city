const size = (value: string) => new TextEncoder().encode(value).length;

/**
 * Tope en bytes, que es como lo mide el servidor: «maxLength» cuenta letras y con acentos se pasaba.
 * Al escribir o pegar al final se recorta; una inserción en medio que no quepa se ignora.
 */
export function clipBytes(value: string, max: number, previous = ''): string {
  if (size(value) <= max) return value;
  if (!value.startsWith(previous)) return previous;
  const letters = Array.from(value);
  while (size(letters.join('')) > max) letters.pop();
  return letters.join('');
}

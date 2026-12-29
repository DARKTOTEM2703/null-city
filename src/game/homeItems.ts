// Objetos del hogar: qué cambia cada uno. Precio, saldo y desbloqueos los decide siempre el servidor.
export type HomeState = {
  room: string;
  furnitureId: string;
  lightingId: string;
  petStyle: string;
  coins: number;
  unlocks: string[];
  catalog: { id: string; name: string; cost: number }[];
};
type Slot = 'furnitureId' | 'lightingId' | 'petStyle';
export const HOME_ITEMS: Record<string, { slot: Slot; base: string; what: string }> = {
  'sofa-neon': { slot: 'furnitureId', base: 'sofa-basic', what: 'Luz neón alrededor del sofá.' },
  'lamp-cyan': { slot: 'lightingId', base: 'lamp-warm', what: 'Cambia la luz cálida por una cian.' },
  'bot-rose': { slot: 'petStyle', base: 'bot-cyan', what: 'Bit cambia de color. Sigue siendo Bit.' },
};
export type ItemView = {
  id: string;
  name: string;
  what: string;
  cost: number;
  owned: boolean;
  inUse: boolean;
  missing: number;
};
export const itemViews = (s: HomeState): ItemView[] =>
  s.catalog
    .filter((c) => HOME_ITEMS[c.id])
    .map((c) => ({
      id: c.id,
      name: c.name,
      what: HOME_ITEMS[c.id].what,
      cost: c.cost,
      owned: s.unlocks.includes(c.id),
      inUse: s[HOME_ITEMS[c.id].slot] === c.id,
      missing: Math.max(0, c.cost - s.coins),
    }));
/** Lo que se guarda al poner o quitar un objeto. */
export const toggled = (s: HomeState, id: string) => {
  const { slot, base } = HOME_ITEMS[id];
  return {
    room: s.room,
    furnitureId: s.furnitureId,
    lightingId: s.lightingId,
    petStyle: s.petStyle,
    [slot]: s[slot] === id ? base : id,
  };
};

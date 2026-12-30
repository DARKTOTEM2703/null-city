import type { Where } from '../story/chapter1';

/** Lo que «Juntos» ofrece según dónde estás: solo lo que ahí produce algo visible. */
export function togetherActions(here: Where, peerConnected: boolean) {
  const indoors = here !== 'city';
  const offers: [action: string, name: string, offered: boolean][] = [
    ['sit', 'Sentarse juntos', indoors],
    ['hug-request', 'Invitar a un abrazo', peerConnected],
    ['dance', 'Bailar', indoors],
    ['study-pair', 'Estudiar en pareja', indoors],
  ];
  return offers.filter(([, , offered]) => offered).map(([action, name]) => ({ action, name }));
}

/** Lo que cada persona sabe del abrazo en curso. Quien decide es el servidor. */
export type Hug = 'invited' | 'sent' | 'hugged' | 'declined' | null;

export function nextHug(hug: Hug, action: string, own: boolean): Hug {
  if (action === 'hug-invite') return own ? 'sent' : 'invited';
  if (action === 'hug') return 'hugged';
  if (action === 'hug-decline') return 'declined';
  return hug;
}

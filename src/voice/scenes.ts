// Conversaciones de inglés. Cada una trae su versión A2 y, en «a1», la misma situación con frases más cortas.
import type { Scene } from './voiceRules';

type Talk = { prompt: string; translation: string; model: string; translationModel: string };
export type SceneData = Talk & { title: string; setting: string; tag: string; terms: [string, string][]; a1: Talk };
export const SCENES: Record<Scene, SceneData> = {
  nova: {
    title: 'Conocer a Nova', tag: 'A1 · cotidiano', setting: 'La transmisión de radio vuelve a encenderse en el apartamento.',
    prompt: 'Hi! I’m Nova. What’s your name, and how are you today?', translation: '¡Hola! Soy Nova. ¿Cómo te llamas y cómo estás hoy?',
    model: 'Hi, Nova. My name is Alex. I’m doing well, thank you.', translationModel: 'Hola, Nova. Me llamo Alex. Estoy bien, gracias.',
    terms: [['name', 'nombre'], ['I’m', 'soy / estoy'], ['today', 'hoy']],
    a1: { prompt: 'Hi! I’m Nova. What’s your name?', translation: '¡Hola! Soy Nova. ¿Cómo te llamas?', model: 'Hi, Nova. My name is Alex.', translationModel: 'Hola, Nova. Me llamo Alex.' },
  },
  cafe: {
    title: 'Café Lúmen', tag: 'A1 · cotidiano', setting: 'La barista espera tu pedido detrás del mostrador.',
    prompt: 'Good evening! What would you like to drink?', translation: '¡Buenas noches! ¿Qué te gustaría tomar?',
    model: 'A coffee, please. Could I also have some water?', translationModel: 'Un café, por favor. ¿Podría tener también un poco de agua?',
    terms: [['would like', 'me gustaría'], ['coffee', 'café'], ['please', 'por favor']],
    a1: { prompt: 'Hello! What drink would you like?', translation: '¡Hola! ¿Qué bebida te gustaría?', model: 'A coffee, please.', translationModel: 'Un café, por favor.' },
  },
  standup: {
    title: 'Daily standup', tag: 'A2 · profesional', setting: 'Una reunión breve con el equipo de NULL//CITY.',
    prompt: 'What did you work on yesterday, and what will you work on today?', translation: '¿En qué trabajaste ayer y en qué trabajarás hoy?',
    model: 'Yesterday, I fixed a login bug. Today, I’ll test the room invitation.', translationModel: 'Ayer corregí un error de inicio de sesión. Hoy probaré la invitación a la sala.',
    terms: [['yesterday', 'ayer'], ['fixed', 'corregí'], ['today', 'hoy'], ['I’ll', 'voy a / haré']],
    a1: { prompt: 'What are you working on today?', translation: '¿En qué estás trabajando hoy?', model: 'Today, I’m testing the room invitation.', translationModel: 'Hoy estoy probando la invitación a la sala.' },
  },
  help: {
    title: 'Pedir ayuda', tag: 'A1 · profesional', setting: 'Llevas un rato atorado con un error y Nova pasa junto a tu escritorio.',
    prompt: 'You look stuck. What’s the problem, and what have you tried?', translation: 'Parece que te atoraste. ¿Cuál es el problema y qué has intentado?',
    model: 'I can’t log in. I tried a new password, but I get the same error.', translationModel: 'No puedo iniciar sesión. Probé con una contraseña nueva, pero sale el mismo error.',
    terms: [['stuck', 'atorado / atorada'], ['I tried', 'intenté'], ['error', 'error'], ['the same', 'el mismo / la misma']],
    a1: { prompt: 'Do you need help? What’s wrong?', translation: '¿Necesitas ayuda? ¿Qué pasa?', model: 'Yes, please. I can’t log in.', translationModel: 'Sí, por favor. No puedo iniciar sesión.' },
  },
  incident: {
    title: 'Avisar de un problema', tag: 'A2 · profesional', setting: 'Eco encontró algo raro a las 02:11 y el equipo necesita entenderlo rápido.',
    prompt: 'What happened, when did it start, and who is affected?', translation: '¿Qué pasó, cuándo empezó y a quién afecta?',
    model: 'Someone changed the permissions at 2:11. All users are affected. I closed the session.', translationModel: 'Alguien cambió los permisos a las 2:11. Afecta a todas las personas usuarias. Cerré la sesión.',
    terms: [['happened', 'pasó'], ['affected', 'afectado / afectada'], ['someone', 'alguien'], ['since', 'desde']],
    a1: { prompt: 'What happened? What time?', translation: '¿Qué pasó? ¿A qué hora?', model: 'The café is offline. It started at 2:11.', translationModel: 'El café está sin conexión. Empezó a las 2:11.' },
  },
  review: {
    title: 'Comentar un cambio', tag: 'A2 · profesional', setting: 'Tu pareja te pide revisar su código antes de publicarlo.',
    prompt: 'Could you review my change? What would you improve?', translation: '¿Podrías revisar mi cambio? ¿Qué mejorarías?',
    model: 'It works well. I suggest a clearer name, because “x” is hard to understand.', translationModel: 'Funciona bien. Sugiero un nombre más claro, porque «x» es difícil de entender.',
    terms: [['review', 'revisar'], ['suggest', 'sugerir'], ['clearer', 'más claro / más clara'], ['because', 'porque']],
    a1: { prompt: 'Can you check my code? Is it good?', translation: '¿Puedes revisar mi código? ¿Está bien?', model: 'Yes, it is good. Please change this name.', translationModel: 'Sí, está bien. Por favor, cambia este nombre.' },
  },
};

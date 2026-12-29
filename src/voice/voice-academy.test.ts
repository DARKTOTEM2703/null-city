import { describe, expect, it } from 'vitest';
import { assessVoiceReply, type Scene } from './voiceRules';
import { SCENES } from './scenes';

describe('NULL//VOICE feedback', () => {
  it('los ejemplos de cada conversación, en A1 y A2, cumplen su propia guía', () => {
    for (const [id, s] of Object.entries(SCENES))
      for (const model of [s.model, s.a1.model]) expect(assessVoiceReply(model, id as Scene).notes, model).toEqual([]);
  });
  it('orienta según la situación de trabajo', () => {
    expect(assessVoiceReply('Hello, good morning friend.', 'help').notes.join(' ')).toContain('cuál es el problema');
    expect(assessVoiceReply('Someone deleted the names.', 'incident').notes.join(' ')).toContain('cuándo empezó');
    expect(assessVoiceReply('I read your code.', 'review').notes.join(' ')).toContain('algo que cambiarías');
  });
  it('reconoce una presentación sencilla sin puntuar acento ni afirmar dominio', () => {
    const result = assessVoiceReply('Hi, my name is Alex. I am doing well, thank you.', 'nova');
    expect(result.words).toBe(11);
    expect(result.signals).toContain('La idea menciona quién participa');
    expect(result.notes).toEqual([]);
  });
  it('da orientación específica para un pedido de cafetería', () => {
    const natural = assessVoiceReply('A coffee, please.', 'cafe');
    expect(natural.notes).toEqual([]);
    const result = assessVoiceReply('I want a drink.', 'cafe');
    expect(result.notes.join(' ')).toContain('Incluye el nombre de una bebida');
  });
  it('acepta una actualización breve de standup y sugiere estructura cuando falta', () => {
    expect(
      assessVoiceReply('Yesterday I tested the invitation. Today I will fix a small bug.', 'standup').notes,
    ).toEqual([]);
    expect(assessVoiceReply('It was good.', 'standup').notes.join(' ')).toContain(
      'Menciona una acción de ayer o de hoy',
    );
  });
});

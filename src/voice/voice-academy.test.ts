import{describe,expect,it}from'vitest';
import{assessVoiceReply}from'./voiceRules';

describe('NULL//VOICE feedback',()=>{
 it('reconoce una presentación sencilla sin puntuar acento ni afirmar dominio',()=>{
  const result=assessVoiceReply('Hi, my name is Alex. I am doing well, thank you.','nova');
  expect(result.words).toBe(11);
  expect(result.signals).toContain('La idea menciona quién participa');
  expect(result.notes).toEqual([]);
 });
 it('da orientación específica para un pedido de cafetería',()=>{
  const natural=assessVoiceReply('A coffee, please.','cafe');expect(natural.notes).toEqual([]);
  const result=assessVoiceReply('I want a drink.','cafe');
  expect(result.notes.join(' ')).toContain('Incluye el nombre de una bebida');
 });
 it('acepta una actualización breve de standup y sugiere estructura cuando falta',()=>{
  expect(assessVoiceReply('Yesterday I tested the invitation. Today I will fix a small bug.','standup').notes).toEqual([]);
  expect(assessVoiceReply('It was good.','standup').notes.join(' ')).toContain('Menciona una acción de ayer o de hoy');
 });
});

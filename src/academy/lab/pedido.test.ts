import { describe, expect, it } from 'vitest';
import { judgeCode } from '../judge';
import * as lab from './pedido';

const head = 'String recibir(String evento, String pedido, Set<String> procesados, Almacen almacen) {\n';
const judge = (body: string) => judgeCode(lab.CODIGO, `${head}${body}\n}`);
const failed = (body: string) =>
  judge(body)
    .lights.filter((l) => !l.on)
    .map((l) => l.label);

describe('laboratorio del pedido duplicado', () => {
  it('la referencia y otra forma de resolverlo pasan', () => {
    expect(judgeCode(lab.CODIGO, lab.CODIGO.ref)).toMatchObject({ ok: true, say: lab.CODIGO.win });
    const other = judge(
      '  if (!procesados.add(evento)) return "200";\n  if (almacen.entregar(pedido)) return "200";\n  procesados.remove(evento);\n  return "500";',
    );
    expect(other.ok, other.say).toBe(true);
  });
  it('cada error típico falla por el caso que lo delata', () => {
    expect(judgeCode(lab.CODIGO, lab.CODIGO.start).ok).toBe(false);
    expect(
      failed(
        '  if (!procesados.add(evento)) return "200";\n  if (!almacen.entregar(pedido)) return "500";\n  return "200";',
      ),
    ).toEqual(['almacén caído']);
    expect(
      failed(
        '  if (procesados.contains(evento)) return "200";\n  if (!almacen.entregar(pedido)) return "500";\n  procesados.clear();\n  procesados.add(evento);\n  return "200";',
      ),
    ).toEqual(['fuera de orden']);
    expect(
      failed(
        '  if (!procesados.isEmpty()) return "200";\n  if (!almacen.entregar(pedido)) return "500";\n  procesados.add(evento);\n  return "200";',
      ),
    ).toContain('dos pagos legítimos');
  });
  it('la hipótesis pide causa y evidencia', () => {
    expect(lab.juzgarHipotesis(lab.CAUSA, lab.PRUEBA).ok).toBe(true);
    expect(lab.juzgarHipotesis(lab.CAUSA, lab.PRUEBA - 2).ok).toBe(false);
    expect(lab.juzgarHipotesis(1, lab.PRUEBA).ok).toBe(false);
    expect(lab.LOG[lab.PRUEBA]).toMatch(/evt_demo_02 .*intento=2/);
  });
  it('cinco pistas y ninguna trae la solución', () => {
    expect(lab.PISTAS).toHaveLength(5);
    const lines = lab.CODIGO.ref
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => /procesados|almacen/.test(l));
    for (const hint of lab.PISTAS) for (const l of lines) expect(hint).not.toContain(l);
  });
});

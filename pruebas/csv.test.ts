import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { aCsv, deCsv } from '../cliente/src/csv.ts';
it('CSV: ejemplo, comillas y vuelta completa', () => {
  const r = deCsv(readFileSync('ejemplo-conjunto.csv', 'utf8'));
  expect(r).toMatchObject({ total: 7, malas: 0 }); expect(r.preguntas[0].texto).toContain('tarde, pase');
  const c = { id: '1', nombre: 'x', palabras: ['a;b'], pares: [{ a: 'di"jo', b: 'y, z', categoria: 'K' }], preguntas: [], prohibidas: ['no'] };
  expect(deCsv(aCsv(c))).toMatchObject({ palabras: c.palabras, pares: c.pares, prohibidas: c.prohibidas, malas: 0 });
});
it('CSV basura no rompe', () => expect(deCsv('hola\n"""\n,,,').total).toBe(0));

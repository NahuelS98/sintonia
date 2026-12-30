import type { Reglas } from './reglas.ts';
export const supervivencia: Reglas = {
  fuente: () => 'banco', mecanica: () => 'cadena', coop: () => true, vidas: () => 'compartidas',
  castigoDesafio: (_c, logrado) => (logrado ? [] : ['']),
  termina: (c) => c.vidas === 0,
};

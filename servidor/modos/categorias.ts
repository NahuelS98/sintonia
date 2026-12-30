import { coopMixta, mixta, porCantidad, type Reglas } from './reglas.ts';
export const categorias: Reglas = { fuente: () => 'banco', mecanica: mixta, coop: coopMixta, saltable: true, termina: porCantidad };

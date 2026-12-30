import { porCantidad, type Reglas } from './reglas.ts';
export const clasico: Reglas = { fuente: () => 'banco', mecanica: () => 'cadena', coop: () => true, saltable: true, termina: porCantidad };

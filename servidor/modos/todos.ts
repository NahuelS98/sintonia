import { porCantidad, type Reglas } from './reglas.ts';
export const todos: Reglas = { fuente: () => 'banco', mecanica: () => 'cadena', coop: () => true, saltable: true, termina: porCantidad };

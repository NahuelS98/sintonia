import { porCantidad, type Reglas } from './reglas.ts';
export const diario: Reglas = { fuente: () => 'diario', mecanica: () => 'cadena', coop: () => true, saltable: true, termina: porCantidad };

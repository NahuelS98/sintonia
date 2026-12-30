import { porCantidad, type Reglas } from './reglas.ts';
export const pareja: Reglas = { fuente: () => 'pareja', mecanica: () => 'grupos', coop: () => true, equivalencia: () => true, termina: porCantidad };

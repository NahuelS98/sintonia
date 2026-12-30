import { mixta, porCantidad, type Reglas } from './reglas.ts';
import type { Config } from '../../compartido/tipos.ts';
/** Preguntas de a dos: se juega como Pareja. */
const deADos = (cfg: Config, n: number) => n === 2 && cfg.contenido === 'preguntas';
const mecanica: Reglas['mecanica'] = (cfg, n) => (deADos(cfg, n) ? 'grupos' : mixta(cfg, n));
export const personalizado: Reglas = { fuente: () => 'propio', mecanica, coop: (cfg, n) => n === 2 || mecanica(cfg, n) === 'cadena', equivalencia: deADos, saltable: true, termina: porCantidad };

import { puntosPareja } from '../puntaje.ts';
import { porCantidad, type Reglas } from './reglas.ts';
export const parejas: Reglas = { fuente: () => 'banco', mecanica: () => 'cadena', coop: () => false, porParejas: true, relojTotal: 'desafio', puntosCadena: puntosPareja, termina: porCantidad };

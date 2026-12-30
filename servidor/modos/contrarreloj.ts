import { puntosContrarreloj } from '../puntaje.ts';
import { coopMixta, mixta, type Reglas } from './reglas.ts';
export const contrarreloj: Reglas = { fuente: () => 'banco', mecanica: mixta, coop: coopMixta, rapido: true, saltable: true, relojTotal: 'partida', puntosCadena: puntosContrarreloj, termina: (c) => c.tiempoAgotado };

import type { RondaVista } from '../compartido/tipos.ts';
import { elegir, type Azar } from './azar.ts';
const ALTA = ['Comparten una sola neurona.', 'Están conectados hasta sin wifi.', 'Dos cerebros, una misma idea.', '¿Seguro que no estaban hablando?', 'Demasiada conexión para una sola partida.'];
const ALTA_GRUPO = ['Comparten una sola neurona.', 'Están conectados hasta sin wifi.', '¿Seguro que no estaban hablando?', 'Demasiada conexión para una sola partida.'];
const MEDIA = ['La señal llegó con un poco de retraso.', 'Ni ustedes saben cómo llegaron a esa palabra.', 'Hay señal, pero muevan un poco la antena.'];
const BAJA = ['La telepatía está en mantenimiento.', 'Necesitan reiniciar el router mental.', 'Cada uno sintonizó otra radio.'];
const COMIDA = /helado|pizza|queso|asado|pan|torta|chocolate|empanada|milanesa|caf[eé]|hamburguesa|postre|comida/i;
export function comentar(sync: number, n: number, rondas: RondaVista[], azar: Azar): string {
  if (n === 2 && rondas.filter((r) => r.logrado && COMIDA.test(r.grupos[0]?.texto ?? '')).length >= 2) return 'Uno piensa en comida. El otro también.';
  return elegir(sync >= 60 ? (n === 2 ? ALTA : ALTA_GRUPO) : sync >= 25 ? MEDIA : BAJA, azar);
}

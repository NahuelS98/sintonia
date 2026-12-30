import type { Reglas } from './reglas.ts';

/** Segundos según las coincidencias logradas. Con mínimo 3 sigue bajando: 5, 4 y 3. */
const ESCALA = [20, 18, 15, 12, 10, 8, 7, 5, 4, 3];
export const segundosPresion = (coincidencias: number, minimo: number) => Math.max(minimo, ESCALA[Math.min(coincidencias, ESCALA.length - 1)]);

export const presion: Reglas = {
  fuente: () => 'banco',
  mecanica: (cfg) => (cfg.variante === 'coop' ? 'cadena' : 'grupos'),
  coop: (cfg) => cfg.variante === 'coop',
  rapido: true,
  vidas: (cfg) => (cfg.variante === 'coop' ? 'compartidas' : 'propias'),
  segundos: (c) => segundosPresion(c.cfg.variante === 'coop' ? c.logrados : c.rondasConCoincidencia, c.cfg.minimoPresion),
  castigoRonda: (c, r) => (!r.sinResponder.length ? [] : c.cfg.variante === 'coop' ? [''] : r.sinResponder),
  termina: (c) => (c.cfg.variante === 'coop' ? c.vidas === 0 : c.activos.length <= 1),
};

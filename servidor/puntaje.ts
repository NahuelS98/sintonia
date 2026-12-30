import type { GrupoVista } from '../compartido/tipos.ts';
import { mezclar, type Azar } from './azar.ts';

export interface Respuesta { jugador: string; texto: string; clave: string; ms: number }
export interface Grupo { clave: string; texto: string; jugadores: string[] }

/** Agrupa respuestas idénticas. Las vacías nunca forman grupo. Mayor a menor; a igual tamaño, orden de llegada. */
export function agrupar(respuestas: Respuesta[]): Grupo[] {
  const m = new Map<string, Grupo>();
  for (const r of respuestas) {
    if (!r.clave) continue;
    const g = m.get(r.clave);
    if (g) g.jugadores.push(r.jugador); else m.set(r.clave, { clave: r.clave, texto: r.texto, jugadores: [r.jugador] });
  }
  return [...m.values()].sort((a, b) => b.jugadores.length - a.jugadores.length);
}
export const puntosGrupo = (cantidad: number) => Math.max(0, cantidad - 1) * 100;
export const puntosPareja = (intento: number) => [500, 400, 300, 200, 100][intento - 1] ?? 50;
export const puntosContrarreloj = (intento: number) => [300, 200, 150][intento - 1] ?? 100;
export const requeridos = (jugadores: number, umbral: number) => Math.max(2, Math.ceil((jugadores * umbral) / 100));
export const sincronizacion = (grupos: { jugadores: string[] }[], participantes: number) =>
  participantes ? Math.round(((grupos[0]?.jugadores.length ?? 0) / participantes) * 100) : 0;

/** Próximo par del modo cadena: las dos respuestas distintas más repetidas, con sorteo entre empatadas. */
export function siguientePar(grupos: Grupo[], azar: Azar, nueva: (excluir: string[]) => string, orden?: string[]): [string, string] | null {
  if (!grupos.length) return null;
  if (grupos.length === 1) return [grupos[0].texto, nueva([grupos[0].texto])];
  const dos = mezclar(grupos, azar).sort((a, b) => b.jugadores.length - a.jugadores.length).slice(0, 2);
  if (orden?.length === 2) dos.sort((a, b) => orden.indexOf(a.jugadores[0]) - orden.indexOf(b.jugadores[0]));
  return [dos[0].texto, dos[1].texto];
}

export interface Marca { puntos: number; desempate: number[] }
/** Puestos con empate compartido: a igual puntaje y desempates, mismo puesto. */
export function puestos<T extends Marca>(filas: T[]): (T & { puesto: number })[] {
  const cmp = (a: Marca, b: Marca) => b.puntos - a.puntos || a.desempate.reduce((r, v, i) => r || b.desempate[i] - v, 0);
  const l = [...filas].sort(cmp);
  let puesto = 1;
  return l.map((f, i) => { if (i && cmp(l[i - 1], f) !== 0) puesto = i + 1; return { ...f, puesto }; });
}
export const vistaGrupos = (g: Grupo[], puntos: (n: number) => number): GrupoVista[] => g.map((x) => ({ texto: x.texto, jugadores: x.jugadores, puntos: puntos(x.jugadores.length) }));

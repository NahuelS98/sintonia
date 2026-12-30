import type { Config, Mecanica, RondaVista } from '../../compartido/tipos.ts';

/** Lo que una modalidad puede ver y tocar de la partida en curso. */
export interface Contexto {
  cfg: Config; numero: number; logrados: number;
  /** Rondas en las que al menos dos jugadores coincidieron. */
  rondasConCoincidencia: number;
  vidas: number | null; vidasDe: Map<string, number> | null;
  /** Jugadores que siguen en juego. */
  activos: string[];
  tiempoAgotado: boolean;
}
export interface Reglas {
  fuente(cfg: Config): 'banco' | 'ilustraciones' | 'pareja' | 'propio' | 'diario';
  mecanica(cfg: Config, jugadores: number): Mecanica;
  coop(cfg: Config, jugadores: number): boolean;
  rapido?: boolean;
  porParejas?: boolean;
  /** Los dos pueden dar por válidas respuestas distintas. */
  equivalencia?(cfg: Config, jugadores: number): boolean;
  /** Se puede votar para pasar al desafío siguiente. */
  saltable?: boolean;
  segundos?(c: Contexto): number;
  relojTotal?: 'partida' | 'desafio';
  vidas?(cfg: Config): 'compartidas' | 'propias' | null;
  puntosCadena?(intento: number): number;
  /** Se llama con cada ronda cerrada. Devuelve quiénes pierden una vida ('' = compartida). */
  castigoRonda?(c: Contexto, r: RondaVista): string[];
  castigoDesafio?(c: Contexto, logrado: boolean): string[];
  termina(c: Contexto): boolean;
}
export const porCantidad = (c: Contexto) => c.numero >= c.cfg.desafios;
/** Modos que se juegan por puntos de a tres o más, y en cadena de a dos o en versión cooperativa. */
export const mixta = (cfg: Config, n: number): Mecanica => (n === 2 || cfg.variante === 'coop' ? 'cadena' : 'grupos');
export const coopMixta = (cfg: Config, n: number) => mixta(cfg, n) === 'cadena';

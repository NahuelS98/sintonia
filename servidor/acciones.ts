import type { Partida } from './partida.ts';
import type { R, Sala } from './sala.ts';

type D = Record<string, unknown>;
export type Accion = (s: Sala, yo: string, d: D) => R<object> | void;
const enPartida = (fn: (p: Partida, yo: string, d: D) => R<object> | void): Accion => (s, yo, d) => (s.partida ? fn(s.partida, yo, d) : { ok: false, error: 'La partida ya terminó.' });

/** Todo lo que un jugador puede pedir dentro de una sala. Vale igual para Node y para Supabase. */
export const ACCIONES: Record<string, Accion> = {
  cambiarPerfil: (s, yo, d) => s.perfil(yo, d),
  configurar: (s, yo, d) => s.configurar(yo, d.config, d.conjunto, d.nombre),
  listo: (s, yo, d) => s.listo(yo, d.si === true),
  iniciar: (s, yo) => s.iniciar(yo),
  revancha: (s, yo) => s.revancha(yo),
  aLobby: (s, yo) => s.aLobby(yo),
  expulsar: (s, yo, d) => s.expulsar(yo, d.jugador),
  intercambiar: (s, yo, d) => s.intercambiar(yo, d.a, d.b),
  continuarSin: (s, yo, d) => s.continuarSin(yo, d.jugador),
  terminar: (s, yo) => s.terminar(yo),
  responder: enPartida((p, yo, d) => p.responder(yo, d.ronda, d.texto)),
  escribe: enPartida((p, yo, d) => p.escribe(yo, d.si === true)),
  continuar: enPartida((p, yo) => p.continuar(yo)),
  equivaler: enPartida((p, yo, d) => p.equivaler(yo, d.acepta === true)),
  saltar: enPartida((p, yo) => p.saltar(yo)),
};

import type { Estimulo, Resultado, RondaVista } from '../../../compartido/tipos.ts';
import { ILUSTRACIONES } from '../../../compartido/ilustraciones.ts';
import { hexDe } from '../../../compartido/avatares.ts';
import { cx, mayus } from './basicos.tsx';

export type Gente = Pick<Resultado['jugadores'][number], 'id' | 'nombre' | 'avatar'>[];
export const textoEstimulo = (e: Estimulo) => (e.tipo === 'pregunta' ? e.texto : e.tipo === 'ilustraciones' ? `${mayus(ILUSTRACIONES[e.a])} + ${mayus(ILUSTRACIONES[e.b])}` : `${mayus(e.a)} + ${mayus(e.b)}`);
/** Camino mental: consigna inicial y lo que se escribió en cada intento, unido por una onda. */
export function Recorrido({ inicio, rondas, gente }: { inicio: Estimulo; rondas: RondaVista[]; gente: Gente }) {
  const chico = gente.length > 2 || rondas.some((r) => r.respuestas.length > 2);
  return <ol className="recorrido"><li className="inicio"><span className="paso">Inicio</span><div><b>{textoEstimulo(inicio)}</b></div></li>
    {rondas.map((r, i) => <li key={i} className={cx(r.logrado && 'logro')}><span className="paso">{r.intento}</span><div>{!r.respuestas.length ? <i>Nadie respondió</i> : chico
      ? r.grupos.slice(0, 5).map((g, k) => <span key={k} className="dicho" style={{ '--c': hexDe(gente.find((p) => p.id === g.jugadores[0])?.avatar.color ?? '') } as React.CSSProperties}>{mayus(g.texto)}{g.jugadores.length > 1 && <em>{g.jugadores.length}</em>}</span>)
      : [...r.respuestas].sort((a, b) => gente.findIndex((p) => p.id === a.jugador) - gente.findIndex((p) => p.id === b.jugador)).map((x) => <span key={x.jugador} className="dicho" title={gente.find((p) => p.id === x.jugador)?.nombre} style={{ '--c': hexDe(gente.find((p) => p.id === x.jugador)?.avatar.color ?? '') } as React.CSSProperties}>{mayus(x.texto)}</span>)}
      {chico && r.grupos.length > 5 && <i>y {r.grupos.length - 5} más</i>}{r.aceptada && <i>la dieron por válida</i>}</div></li>)}</ol>;
}

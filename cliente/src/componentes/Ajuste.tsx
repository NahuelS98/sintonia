import { CATEGORIAS, FICHAS } from '../../../compartido/modos.ts';
import type { Config, ConjuntoPropio } from '../../../compartido/tipos.ts';
import { cuantos, Interruptor, Opciones } from './basicos.tsx';
import { usar } from '../estado.ts';
import { useState } from 'react';

const seg = (v: number) => ({ v, t: v ? `${v} s` : 'Sin límite' });
/** Controles de una modalidad: sólo aparecen los que ese modo usa. */
export function Ajuste({ c, cambiar, conjunto, elegirConjunto, minimo = 0 }: { c: Config; cambiar: (p: Partial<Config>) => void; conjunto?: string | null; elegirConjunto?: (x: ConjuntoPropio) => void; minimo?: number }) {
  const f = FICHAS[c.modo], a = f.ajustes;
  const { conjuntos, ir } = usar();
  const [mas, setMas] = useState(false);
  const cadena = f.id === 'clasico' || f.id === 'todos' || f.id === 'parejas';
  const n = (k: keyof Config) => (a[k] ?? []) as number[];
  const topes = Array.from({ length: f.max - f.min + 1 }, (_, i) => f.min + i).filter((x) => (!f.pares || x % 2 === 0) && x >= minimo);
  const cats = c.categorias;
  return <div className="ajuste">
    {c.modo === 'personalizado' && <fieldset><legend>Conjunto</legend>{conjuntos.length ? <div className="lista-conjuntos">{conjuntos.map((x) => <button type="button" key={x.id} className={conjunto === x.id || conjunto === x.nombre ? 'si' : ''} aria-pressed={conjunto === x.id || conjunto === x.nombre} onClick={() => elegirConjunto?.(x)}><b>{x.nombre}</b><small>{cuantos(x.pares.length, 'par', 'pares')}, {cuantos(x.palabras.length, 'palabra', 'palabras')}, {cuantos(x.preguntas.length, 'pregunta', 'preguntas')}</small></button>)}</div> : <p className="nota">Todavía no armaste ninguno.</p>}<button type="button" className="enlace" onClick={() => ir('conjuntos')}>{conjuntos.length ? 'Editar conjuntos' : 'Crear un conjunto'}</button></fieldset>}
    {a.variante && <fieldset><legend>Cómo se juega</legend><Opciones nombre="Variante" valor={c.variante} cambiar={(v) => cambiar({ variante: v })} ops={(a.variante as Config['variante'][]).map((v) => ({ v, t: v === 'coop' ? 'Todos juntos' : 'Por puntos' }))} /></fieldset>}
    {a.contenido && <fieldset><legend>Consignas</legend><Opciones nombre="Consignas" valor={c.contenido} cambiar={(v) => cambiar({ contenido: v })} ops={[{ v: 'palabras', t: 'Dos palabras' }, { v: 'preguntas', t: 'Preguntas' }]} /></fieldset>}
    {a.desafios && <fieldset><legend>{c.modo === 'pareja' ? 'Preguntas' : cadena ? 'Desafíos' : 'Rondas'}</legend><Opciones nombre="Cantidad" valor={c.desafios} cambiar={(v) => cambiar({ desafios: v })} ops={n('desafios').map((v) => ({ v, t: String(v) }))} /><label className="otra">Otra cantidad<input type="number" inputMode="numeric" min={1} max={50} value={c.desafios} onChange={(e) => cambiar({ desafios: Math.min(50, Math.max(1, +e.target.value || 1)) })} /></label></fieldset>}
    {a.segundosTotal && <fieldset><legend>{c.modo === 'parejas' ? 'Tiempo por desafío' : 'Duración'}</legend><Opciones nombre="Tiempo total" valor={c.segundosTotal} cambiar={(v) => cambiar({ segundosTotal: v })} ops={n('segundosTotal').map((v) => ({ v, t: `${v / 60} min` }))} /></fieldset>}
    {a.segundos && <fieldset><legend>Tiempo para responder</legend><Opciones nombre="Tiempo por respuesta" valor={c.segundos} cambiar={(v) => cambiar({ segundos: v })} ops={n('segundos').map(seg)} /></fieldset>}
    {a.vidas && <fieldset><legend>Vidas</legend><Opciones nombre="Vidas" valor={c.vidas} cambiar={(v) => cambiar({ vidas: v })} ops={n('vidas').map((v) => ({ v, t: String(v) }))} /></fieldset>}
    {a.minimoPresion && <fieldset><legend>Tiempo mínimo</legend><Opciones nombre="Tiempo mínimo" valor={c.minimoPresion} cambiar={(v) => cambiar({ minimoPresion: v })} ops={[{ v: 5, t: '5 s' }, { v: 3, t: '3 s, expertos' }]} /></fieldset>}
    {a.maxIntentos && <fieldset><legend>Intentos por desafío</legend><Opciones nombre="Intentos" valor={c.maxIntentos} cambiar={(v) => cambiar({ maxIntentos: v })} ops={n('maxIntentos').map((v) => ({ v, t: v ? `Hasta ${v}` : 'Hasta coincidir' }))} /></fieldset>}
    {a.umbral && <fieldset><legend>Cuántos tienen que coincidir</legend><Opciones nombre="Porcentaje" valor={c.umbral} cambiar={(v) => cambiar({ umbral: v })} ops={n('umbral').map((v) => ({ v, t: `${v}%` }))} /></fieldset>}
    {a.parejas && <fieldset><legend>Armado de parejas</legend><Opciones nombre="Parejas" valor={c.parejas} cambiar={(v) => cambiar({ parejas: v })} ops={[{ v: 'azar', t: 'Al azar' }, { v: 'manual', t: 'Las elige el anfitrión' }]} /></fieldset>}
    {topes.length > 1 && <fieldset><legend>Máximo de jugadores</legend><Opciones nombre="Máximo de jugadores" valor={c.maxJugadores} cambiar={(v) => cambiar({ maxJugadores: v })} ops={topes.map((v) => ({ v, t: String(v) }))} /></fieldset>}
    {c.modo === 'categorias' && <Categorias cats={cats} cambiar={cambiar} />}
    {c.modo !== 'diario' && <button type="button" className="enlace" aria-expanded={mas} onClick={() => setMas(!mas)}>{mas ? 'Menos opciones' : 'Más opciones'}</button>}
    {mas && <>
      {!['pareja', 'visual', 'personalizado', 'diario'].includes(c.modo) && c.contenido === 'palabras' && <fieldset><legend>Dificultad</legend><Opciones nombre="Dificultad" valor={c.dificultad} cambiar={(v) => cambiar({ dificultad: v })} ops={[{ v: 'mixta', t: 'Mixta' }, { v: 'facil', t: 'Fácil' }, { v: 'media', t: 'Media' }, { v: 'dificil', t: 'Difícil' }]} /></fieldset>}
      {c.dificultad === 'mixta' && a.desafios && c.contenido === 'palabras' && !['visual', 'personalizado'].includes(c.modo) && <fieldset><legend>Orden de las rondas</legend><Opciones nombre="Orden" valor={c.orden} cambiar={(v) => cambiar({ orden: v })} ops={[{ v: 'azar', t: 'Al azar' }, { v: 'progresivo', t: 'De fácil a difícil' }]} /></fieldset>}
      {!['categorias', 'pareja', 'visual', 'personalizado', 'diario'].includes(c.modo) && c.contenido === 'palabras' && <Categorias cats={cats} cambiar={cambiar} />}
      <Interruptor nombre="Aceptar plurales" detalle="«Perro» y «perros» cuentan como iguales" valor={c.validacion === 'flexible'} cambiar={(v) => cambiar({ validacion: v ? 'flexible' : 'estricta' })} />
      {c.modo !== 'pareja' && c.contenido === 'palabras' && <Interruptor nombre="Permitir frases" detalle="Respuestas de varias palabras" valor={c.frases} cambiar={(v) => cambiar({ frases: v })} />}
      {c.modo !== 'pareja' && <Interruptor nombre="Permitir repetir palabras" detalle="Usar algo ya dicho en el mismo desafío" valor={c.repetir} cambiar={(v) => cambiar({ repetir: v })} />}
    </>}
  </div>;
}
function Categorias({ cats, cambiar }: { cats: string[]; cambiar: (p: Partial<Config>) => void }) {
  return <fieldset><legend>Categorías</legend><div className="fichas"><button type="button" aria-pressed={!cats.length} className={!cats.length ? 'si' : ''} onClick={() => cambiar({ categorias: [] })}>Todas</button>{Object.entries(CATEGORIAS).map(([k, t]) => <button type="button" key={k} aria-pressed={cats.includes(k)} className={cats.includes(k) ? 'si' : ''} onClick={() => cambiar({ categorias: cats.includes(k) ? cats.filter((x) => x !== k) : [...cats, k] })}>{t}</button>)}</div></fieldset>;
}

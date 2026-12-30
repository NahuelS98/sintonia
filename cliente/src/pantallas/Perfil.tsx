import { useEffect, useState } from 'react';
import { CATALOGO, COLORES, desbloqueada, NOMBRE_RANURA, RANURAS, type Avatar as Av, type Opcion, type Ranura } from '../../../compartido/avatares.ts';
import { FICHAS, nombreCategoria } from '../../../compartido/modos.ts';
import { LOGROS, nivelDe, NIVELES } from '../../../compartido/progreso.ts';
import { limpiarNombre } from '../../../compartido/texto.ts';
import type { Compartida } from '../../../compartido/tipos.ts';
import type { Animo } from '../arte/avatar.ts';
import { accion, traerPerfil, usar } from '../estado.ts';
import { Avatar, Boton, cuantos, cx, Encabezado, Icono } from '../componentes/basicos.tsx';
import { Festejo } from '../componentes/Festejo.tsx';
import { Ondas } from '../componentes/Ondas.tsx';
import { hexDe } from '../../../compartido/avatares.ts';
import { CampoNombre } from './Crear.tsx';

const RATO: Animo[] = ['neutral', 'coincidencia', 'sorprendido', 'pensando', 'enojado', 'confundido'];
export function Editor() {
  const { perfil, setPerfil, volver, servidor, sala } = usar();
  const enSala = !!sala, mio = sala?.jugadores.find((j) => j.id === sala.tu);
  const [av, setAv] = useState<Av>(mio?.avatar ?? perfil.avatar), [nombre, setNombre] = useState(mio?.nombre ?? perfil.nombre);
  const [r, setR] = useState<Ranura | 'color'>('color'), [cara, setCara] = useState(0), [fiesta, setFiesta] = useState(0);
  const nivel = nivelDe(servidor?.stats.xp ?? 0), logros = servidor?.stats.logros ?? [];
  const usados = sala?.jugadores.filter((j) => j.id !== sala.tu).map((j) => j.avatar.color) ?? [];
  const guardar = async () => {
    setPerfil({ avatar: av, nombre: limpiarNombre(nombre) || perfil.nombre });
    if (enSala && sala.fase !== 'LOBBY' && sala.fase !== 'GAME_FINISHED') return volver();
    if (enSala) { const x = await accion('cambiarPerfil', { avatar: av, nombre }); if (!x.ok && x.motivo !== 'color') return; }
    volver();
  };
  return <main className="pantalla editor con-pie"><Encabezado titulo="Tu cerebro" volver={volver} />
    <button className={cx('modelo', `fondo-${av.fondo}`)} onClick={() => setCara((cara + 1) % RATO.length)} aria-label="Ver otra expresión"><Ondas ondas={[{ color: hexDe(av.color), forma: av.onda }]} /><Avatar av={av} animo={RATO[cara]} />{fiesta > 0 && <Festejo key={fiesta} tipo={av.festejo} colores={[hexDe(av.color)]} />}</button>
    <CampoNombre valor={nombre} cambiar={setNombre} />
    <div className="ranuras" role="tablist" aria-label="Qué cambiar">{(['color', ...RANURAS] as const).map((k) => <button key={k} role="tab" aria-selected={r === k} onClick={() => setR(k)}>{k === 'color' ? 'Color' : NOMBRE_RANURA[k]}</button>)}</div>
    {r === 'color' ? <div className="colores grandes">{COLORES.map((c) => <button key={c.id} style={{ '--c': c.hex } as React.CSSProperties} disabled={usados.includes(c.id)} aria-pressed={av.color === c.id} aria-label={c.nombre} onClick={() => setAv({ ...av, color: c.id })}><span>{c.nombre}</span></button>)}</div>
      : <div className="piezas">{(CATALOGO[r] as Opcion[]).map((o) => { const si = desbloqueada(o, nivel, logros); return <button key={o.id} disabled={!si} aria-pressed={av[r] === o.id} onClick={() => { setAv({ ...av, [r]: o.id }); if (r === 'festejo') setFiesta(fiesta + 1); }}>{r === 'onda' ? <Ondas ondas={[{ color: hexDe(av.color), forma: o.id }]} /> : <Avatar av={{ ...av, [r]: o.id }} t={76} sinPiernas />}<span>{o.nombre}</span>{!si && <small><Icono n="candado" t={13} />{o.nivel ? `Nivel ${o.nivel}` : LOGROS.find((l) => l.id === o.logro)?.nombre}</small>}</button>; })}</div>}
    <footer className="pie"><Boton grande bloque tono="menta" onClick={guardar}>Guardar</Boton></footer></main>;
}

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '-');
const top = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0];
export function Estadisticas() {
  const { volver, servidor, perfil, conectado } = usar();
  useEffect(() => { void traerPerfil(); }, []);
  const s = servidor?.stats;
  if (!s) return <main className="pantalla"><Encabezado titulo="Estadísticas" volver={volver} /><p className="nota centrada">{conectado ? 'Cargando…' : 'Hace falta conexión para ver tus estadísticas.'}</p></main>;
  const n = nivelDe(s.xp), sig = NIVELES[n], base = NIVELES[n - 1].xp;
  const datos: [string, string | number][] = [['Partidas jugadas', s.partidas], ['Partidas ganadas', s.ganadas], ['Coincidencias', s.coincidencias], ['Al primer intento', s.primerIntento], ['Promedio de intentos', s.desafios ? (s.intentos / s.desafios).toFixed(1) : '-'], ['Mejor racha', s.mejorRacha], ['Tiempo de respuesta', s.respuestas ? `${(s.msRespuestas / s.respuestas / 1000).toFixed(1)} s` : '-'], ['Categoría favorita', top(s.categorias) ? nombreCategoria(top(s.categorias)!) : '-'], ['Palabra más usada', top(s.palabras) ?? '-'], ['Puntuación máxima', s.puntajeMax], ['Días seguidos', s.dias], ['Récord de supervivencia', s.mejorSupervivencia]];
  return <main className="pantalla"><Encabezado titulo="Estadísticas" volver={volver} />
    <div className="nivel"><Avatar av={perfil.avatar} t={92} /><div><b>Nivel {n}</b><span>{NIVELES[n - 1].nombre}</span><div className="sync-b"><i style={{ width: sig ? `${((s.xp - base) / (sig.xp - base)) * 100}%` : '100%' }} /></div><small>{sig ? `${sig.xp - s.xp} puntos para «${sig.nombre}»` : 'Llegaste al último nivel'}</small></div></div>
    <dl className="tabla">{datos.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <h3>Con quiénes jugaste</h3>{servidor.compartidas.length ? servidor.compartidas.map((c) => <Con key={c.con + c.nombre} c={c} />) : <p className="nota">Cuando termines una partida con alguien, acá vas a ver cuánto coinciden.</p>}
    <p className="nota">Los números hablan del juego, no de las personas.</p></main>;
}
function Con({ c }: { c: Compartida }) {
  const [ab, setAb] = useState(false), sem = Object.entries(c.semanas).sort();
  return <article className="con"><button aria-expanded={ab} onClick={() => setAb(!ab)}>{c.avatar && <Avatar av={c.avatar} t={50} sinPiernas />}<span><b>{c.nombre}</b><small>{cuantos(c.partidas, 'partida', 'partidas')}</small></span><strong>{pct(c.iguales, c.rondas)}<small>en {cuantos(c.rondas, 'ronda', 'rondas')}</small></strong></button>
    {ab && <div><dl className="tabla"><div><dt>Coincidencias</dt><dd>{c.iguales}</dd></div><div><dt>Al primer intento</dt><dd>{pct(c.primer, c.desafios)}</dd></div><div><dt>Mejor racha</dt><dd>{c.mejorRacha}</dd></div><div><dt>Promedio de rondas</dt><dd>{c.desafios ? (c.intentos / c.desafios).toFixed(1) : '-'}</dd></div><div><dt>Mejor categoría</dt><dd>{top(c.categorias) ? nombreCategoria(top(c.categorias)!) : '-'}</dd></div></dl>
      {Object.keys(c.palabras).length > 0 && <p className="pal"><b>Palabras en común</b>{Object.entries(c.palabras).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([p]) => <span key={p}>{p}</span>)}</p>}
      <b>Semana a semana</b><div className="semanas">{sem.map(([f, v]) => <div key={f}><small>{pct(v.iguales, v.rondas)}</small><i style={{ height: `${v.rondas ? 6 + (v.iguales / v.rondas) * 60 : 4}px` }} /><small>{f.slice(8)}/{f.slice(5, 7)}</small></div>)}</div>
      <b>Últimas partidas</b><ul className="ultimas">{c.ultimas.slice(0, 5).map((u, i) => <li key={i}><span>{FICHAS[u.modo].nombre}</span><small>{u.fecha.slice(8)}/{u.fecha.slice(5, 7)}</small><b>{u.iguales} de {u.rondas}</b></li>)}</ul></div>}</article>;
}
export function Logros() {
  const { volver, servidor } = usar(), hechos = servidor?.stats.logros ?? [];
  const premio = (id: string) => RANURAS.flatMap((r) => (CATALOGO[r] as Opcion[]).filter((o) => o.logro === id).map((o) => `${o.nombre}, para ${NOMBRE_RANURA[r].toLowerCase()}`))[0];
  return <main className="pantalla"><Encabezado titulo="Logros" volver={volver} /><p className="nota centrada">{hechos.length} de {LOGROS.length} conseguidos</p>
    <ul className="logros">{LOGROS.map((l) => { const si = hechos.includes(l.id); return <li key={l.id} className={cx(si && 'si')}><span className="med"><Icono n={si ? 'copa' : 'candado'} t={26} /></span><div><b>{l.nombre}</b><p>{l.detalle}</p>{premio(l.id) && <small>Premio: {premio(l.id)}</small>}</div></li>; })}</ul>
    <h3>Niveles</h3><ol className="niveles">{NIVELES.map((n, i) => <li key={n.nombre} className={cx(nivelDe(servidor?.stats.xp ?? 0) >= i + 1 && 'si')}><b>{i + 1}</b>{n.nombre}<small>{RANURAS.flatMap((r) => (CATALOGO[r] as Opcion[]).filter((o) => o.nivel === i + 1).map((o) => o.nombre)).join(', ')}</small></li>)}</ol></main>;
}
export function Diario() {
  const { volver, servidor, ir, avisar } = usar(), d = servidor?.diario, h = d?.hecho;
  useEffect(() => { void traerPerfil(); }, []);
  const jugar = () => { usar.setState({ modoInicial: 'diario' }); ir('crear'); };
  const texto = h && `SINTONÍA diario ${h.fecha.slice(8)}/${h.fecha.slice(5, 7)}\n${h.desafios.map((x, i) => `${i + 1}. ${x.logrado ? '●'.repeat(x.intentos) : '○ sin coincidir'}`).join('\n')}\n${h.desafios.filter((x) => x.logrado).length} de 5 con ${h.con.join(', ')}`;
  return <main className="pantalla con-pie"><Encabezado titulo="Desafío diario" volver={volver} />
    <div className="diario-top"><Icono n="dia" t={46} /><b>{d ? new Intl.DateTimeFormat('es-UY', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(d.fecha + 'T12:00:00Z')) : ''}</b><p>Cinco desafíos, los mismos para todo el mundo. Se juega con al menos otra persona.</p>{!!d?.racha && <strong>{d.racha === 1 ? 'Un día en racha' : `${d.racha} días en racha`}</strong>}</div>
    {h ? <><ul className="diario-r">{h.desafios.map((x, i) => <li key={i} className={cx(x.logrado && 'si')}><b>{i + 1}</b><span>{x.logrado ? cuantos(x.intentos, 'intento', 'intentos') : 'Sin coincidir'}</span><small>{(x.ms / 1000).toFixed(0)} s</small></li>)}</ul><p className="nota centrada">Con {h.con.join(', ')}. {h.desafios.filter((x) => x.logrado).length} de 5 en {(h.ms / 1000).toFixed(0)} segundos.</p></> : <><ul className="diario-r">{[1, 2, 3, 4, 5].map((i) => <li key={i}><b>{i}</b><span>Sin jugar</span></li>)}</ul></>}
    <footer className="pie">{h && <Boton bloque tono="celeste" onClick={async () => { try { if (navigator.share) await navigator.share({ text: texto! }); else { await navigator.clipboard.writeText(texto!); avisar('Resultado copiado, sin las palabras.', 'bien'); } } catch { /* cancelado */ } }}>Compartir sin revelar palabras</Boton>}<Boton grande bloque tono={h ? 'noche' : 'rosa'} onClick={jugar}>{h ? 'Repetir como práctica' : 'Jugar el de hoy'}</Boton></footer></main>;
}

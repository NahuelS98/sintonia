import { useState } from 'react';
import { FICHAS, sanearConfig } from '../../../compartido/modos.ts';
import { hexDe } from '../../../compartido/avatares.ts';
import type { Config, JugadorVista, SalaVista } from '../../../compartido/tipos.ts';
import { accion, salirSala, usar } from '../estado.ts';
import { Avatar, Boton, BotonIcono, cx, Hoja, Icono, Nombre, reloj, useAhora } from '../componentes/basicos.tsx';
import { Ajuste } from '../componentes/Ajuste.tsx';
import { Glifo } from '../componentes/Glifo.tsx';
import { Invitar } from '../componentes/Invitar.tsx';
import { Ondas } from '../componentes/Ondas.tsx';
import { configDe, ListaModos } from './Crear.tsx';

export function SalaEspera({ s }: { s: SalaVista }) {
  const { ir, conjuntos } = usar();
  const [hoja, setHoja] = useState<'invitar' | 'reglas' | 'config' | 'modo' | 'salir' | null>(usar.getState().modoInicial === 'cambiar' ? 'modo' : null);
  const [foco, setFoco] = useState<JugadorVista | null>(null);
  const [primero, setPrimero] = useState<string | null>(null);
  const yo = s.jugadores.find((j) => j.id === s.tu)!, soy = yo.anfitrion, f = FICHAS[s.config.modo], n = s.jugadores.length;
  const cerrar = () => { usar.setState({ modoInicial: null }); setHoja(null); };
  const configurar = (config: Config, conjunto?: object) => accion('configurar', { config, conjunto });
  const enParejas = !!f.pares && s.config.parejas === 'manual' && n >= 2;
  const orden = enParejas ? s.orden.map((id) => s.jugadores.find((j) => j.id === id)!).filter(Boolean) : s.jugadores;
  const tocar = (j: JugadorVista) => {
    if (enParejas && soy) { if (!primero) setPrimero(j.id); else { if (primero !== j.id) void accion('intercambiar', { a: primero, b: j.id }); setPrimero(null); } return; }
    if (j.id === s.tu) ir('editor'); else if (soy) setFoco(j);
  };
  const listos = s.jugadores.filter((j) => j.listo).length;
  return <main className="pantalla sala con-pie">
    <header className="encabezado"><BotonIcono n="fuera" nombre="Salir de la sala" onClick={() => setHoja('salir')} /><h1>{s.nombre}</h1><div className="der"><BotonIcono n="compartir" nombre="Invitar" onClick={() => setHoja('invitar')} /></div></header>
    <button className="tarjeta-codigo" onClick={() => setHoja('invitar')}><small>Código</small><b>{s.codigo}</b><Icono n="qr" t={30} /></button>
    <button className="modo-actual" onClick={() => setHoja(soy ? 'config' : 'reglas')}><Glifo m={s.config.modo} t={46} /><span><b>{f.nombre}</b><small>{resumen(s.config, s)}</small></span>{soy ? <Icono n="ajustes" /> : <em>Reglas</em>}</button>
    {s.resultado?.parcial && s.fase === 'LOBBY' && <button className="aviso-parcial" onClick={() => usar.setState({ visto: 'parcial' })}>La partida se cortó. Ver resultados parciales</button>}
    <section className={cx('universo', `n${n <= 2 ? 2 : n <= 4 ? 4 : n <= 8 ? 8 : 12}`, enParejas && 'en-parejas')} aria-label="Jugadores">
      <Ondas ondas={s.jugadores.map((j) => ({ color: hexDe(j.avatar.color), forma: j.avatar.onda, estado: !j.conectado ? 'apagada' : j.listo ? 'firme' : 'pensando' }))} />
      <ul>{orden.map((j, i) => <li key={j.id} className={cx(!j.conectado && 'cortado', primero === j.id && 'marcado')} style={{ '--i': i } as React.CSSProperties}><button onClick={() => tocar(j)} aria-label={`${j.nombre}${j.anfitrion ? ', anfitrión' : ''}, ${!j.conectado ? 'sin conexión' : j.listo ? 'listo' : 'todavía no está listo'}`}>
        {j.anfitrion && <span className="corona"><Icono n="corona" t={20} /></span>}<Avatar av={j.avatar} animo={!j.conectado ? 'dormido' : j.listo ? 'coincidencia' : 'neutral'} /><Nombre j={j} />
        <small className={cx('estado', j.listo && j.conectado && 'ok')}>{!j.conectado ? <>Sin señal <Cuenta hasta={j.vence} /></> : j.listo ? <><Icono n="tilde" t={14} />Listo</> : j.id === s.tu ? 'Sos vos' : 'Esperando'}</small></button></li>)}
        {n < Math.max(f.min, 2) && Array.from({ length: Math.max(f.min, 2) - n }, (_, i) => <li key={'v' + i} className="vacio"><button onClick={() => setHoja('invitar')}><span className="hueco"><Icono n="mas" t={36} /></span><span className="nombre">Invitar</span></button></li>)}</ul>
    </section>
    {enParejas && <p className="nota centrada">{soy ? (primero ? 'Tocá con quién cambia de lugar.' : 'Tocá dos personas para cambiarlas de pareja.') : 'El anfitrión arma las parejas.'}</p>}
    <footer className="pie"><p role="status" className="nota centrada">{s.impedimento ?? (soy ? 'Todos listos.' : 'Todos listos. Empieza el anfitrión.')}{n > 1 && listos < n && ` ${listos} de ${n}.`}</p>
      <div className="fila"><Boton grande tono={yo.listo ? 'noche' : 'menta'} onClick={() => accion('listo', { si: !yo.listo })}>{yo.listo ? 'No estoy listo' : 'Estoy listo'}</Boton>{soy && <Boton grande disabled={!!s.impedimento && !(s.impedimento.startsWith('Falta que') && listos + (yo.listo ? 0 : 1) === n)} onClick={() => accion('iniciar')}>Empezar</Boton>}</div></footer>
    {hoja === 'invitar' && <Invitar codigo={s.codigo} cerrar={cerrar} />}
    {hoja === 'reglas' && <Hoja titulo={f.nombre} cerrar={cerrar}><Reglas s={s} /></Hoja>}
    {hoja === 'config' && <Hoja titulo="Configurar" cerrar={cerrar}><button className="modo-actual" onClick={() => setHoja('modo')}><Glifo m={s.config.modo} t={46} /><span><b>{f.nombre}</b><small>Cambiar modalidad</small></span><Icono n="cambio" /></button><NombreSala s={s} /><Ajuste c={s.config} minimo={n} conjunto={s.conjunto?.nombre} elegirConjunto={(x) => configurar(s.config, x)} cambiar={(p) => configurar(sanearConfig({ ...s.config, ...p }))} /><Reglas s={s} /></Hoja>}
    {hoja === 'modo' && <Hoja titulo="Cambiar modalidad" cerrar={cerrar}><ListaModos actual={s.config.modo} cantidad={n} elegir={async (m) => { const c = configDe(m); const r = await configurar(c, m === 'personalizado' && !s.conjunto && conjuntos[0] ? conjuntos[0] : undefined); if (r.ok) { usar.setState({ modoInicial: null }); setHoja('config'); } }} /></Hoja>}
    {hoja === 'salir' && <Hoja titulo="¿Salir de la sala?" cerrar={cerrar}><p>{soy && n > 1 ? 'La sala sigue abierta y otra persona pasa a ser anfitriona.' : 'Podés volver a entrar con el mismo código.'}</p><Boton bloque tono="coral" onClick={salirSala}>Salir</Boton></Hoja>}
    {foco && <Hoja titulo={foco.nombre} cerrar={() => setFoco(null)}><div className="centrado"><Avatar av={foco.avatar} t={140} /></div><Boton bloque tono="coral" onClick={async () => { await accion('expulsar', { jugador: foco.id }); setFoco(null); }}>Sacar de la sala</Boton></Hoja>}
  </main>;
}
function NombreSala({ s }: { s: SalaVista }) {
  const [v, set] = useState(s.nombre);
  return <label className="campo">Nombre de la sala<input type="text" value={v} maxLength={24} autoComplete="off" onChange={(e) => set(e.target.value)} onBlur={() => v.trim() && v !== s.nombre && accion('configurar', { config: s.config, nombre: v })} /></label>;
}
export function Cuenta({ hasta }: { hasta: number | null }) { const t = useAhora(500, !!hasta); return hasta ? <>{reloj(hasta - t)}</> : null; }
export function Reglas({ s }: { s: SalaVista }) { return <ol className="reglas">{FICHAS[s.config.modo].reglas.map((r) => <li key={r}>{r}</li>)}</ol>; }
function resumen(c: Config, s: SalaVista) {
  const a = FICHAS[c.modo].ajustes, p: string[] = [];
  if (c.modo === 'personalizado') p.push(s.conjunto?.nombre ?? 'sin conjunto');
  if (a.desafios) p.push(`${c.desafios} ${c.modo === 'pareja' ? 'preguntas' : ['clasico', 'todos', 'parejas'].includes(c.modo) ? (c.desafios === 1 ? 'desafío' : 'desafíos') : 'rondas'}`);
  if (a.segundosTotal) p.push(`${c.segundosTotal / 60} min${c.modo === 'parejas' ? ' cada uno' : ''}`);
  if (a.segundos && c.segundos) p.push(`${c.segundos} s`);
  if (a.vidas) p.push(`${c.vidas} ${c.vidas === 1 ? 'vida' : 'vidas'}`);
  if (a.variante) p.push(c.variante === 'coop' ? 'todos juntos' : 'por puntos');
  return p.join(', ') || FICHAS[c.modo].lema;
}

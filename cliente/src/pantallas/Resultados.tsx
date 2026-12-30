import { useEffect, useRef, useState } from 'react';
import { hexDe } from '../../../compartido/avatares.ts';
import { FICHAS, nombreCategoria } from '../../../compartido/modos.ts';
import type { FilaRanking, Resultado, SalaVista } from '../../../compartido/tipos.ts';
import { accion, salirSala, usar } from '../estado.ts';
import { sonar, vibrar } from '../sonido.ts';
import { Avatar, Boton, BotonIcono, cuantos, cx, Hoja, Icono, Interruptor, mayus, Nombre, Opciones, reloj } from '../componentes/basicos.tsx';
import { Festejo } from '../componentes/Festejo.tsx';
import { copiar, direccion } from '../componentes/Invitar.tsx';
import { Ondas } from '../componentes/Ondas.tsx';
import { Recorrido, textoEstimulo } from '../componentes/Recorrido.tsx';
import { dibujarTarjeta, resumen, titular, unir, type Formato } from '../tarjeta.ts';

export function Resultados({ s, r }: { s: SalaVista; r: Resultado }) {
  const { ir, servidor } = usar();
  const [hoja, setHoja] = useState<'compartir' | 'historial' | 'mas' | null>(null);
  const t = titular(r), gente = r.jugadores, j = (id: string) => gente.find((p) => p.id === id)!;
  const yo = s.jugadores.find((p) => p.id === s.tu)!, mia = r.ranking.find((f) => f.jugadores.includes(s.tu));
  const gano = r.coop ? r.logrados > 0 : mia?.puesto === 1 && mia.puntos > 0, dos = gente.length === 2;
  useEffect(() => { sonar(gano ? 'victoria' : 'fallo'); if (gano) vibrar([30, 50, 30, 50, 90]); }, [r.id]);
  const cerrar = () => usar.setState({ visto: r.id });
  const piden = s.jugadores.filter((p) => p.listo), con = servidor?.compartidas.find((c) => c.nombre === gente.find((p) => p.id !== s.tu)?.nombre);
  const listas = r.desafios.filter((d) => d.rondas.length), iguales = r.desafios.filter((d) => d.logrado).length;
  const previa = r.modo === 'pareja' && con ? con.ultimas.filter((u) => u.modo === 'pareja')[1] : null;
  const cifras: [string, string][] = r.coop
    ? [[r.mecanica === 'cadena' ? 'Desafíos' : 'Coincidencias', r.mecanica === 'cadena' && r.total ? `${r.logrados} de ${r.total}` : String(iguales)], [r.mecanica === 'cadena' ? 'Intentos' : 'Diferentes', String(r.mecanica === 'cadena' ? r.intentos : r.total - iguales)], ['Mejor racha', String(r.mejorRacha)], ['Tiempo', reloj(r.ms)]]
    : [['Tus coincidencias', String(mia?.coincidencias ?? 0)], [r.modo === 'parejas' ? 'Tiempo jugado' : 'Respuestas únicas', r.modo === 'parejas' ? reloj(mia?.ms ?? 0) : String(mia?.unicas ?? 0)], ['Tu mejor ronda', String(mia?.mejorRonda ?? 0)], ['Más afín', mia?.afin && r.modo !== 'parejas' ? j(mia.afin).nombre : '-']];
  return <main className="pantalla fin con-pie">
    {gano && <Festejo tipo={yo.avatar.festejo} colores={gente.map((p) => hexDe(p.avatar.color))} />}
    <header className="encabezado"><BotonIcono n="volver" nombre="Volver a la sala" onClick={cerrar} /><h1>{FICHAS[r.modo].nombre}{r.practica && ' (práctica)'}</h1><div className="der"><BotonIcono n="menu" nombre="Más opciones" onClick={() => setHoja('mas')} /></div></header>
    {r.parcial && <p className="nota centrada">Partida incompleta. Estos son los resultados parciales.</p>}
    {r.coop ? <div className={cx('retrato', dos && 'dos')}><Ondas fase={r.logrados || r.sync ? 'unida' : 'separa'} ondas={gente.map((p) => ({ color: hexDe(p.avatar.color), forma: p.avatar.onda }))} />{gente.map((p) => <figure key={p.id}><Avatar av={p.avatar} animo={r.logrados ? 'victoria' : 'confundido'} sinPiernas={gente.length > 6} /><Nombre j={p} /></figure>)}</div> : <Podio r={r} />}
    <h2 className="titular gana">{t.grande}</h2><p className="bajada">{t.chico}</p><p className="comentario">{r.comentario}</p>
    <dl className="cifras">{cifras.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {r.coop && r.mecanica === 'cadena' && !dos && <p className="nota centrada">Sincronización promedio del grupo: {r.sync}%.</p>}
    {r.mejor && <p className="dato"><b>Mejor coincidencia</b><span>{mayus(r.mejor.texto)}</span><small>{r.mejor.cuantos > 2 && `${r.mejor.cuantos} personas, `}{r.mecanica === 'cadena' ? (r.mejor.intento === 1 ? 'al primer intento' : `en el intento ${r.mejor.intento}`) : 'la misma palabra'}</small></p>}
    {!r.coop && r.popular && <p className="dato"><b>Respuesta más popular</b><span>{mayus(r.popular)}</span></p>}
    {r.inesperada && <p className="dato"><b>Pregunta más inesperada</b><span className="q">{r.inesperada}</span></p>}
    {previa && previa.rondas > 0 && <p className="dato"><b>Comparado con la vez anterior</b><small>Antes {Math.round((previa.iguales / previa.rondas) * 100)}%, ahora {r.sync}%.</small></p>}
    {r.modo === 'pareja' && <p className="nota centrada">Es sólo un juego: no mide compatibilidad.</p>}
    {!r.coop && <section><h3>Posiciones</h3><ol className="posiciones">{r.ranking.map((f) => <li key={f.jugadores.join()} className={cx(f === mia && 'mio')}><em>{f.puesto}</em>{f.jugadores.map((id) => <Avatar key={id} av={j(id).avatar} t={36} sinPiernas />)}<span className="nombre">{unir(f.jugadores.map((id) => j(id).nombre))}</span><small>{cuantos(f.coincidencias, 'acierto', 'aciertos')}</small><b>{f.puntos}</b></li>)}</ol></section>}
    {gente.length > 2 && r.modo !== 'parejas' && r.afinidad.length > 0 && <Matriz r={r} tu={s.tu} />}
    {listas.length > 0 && <section><h3>{r.mecanica === 'cadena' ? 'Recorrido' : 'Ronda por ronda'}</h3><Desafios r={r} max={2} />{listas.length > 2 && <button className="enlace" onClick={() => setHoja('historial')}>Ver las {listas.length} {r.mecanica === 'cadena' ? 'partes' : 'rondas'}</button>}</section>}
    <footer className="pie">{piden.length > 0 && <p className="nota centrada" role="status">{piden.length === s.jugadores.length ? 'Arranca otra…' : `${unir(piden.map((p) => (p.id === s.tu ? 'Vos' : p.nombre)))} ${piden.length > 1 ? 'quieren' : piden[0].id === s.tu ? 'querés' : 'quiere'} revancha.`}</p>}
      <div className="fila"><Boton grande tono={yo.listo ? 'noche' : 'rosa'} disabled={!!s.impedimento && !s.impedimento.startsWith('Falta que')} onClick={() => accion(yo.listo ? 'listo' : 'revancha', { si: false })}>{yo.listo ? 'Esperando…' : 'Revancha'}</Boton><Boton grande tono="celeste" onClick={() => setHoja('compartir')}><Icono n="compartir" />Compartir</Boton></div></footer>
    {hoja === 'compartir' && <Compartir r={r} cerrar={() => setHoja(null)} />}
    {hoja === 'historial' && <Hoja titulo="Historial completo" cerrar={() => setHoja(null)}><Desafios r={r} /></Hoja>}
    {hoja === 'mas' && <Hoja titulo="¿Y ahora?" cerrar={() => setHoja(null)}><div className="columna"><Boton bloque tono="celeste" onClick={cerrar}>Volver a la sala</Boton>{yo.anfitrion && <Boton bloque tono="violeta" onClick={() => { usar.setState({ modoInicial: 'cambiar' }); cerrar(); }}>Cambiar modalidad</Boton>}<Boton bloque tono="amarillo" onClick={async () => { await salirSala(); ir('crear'); }}>Nueva partida</Boton><Boton bloque tono="noche" onClick={() => ir('estadisticas')}>Ver estadísticas</Boton><Boton bloque tono="coral" onClick={salirSala}>Salir</Boton></div></Hoja>}
  </main>;
}
function Podio({ r }: { r: Resultado }) {
  const l = r.ranking.slice(0, 3), orden = [l[1], l[0], l[2]].filter(Boolean) as FilaRanking[];
  return <div className="podio">{orden.map((f) => <div key={f.jugadores.join()} className={`p${f.puesto > 3 ? 3 : f.puesto}`}><div className="arriba">{f.jugadores.map((id) => { const p = r.jugadores.find((x) => x.id === id)!; return <span key={id}><Avatar av={p.avatar} animo={f.puesto === 1 ? 'victoria' : f.puesto === 2 ? 'neutral' : 'esperando'} sinPiernas={f.jugadores.length > 1} /></span>; })}</div><div className="nombre">{unir(f.jugadores.map((id) => r.jugadores.find((x) => x.id === id)!.nombre))}</div><div className="base"><b>{f.puesto}</b><small>{f.puntos}</small></div></div>)}</div>;
}
function Matriz({ r, tu }: { r: Resultado; tu: string }) {
  const de = (a: string, b: string) => r.afinidad.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
  const orden = [...r.jugadores].sort((a, b) => +(b.id === tu) - +(a.id === tu));
  return <section><h3>Quién pensó igual que quién</h3><div className="matriz-c" tabIndex={0} role="region" aria-label="Matriz de coincidencias"><table className="matriz"><thead><tr><td className="nada" />{orden.map((p) => <th key={p.id} scope="col"><Avatar av={p.avatar} t={34} sinPiernas /><span>{p.nombre}</span></th>)}</tr></thead><tbody>{orden.map((a) => <tr key={a.id}><th scope="row"><Avatar av={a.avatar} t={30} sinPiernas /><span>{a.id === tu ? 'Vos' : a.nombre}</span></th>{orden.map((b) => { const x = de(a.id, b.id); if (a === b || !x) return <td key={b.id} className="nada">{a === b ? '' : '-'}</td>; const p = Math.round((x.iguales / x.rondas) * 100); return <td key={b.id} style={{ '--p': p / 100 } as React.CSSProperties}><b>{p}%</b><small>{x.iguales}/{x.rondas}</small></td>; })}</tr>)}</tbody></table></div><p className="nota">Debajo de cada porcentaje, las rondas iguales sobre las que respondieron los dos. Sólo describe esta partida.</p></section>;
}
function Desafios({ r, max }: { r: Resultado; max?: number }) {
  const l = r.desafios.filter((d) => d.rondas.length);
  return <div className="desafios">{(max ? l.slice(-max) : l).map((d, i) => <article key={i}><header>{d.jugadores.length < r.jugadores.length ? unir(d.jugadores.map((id) => r.jugadores.find((p) => p.id === id)!.nombre)) + ', desafío ' + d.numero : r.mecanica === 'cadena' ? `Desafío ${d.numero}` : textoEstimulo(d.inicio)}<small>{d.inicio.categoria !== 'general' && nombreCategoria(d.inicio.categoria)}{r.mecanica === 'cadena' && ` ${d.logrado ? cuantos(d.intentos, 'intento', 'intentos') : 'sin coincidir'}`}</small></header>
    {r.mecanica === 'cadena' ? <Recorrido inicio={d.inicio} rondas={d.rondas} gente={r.jugadores} /> : <ul className="linea-grupos">{d.rondas[0].grupos.map((g, k) => <li key={k} className={cx(g.jugadores.length > 1 && 'une')}><b>{mayus(g.texto)}</b><span>{unir(g.jugadores.map((id) => r.jugadores.find((p) => p.id === id)!.nombre))}</span></li>)}{!d.rondas[0].grupos.length && <li>Nadie respondió</li>}</ul>}</article>)}</div>;
}
function Compartir({ r, cerrar }: { r: Resultado; cerrar: () => void }) {
  const [op, set] = useState({ formato: 'historia' as Formato, nombres: true, respuestas: true, fecha: true, qr: true });
  const [dicho, setDicho] = useState(''), caja = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    let vivo = true;
    void direccion().then((url) => dibujarTarjeta(r, { ...op, url })).then((c) => { if (!vivo) return; cv.current = c; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Tarjeta: ${titular(r).grande} ${titular(r).chico}`); caja.current?.replaceChildren(c); });
    return () => { vivo = false; };
  }, [op]);
  const archivo = () => new Promise<File>((ok, mal) => cv.current ? cv.current.toBlob((b) => (b ? ok(new File([b], `sintonia-${r.modo}-${op.formato}.png`, { type: 'image/png' })) : mal()), 'image/png') : mal());
  const bajar = async () => { const f = await archivo(), a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); setDicho('Imagen descargada.'); };
  return <Hoja titulo="Compartir resultado" cerrar={cerrar} className="compartir"><Opciones nombre="Formato" valor={op.formato} cambiar={(formato) => set({ ...op, formato })} ops={[{ v: 'historia', t: 'Historia' }, { v: 'publicacion', t: 'Publicación' }, { v: 'cuadrado', t: 'Cuadrada' }]} />
    <div ref={caja} className="previa" />
    <div className="fila"><Boton tono="celeste" onClick={() => void bajar().catch(() => setDicho('No se pudo crear la imagen.'))}><Icono n="bajar" />Descargar</Boton><Boton tono="rosa" onClick={async () => { try { const f = await archivo(); if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], title: 'SINTONÍA' }); else { await bajar(); setDicho('Este navegador no comparte imágenes: la descargamos.'); } } catch (e) { if ((e as Error)?.name !== 'AbortError') setDicho('No se pudo compartir. Probá descargarla.'); } }}><Icono n="compartir" />Compartir</Boton></div>
    <Boton bloque tono="noche" onClick={() => { void copiar(resumen(r, op.nombres, op.respuestas)); setDicho('Resumen copiado.'); }}><Icono n="copiar" />Copiar como texto</Boton><p role="status" className="nota centrada">{dicho || 'No se publica nada sin que lo compartas vos.'}</p>
    <Interruptor nombre="Mostrar nombres" valor={op.nombres} cambiar={(nombres) => set({ ...op, nombres })} />{r.modo === 'diario' ? <p className="nota">Las palabras del diario no se muestran, para no arruinárselo a nadie.</p> : <Interruptor nombre="Mostrar respuestas" valor={op.respuestas} cambiar={(respuestas) => set({ ...op, respuestas })} />}<Interruptor nombre="Mostrar fecha" valor={op.fecha} cambiar={(fecha) => set({ ...op, fecha })} /><Interruptor nombre="Código QR del juego" valor={op.qr} cambiar={(qr) => set({ ...op, qr })} /></Hoja>;
}

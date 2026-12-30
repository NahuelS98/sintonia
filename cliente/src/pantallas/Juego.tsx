import { useEffect, useMemo, useRef, useState } from 'react';
import { FICHAS } from '../../../compartido/modos.ts';
import { hexDe } from '../../../compartido/avatares.ts';
import { MAX_FRASE, MAX_PALABRA } from '../../../compartido/texto.ts';
import type { JuegoVista, JugadorVista, RondaVista, SalaVista } from '../../../compartido/tipos.ts';
import type { Animo } from '../arte/avatar.ts';
import { accion, ahora, pedir, salirSala, usar } from '../estado.ts';
import { sonar, tension, vibrar } from '../sonido.ts';
import { Avatar, Boton, BotonIcono, cuantos, cx, Hoja, Icono, Interruptor, mayus, Nombre, reloj, useAhora, useTeclado } from '../componentes/basicos.tsx';
import { categoriaDe, Consigna } from '../componentes/Consigna.tsx';
import { Festejo } from '../componentes/Festejo.tsx';
import { Ondas, type Onda } from '../componentes/Ondas.tsx';
import { Recorrido } from '../componentes/Recorrido.tsx';
import { Cuenta, Reglas } from './Sala.tsx';

type P = { s: SalaVista; j: JuegoVista };
const durRevelar = (j: JuegoVista) => (j.rapido ? 900 : 2700);

export function CuentaInicial({ s }: { s: SalaVista }) {
  const t = useAhora(60), q = (s.cuentaHasta ?? 0) - t, n = Math.ceil((q - 800) / 1000);
  useEffect(() => { if (n > 0 && n <= 3) { sonar('cuenta'); vibrar(15); } else if (n <= 0) sonar('pensar'); }, [n]);
  return <main className="pantalla cuenta" aria-live="assertive"><Ondas fase="acerca" ondas={s.jugadores.map((j) => ({ color: hexDe(j.avatar.color), forma: j.avatar.onda }))} /><b key={n} className={n > 0 ? 'num' : 'ya'}>{n > 0 ? Math.min(3, n) : '¡A PENSAR!'}</b></main>;
}

export function Juego({ s, j }: P) {
  useTeclado();
  const [menu, setMenu] = useState(false);
  const yo = s.jugadores.find((p) => p.id === s.tu)!;
  // En Parejas la escena muestra a la propia pareja; en el resto, a toda la mesa.
  const propia = j.parejas?.find((p) => p.jugadores.includes(s.tu))?.jugadores;
  const mesa = useMemo(() => (propia ? s.jugadores.filter((p) => propia.includes(p.id)) : s.jugadores), [s.jugadores, propia?.join()]);
  const animos = useAnimos(j, mesa);
  const ondas: Onda[] = mesa.map((p) => { const e = j.estados[p.id]; return { color: hexDe(p.avatar.color), forma: p.avatar.onda, estado: e === 'escribiendo' ? 'escribiendo' : e === 'confirmado' || e === 'esperando' ? 'firme' : e === 'pensando' ? 'pensando' : 'apagada' }; });
  const escribe = ['PRESENTING', 'ANSWERING', 'WAITING', 'NEXT_ROUND'].includes(j.fase) && !(j.fase === 'WAITING' && j.estados[s.tu] === 'esperando');
  const e = j.estimulo!;
  useEffect(() => { if (j.fase === 'PRESENTING') { sonar('palabras'); vibrar(12); } }, [j.ronda]);
  useEffect(() => { tension(j.modo === 'presion' && j.limiteDura ? Math.min(1, (22000 - j.limiteDura) / 17000) : j.modo === 'contrarreloj' ? 0.45 : 0); return () => tension(0); }, [j.modo, j.limiteDura]);
  return <main className={cx('pantalla', 'juego', escribe && 'escribiendo', `fase-${j.fase.toLowerCase()}`)}>
    <Tope s={s} j={j} abrir={() => setMenu(true)} />
    {j.desafioParejas ? <CierreParejas s={s} j={j} />
      : j.fase === 'WAITING' && j.estados[s.tu] === 'esperando' ? <EsperaPareja s={s} j={j} />
      : escribe ? <>
        <div className="centro">{categoriaDe(e) && <p className="tema">{categoriaDe(e)}</p>}<Consigna e={e} clave={j.ronda} ondas={ondas} fase="libre" />
          <ul className={cx('mesa', `m${mesa.length <= 2 ? 2 : mesa.length <= 6 ? 6 : 12}`)} aria-label="Estado de los jugadores">{mesa.map((p) => <li key={p.id} className={cx(j.estados[p.id], j.votosSaltar.includes(p.id) && 'pasa')}><Avatar av={p.avatar} animo={animos[p.id]} sinPiernas={mesa.length > 6} /><Nombre j={p} /><Insignia e={j.estados[p.id]} /></li>)}</ul></div>
        <Entrada s={s} j={j} yo={yo} />
      </> : j.fase === 'REVEALING' ? <Revelacion s={s} j={j} mesa={mesa} /> : j.resultado && <ResultadoRonda s={s} j={j} mesa={mesa} r={j.resultado} />}
    {menu && <Menu s={s} j={j} cerrar={() => setMenu(false)} />}
    <Interrupciones s={s} />
  </main>;
}
function Insignia({ e }: { e: string }) {
  const t: Record<string, string> = { pensando: 'Piensa', escribiendo: 'Escribe', confirmado: 'Listo', esperando: 'Espera', espectador: 'Mira', ausente: 'Sin señal' };
  return <small className={cx('insignia', e)}>{e === 'confirmado' && <Icono n="tilde" t={13} />}{t[e]}</small>;
}
/** Expresión de cada personaje según su estado. Quien espera demasiado se duerme. */
function useAnimos(j: JuegoVista, mesa: JugadorVista[]): Record<string, Animo> {
  const desde = useRef<Record<string, number>>({});
  useAhora(2000);
  useMemo(() => { desde.current = {}; }, [j.ronda]);
  const r: Record<string, Animo> = {};
  for (const p of mesa) {
    const e = j.estados[p.id];
    if (e === 'confirmado') desde.current[p.id] ??= Date.now();
    r[p.id] = e === 'ausente' ? 'dormido' : e === 'espectador' ? 'esperando' : e === 'escribiendo' ? 'escribiendo' : e === 'confirmado' ? (Date.now() - desde.current[p.id] > 14000 ? 'dormido' : Date.now() - desde.current[p.id] > 5000 ? 'esperando' : 'confirmado') : 'pensando';
  }
  return r;
}
function Tope({ s, j, abrir }: P & { abrir: () => void }) {
  const f = FICHAS[j.modo], cadena = j.mecanica === 'cadena';
  const t = useAhora(100, !!(j.limite || j.totalLimite));
  const q = j.limite ? Math.max(0, j.limite - t) : null, tot = j.totalLimite ? Math.max(0, j.totalLimite - t) : j.totalResta;
  const seg = q === null ? null : Math.ceil(q / 1000);
  useEffect(() => { if (seg !== null && seg <= 3 && seg > 0 && j.fase === 'ANSWERING') sonar('apuro'); }, [seg]);
  const prop = q !== null && j.limiteDura ? q / j.limiteDura : tot !== null && j.totalDura ? tot / j.totalDura : null;
  const vidas = j.vidas ?? j.vidasDe?.[s.tu] ?? null;
  const pos = j.coop ? null : j.puntos[s.tu];
  return <header className="tope"><div className="tope-1"><div><b>{f.nombre}</b><small>{cadena ? `Desafío ${j.numero}${j.total > 1 ? ` de ${j.total}` : ''}, intento ${j.intento}${j.maxIntentos ? ` de ${j.maxIntentos}` : ''}` : `${j.modo === 'pareja' ? 'Pregunta' : 'Ronda'} ${j.numero}${j.total ? ` de ${j.total}` : ''}`}</small></div>
      {tot !== null && <span className="crono" aria-label="Tiempo total"><Icono n="dia" t={0} />{reloj(tot)}</span>}
      {vidas !== null && <span className="vidas" aria-label={cuantos(vidas, 'vida', 'vidas')}>{Array.from({ length: Math.max(vidas, s.config.vidas) }, (_, i) => <i key={i} className={i < vidas ? 'si' : ''}><Icono n="corazon" t={18} /></i>)}</span>}
      <span className="puntos" key={pos ?? j.logrados} aria-label={pos !== null ? `${pos} puntos` : cuantos(j.logrados, 'coincidencia', 'coincidencias')}>{pos !== null ? pos : j.logrados}<small>{pos !== null ? 'puntos' : j.logrados === 1 ? 'acierto' : 'aciertos'}</small></span><BotonIcono n="menu" nombre="Opciones" onClick={abrir} /></div>
    <div className={cx('tiempo', prop === null && 'libre', seg !== null && seg <= 5 && 'poco')} role={seg !== null ? 'timer' : undefined}><i style={{ transform: `scaleX(${prop ?? 0})` }} />{seg !== null && <b>{seg}</b>}</div></header>;
}

function Entrada({ s, j, yo }: P & { yo: JugadorVista }) {
  const [txt, setTxt] = useState(''), [error, setError] = useState(''), [ocupado, setOcupado] = useState(false);
  const campo = useRef<HTMLInputElement>(null), apagar = useRef(0), activo = useRef(false);
  const abierta = j.fase === 'ANSWERING' && j.juegas, max = j.frases ? MAX_FRASE : MAX_PALABRA;
  useEffect(() => { setTxt(''); setError(''); setOcupado(false); activo.current = false; clearTimeout(apagar.current); }, [j.ronda]);
  // En escritorio el foco va solo; en el celular abrir el teclado queda a criterio de la persona.
  useEffect(() => { if (abierta && matchMedia('(pointer: fine)').matches) campo.current?.focus({ preventScroll: true }); }, [abierta, j.ronda]);
  const latido = () => { if (!activo.current) { activo.current = true; void pedir('escribe', { si: true }); } clearTimeout(apagar.current); apagar.current = window.setTimeout(() => { activo.current = false; void pedir('escribe', { si: false }); }, 1600); };
  const enviar = async () => {
    if (!abierta || ocupado || !txt.trim()) return;
    setOcupado(true);
    const r = await pedir('responder', { ronda: j.ronda, texto: txt });
    setOcupado(false);
    if (r.ok) { clearTimeout(apagar.current); campo.current?.blur(); sonar('confirmar'); vibrar([10, 40, 14]); } else { setError(r.error); vibrar(60); campo.current?.focus(); }
  };
  if (!j.juegas) return <div className="entrada-j"><p className="nota centrada">Te quedaste sin vidas. Mirá cómo sigue.</p></div>;
  if (j.tuRespuesta !== null) {
    const faltan = Object.entries(j.estados).filter(([, e]) => e === 'pensando' || e === 'escribiendo').length;
    return <div className="entrada-j"><div className="enviada"><Icono n="candado" t={20} /><b>{mayus(j.tuRespuesta)}</b></div><p className="nota centrada" role="status">{j.modo === 'parejas' ? 'Falta tu pareja.' : faltan === 1 ? 'Falta una persona.' : faltan ? `Faltan ${faltan} personas.` : 'Conectando…'}</p>{j.puedeSaltar && <Pasar s={s} j={j} />}</div>;
  }
  return <form className="entrada-j" autoComplete="off" onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
    <div className={cx('caja', error && 'mal')}><input ref={campo} type="text" name={`r-${j.ronda}`} value={txt} maxLength={max} disabled={!abierta && j.fase !== 'PRESENTING'} readOnly={!abierta} aria-label="Tu respuesta" aria-describedby="error-r" placeholder={j.estimulo?.tipo === 'pregunta' ? '¿Qué va a poner?' : j.frases ? 'Tu respuesta' : 'Una palabra'} autoComplete="off" autoCorrect="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="send" data-1p-ignore data-lpignore="true" onChange={(e) => { setTxt(e.target.value); setError(''); if (abierta) latido(); sonar('tecla'); }} />
      <Boton type="submit" tono="menta" disabled={!abierta || !txt.trim() || ocupado}>Confirmar</Boton></div>
    <p id="error-r" role="alert" className={error ? 'mal' : 'nota'}>{error || (j.fase === 'PRESENTING' ? 'Miren bien…' : j.modo === 'todos' || (j.mecanica === 'cadena' && s.jugadores.length > 2) ? `Tienen que coincidir ${j.requeridos}. Sin hablar.` : yo && 'Sin hablar. No la vas a poder cambiar.')}</p>
    {j.puedeSaltar && abierta && <Pasar s={s} j={j} />}
  </form>;
}
function Pasar({ s, j }: P) {
  if (j.intento < 3) return null;
  const yo = j.votosSaltar.includes(s.tu), n = j.votosSaltar.length;
  return <button type="button" className="enlace pasar" aria-pressed={yo} onClick={() => accion('saltar')}>{n ? `${yo ? 'Cancelar' : 'Pasar también'} (${n} de ${s.jugadores.filter((x) => x.conectado).length})` : 'Pasar al próximo desafío'}</button>;
}

/** Tarjetas boca abajo, ondas que se acercan y giro simultáneo según el reloj del servidor. */
function Revelacion({ s, j, mesa }: P & { mesa: JugadorVista[] }) {
  const r = j.resultado!, giro = (j.faseHasta ?? ahora()) - durRevelar(j) * 0.4;
  const [vuelta, setVuelta] = useState(() => ahora() >= giro);
  useEffect(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    if (!j.rapido) sonar('conexion');
    if (vuelta) return;
    const t = setTimeout(() => { setVuelta(true); sonar('revelar'); vibrar(20); }, Math.max(0, giro - ahora()));
    return () => clearTimeout(t);
  }, [j.ronda]);
  const dos = mesa.length === 2;
  const ondas: Onda[] = mesa.map((p) => ({ color: hexDe(p.avatar.color), forma: p.avatar.onda }));
  return <div className="centro revelacion" aria-live="polite"><p className="chica-consigna">{j.estimulo && textoCorto(j)}</p><Ondas ondas={ondas} fase={vuelta ? (r.logrado ? 'unida' : 'separa') : 'acerca'} />
    <div className="pulsos" aria-hidden="true">{!vuelta && [0, 1, 2].map((i) => <i key={i} style={{ animationDelay: `${i * (j.rapido ? 0.1 : 0.4)}s` }} />)}</div>
    <ul className={cx('cartas', dos ? 'dos' : mesa.length > 6 ? 'muchas' : 'varias', vuelta && 'vuelta')}>{mesa.map((p, i) => { const x = r.respuestas.find((y) => y.jugador === p.id); const junta = x && r.grupos[x.grupo]?.jugadores.length > 1; return <li key={p.id} style={{ '--c': hexDe(p.avatar.color), '--i': i } as React.CSSProperties}><Avatar av={p.avatar} animo={!vuelta ? 'esperando' : junta ? 'coincidencia' : x ? 'sorprendido' : 'confundido'} sinPiernas /><div className="carta"><div className="frente"><Icono n="wifi" t={dos ? 40 : 26} /></div><div className={cx('dorso', !x && 'nada')}><b className={cx(x && x.texto.length > 9 && 'larga')}>{x && vuelta ? mayus(x.texto) : vuelta ? 'Sin respuesta' : ''}</b></div></div><Nombre j={p} /></li>; })}</ul></div>;
}
const textoCorto = (j: JuegoVista) => { const e = j.estimulo!; return e.tipo === 'pregunta' ? e.texto : e.tipo === 'palabras' ? `${mayus(e.a)} + ${mayus(e.b)}` : null; };

function useSonidoResultado(r: RondaVista, clave: string, vidaMia: boolean) {
  useEffect(() => {
    if (vidaMia) { sonar('vida'); vibrar([80, 60, 120]); }
    else if (r.grupos.some((g) => g.jugadores.length > 1) || r.logrado) { sonar(r.perfecto ? 'perfecta' : 'coincidencia'); vibrar([20, 40, 20, 40, 60]); }
    else { sonar('fallo'); vibrar(40); }
  }, [clave]);
}
function ResultadoRonda({ s, j, mesa, r }: P & { mesa: JugadorVista[]; r: RondaVista }) {
  const vida = r.vidaPerdida.includes('') || r.vidaPerdida.includes(s.tu);
  useSonidoResultado(r, j.ronda + r.aceptada, vida);
  const yo = mesa.find((p) => p.id === s.tu) ?? mesa[0], dos = mesa.length === 2, cadena = j.mecanica === 'cadena';
  const mio = r.respuestas.find((x) => x.jugador === s.tu);
  const titulo = r.logrado && (cadena || r.perfecto) ? (r.aceptada ? '¡Vale como coincidencia!' : '¡EN LA MISMA FRECUENCIA!') : cadena || dos ? (r.respuestas.length ? (r.sync >= 60 && !dos ? 'Casi todos' : 'Todavía no') : 'Nadie respondió') : mio && mio.puntos ? `+${mio.puntos}` : r.respuestas.length ? (mio ? 'Pensaste distinto' : 'Sin respuesta') : 'Nadie respondió';
  const agotado = cadena && !r.logrado && j.maxIntentos > 0 && j.intento >= j.maxIntentos;
  const linea = r.logrado && cadena ? (r.intento === 1 ? 'Al primer intento.' : `En ${r.intento} intentos.`) : agotado ? 'Se terminaron los intentos.' : cadena && r.grupos.length > 1 ? 'Estas dos son las próximas palabras.' : cadena && r.grupos.length === 1 ? 'Queda esa palabra y se suma una nueva.' : cadena ? 'Se repite el par.' : '';
  return <div className={cx('centro', 'resultado', r.logrado && 'si')} aria-live="polite">
    {r.logrado && <Festejo tipo={yo.avatar.festejo} colores={mesa.map((p) => hexDe(p.avatar.color))} />}
    <h2 className={cx('titular', r.logrado && 'gana')}>{titulo}</h2>{linea && <p className="bajada">{linea}</p>}{vida && <p className="mal vida-menos"><Icono n="corazon" t={18} />{r.vidaPerdida.includes('') ? 'El equipo perdió una vida' : 'Perdiste una vida'}</p>}
    {dos ? <div className={cx('duo', r.logrado && 'junta', r.logrado && r.intento === 1 && 'abrazo')}><Ondas fase={r.logrado ? 'unida' : 'separa'} ondas={mesa.map((p) => ({ color: hexDe(p.avatar.color), forma: p.avatar.onda }))} />{mesa.map((p) => { const x = r.respuestas.find((y) => y.jugador === p.id); return <figure key={p.id}><Avatar av={p.avatar} animo={r.logrado ? 'victoria' : x ? (p.id === s.tu ? 'confundido' : 'sorprendido') : 'enojado'} /><figcaption style={{ '--c': hexDe(p.avatar.color) } as React.CSSProperties}>{x ? mayus(x.texto) : 'Sin respuesta'}</figcaption></figure>; })}</div>
      : <><ul className="grupos">{r.grupos.map((g, i) => <li key={i} className={cx(g.jugadores.length > 1 && 'une', i === 0 && g.jugadores.length > 1 && 'mayor', g.jugadores.includes(s.tu) && 'mio')} style={{ '--c': hexDe(s.jugadores.find((p) => p.id === g.jugadores[0])?.avatar.color ?? '') } as React.CSSProperties}><div className="g-t"><b>{mayus(g.texto)}</b><span>{cadena ? cuantos(g.jugadores.length, 'persona', 'personas') : g.puntos ? `+${g.puntos}` : '0'}</span></div><div className="g-a">{g.jugadores.length > 1 && <Ondas fase="unida" ondas={g.jugadores.map((id) => ({ color: hexDe(s.jugadores.find((p) => p.id === id)?.avatar.color ?? '') }))} />}{g.jugadores.map((id) => { const p = s.jugadores.find((q) => q.id === id); return p && <span key={id}><Avatar av={p.avatar} animo={g.jugadores.length > 1 ? 'coincidencia' : 'confundido'} sinPiernas /><Nombre j={p} /></span>; })}</div></li>)}
          {r.sinResponder.length > 0 && <li className="mudos">Sin respuesta: {r.sinResponder.map((id) => s.jugadores.find((p) => p.id === id)?.nombre).filter(Boolean).join(', ')}</li>}</ul>
        {cadena ? <Sync n={r.sync} /> : <Posiciones s={s} j={j} />}</>}
    {cadena && r.logrado && !j.rapido && <Recorrido inicio={j.recorrido[0].estimulo} rondas={j.recorrido} gente={mesa} />}
    {j.equivalencia?.abierta && j.juegas ? <div className="equivale"><p>¿Quisieron decir lo mismo?</p>{j.equivalencia.votos.includes(s.tu) ? <p className="nota">Falta que acepte el otro.</p> : <div className="fila"><Boton tono="menta" onClick={() => accion('equivaler', { acepta: true })}>{j.equivalencia.votos.length ? 'Sí, acepto' : 'Sí, vale'}</Boton><Boton tono="noche" onClick={() => accion('equivaler', { acepta: false })}>No</Boton></div>}</div> : <Seguir s={s} j={j} />}
  </div>;
}
export function Sync({ n }: { n: number }) { return <div className="sync"><div className="sync-b"><i style={{ width: `${n}%` }} /></div><b>{n}%</b><span>de sincronización</span></div>; }
function Seguir({ s, j }: P) {
  if (j.rapido || !j.juegas && !j.desafioParejas) return null;
  const ya = j.siguen.includes(s.tu);
  return <Boton className="seguir" tono={ya ? 'noche' : 'celeste'} disabled={ya} onClick={() => accion('continuar')}>{ya ? 'Esperando al resto…' : 'Seguir'}</Boton>;
}
function Posiciones({ s, j }: P) {
  const orden = [...s.jugadores].sort((a, b) => (j.vidasDe ? (j.vidasDe[b.id] ?? 0) - (j.vidasDe[a.id] ?? 0) : 0) || (j.puntos[b.id] ?? 0) - (j.puntos[a.id] ?? 0));
  const puesto = orden.findIndex((p) => p.id === s.tu), antes = useRef(Number(sessionStorage.getItem('puesto') ?? -1));
  useEffect(() => { if (antes.current >= 0 && puesto < antes.current) sonar('puesto'); sessionStorage.setItem('puesto', String(puesto)); }, []);
  return <ol className="posiciones">{orden.map((p, i) => <li key={p.id} className={cx(p.id === s.tu && 'mio', i > 4 && p.id !== s.tu && 'oculta')}><em>{i && j.puntos[p.id] === j.puntos[orden[i - 1].id] && !j.vidasDe ? '=' : i + 1}</em><Avatar av={p.avatar} t={34} sinPiernas /><Nombre j={p} />{j.vidasDe && <span className="mini-vidas">{cuantos(j.vidasDe[p.id] ?? 0, 'vida', 'vidas')}</span>}<b>{j.puntos[p.id] ?? 0}</b></li>)}</ol>;
}
function EsperaPareja({ s, j }: P) {
  const yo = s.jugadores.find((p) => p.id === s.tu)!, r = j.recorrido.at(-1);
  return <div className="centro resultado"><h2 className="titular gana">{r?.logrado ? '¡Coincidieron!' : 'Cerrado'}</h2><p className="bajada">Esperando a las otras parejas.</p><Avatar av={yo.avatar} animo={r?.logrado ? 'victoria' : 'esperando'} t={150} />
    <ul className="estado-parejas">{j.parejas!.map((p) => <li key={p.jugadores.join()} className={cx(p.listo && 'ok')}>{p.jugadores.map((id) => { const x = s.jugadores.find((q) => q.id === id); return x && <Avatar key={id} av={x.avatar} t={42} sinPiernas />; })}<span>{p.listo ? 'Terminó' : `Va por el intento ${p.intento}`}</span></li>)}</ul></div>;
}
function CierreParejas({ s, j }: P) {
  const l = [...j.desafioParejas!].sort((a, b) => b.puntos - a.puntos || a.ms - b.ms), mia = l.find((d) => d.jugadores.includes(s.tu));
  useEffect(() => { sonar(mia && mia === l[0] && mia.logrado ? 'victoria' : 'coincidencia'); }, [j.numero]);
  return <div className="centro resultado"><h2 className="titular">Desafío {j.numero}</h2><ul className="cierre-parejas">{l.map((d) => { const g = d.jugadores.map((id) => s.jugadores.find((p) => p.id === id)!).filter(Boolean); return <li key={d.jugadores.join()} className={cx(d === mia && 'mio')}><div className="cab">{g.map((p) => <Avatar key={p.id} av={p.avatar} animo={d.logrado ? 'coincidencia' : 'confundido'} t={46} sinPiernas />)}<span>{g.map((p) => p.nombre).join(' y ')}<small>{d.logrado ? `${cuantos(d.intentos, 'intento', 'intentos')}, ${(d.ms / 1000).toFixed(1)} s` : 'No coincidieron'}</small></span><b>+{d.puntos}</b></div><Recorrido inicio={d.inicio} rondas={d.rondas} gente={g} /></li>; })}</ul>
    <Seguir s={s} j={j} /></div>;
}
function Menu({ s, j, cerrar }: P & { cerrar: () => void }) {
  const { ajustes, setAjustes } = usar(), soy = s.jugadores.find((p) => p.id === s.tu)?.anfitrion;
  const [sale, setSale] = useState(false);
  return <Hoja titulo={FICHAS[j.modo].nombre} cerrar={cerrar}><Reglas s={s} /><Interruptor nombre="Sonido" valor={!ajustes.silencio} cambiar={(v) => setAjustes({ silencio: !v })} /><Interruptor nombre="Vibración" valor={ajustes.vibracion} cambiar={(v) => setAjustes({ vibracion: v })} />
    {j.recorrido.length > 0 && j.mecanica === 'cadena' && <><h3>Recorrido</h3><Recorrido inicio={j.recorrido[0].estimulo} rondas={j.recorrido} gente={s.jugadores} /></>}
    {soy && <Boton bloque tono="noche" onClick={() => { void accion('terminar'); cerrar(); }}>Terminar partida para todos</Boton>}
    <Boton bloque tono="coral" onClick={() => (sale ? void salirSala() : setSale(true))}>{sale ? 'Tocá de nuevo para salir' : 'Salir de la partida'}</Boton></Hoja>;
}
function Interrupciones({ s }: { s: SalaVista }) {
  const soy = s.jugadores.find((p) => p.id === s.tu)?.anfitrion;
  const caido = s.pausa && s.jugadores.find((p) => p.id === s.pausa!.jugador), venc = s.jugadores.find((p) => p.vencido);
  if (caido) return <div className="velo" role="alertdialog" aria-label="Partida en pausa"><Avatar av={caido.avatar} animo="dormido" t={150} /><h2>{caido.nombre} perdió la señal</h2><p>La partida está en pausa. Su lugar se guarda <b><Cuenta hasta={s.pausa!.hasta} /></b></p></div>;
  if (venc) return <div className="franja" role="alert"><p>{venc.nombre} no volvió.</p>{soy ? <Boton tono="amarillo" onClick={() => accion('continuarSin', { jugador: venc.id })}>Seguir sin {venc.nombre}</Boton> : <small>El anfitrión decide si siguen.</small>}</div>;
  return null;
}

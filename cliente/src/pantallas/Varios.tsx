import { useRef, useState } from 'react';
import { normalizar } from '../../../compartido/texto.ts';
import type { ConjuntoPropio } from '../../../compartido/tipos.ts';
import { local } from '../local.ts';
import { usar } from '../estado.ts';
import { sonar, vibrar } from '../sonido.ts';
import { aCsv, deCsv } from '../csv.ts';
import { Avatar, Boton, BotonIcono, cuantos, cx, Encabezado, Interruptor, Opciones } from '../componentes/basicos.tsx';
import { Ondas } from '../componentes/Ondas.tsx';
import { AVATAR_BASE } from '../../../compartido/avatares.ts';
import { ListaModos } from './Crear.tsx';
import { FICHAS } from '../../../compartido/modos.ts';
import type { ModoId } from '../../../compartido/tipos.ts';

const PASOS: { t: string; d: string; a: string; b: string; x: string; y: string; une: boolean }[] = [
  { t: 'Aparecen dos palabras', d: 'Las mismas en todos los celulares.', a: 'PLAYA', b: 'FRUTILLA', x: '', y: '', une: false },
  { t: 'Cada uno escribe una', d: 'Algo que una a las dos. En secreto y sin hablar.', a: 'PLAYA', b: 'FRUTILLA', x: 'HELADO', y: 'VERANO', une: false },
  { t: '¿No coincidieron?', d: 'Sus respuestas son las nuevas palabras. Prueben otra vez.', a: 'HELADO', b: 'VERANO', x: 'CALOR', y: 'PLAYA', une: false },
  { t: '¡La misma palabra!', d: 'Están en la misma frecuencia. Cuantos menos intentos, mejor.', a: 'CALOR', b: 'PLAYA', x: 'MAR', y: 'MAR', une: true },
];
export function Ayuda() {
  const { volver, ir } = usar();
  const [i, setI] = useState(0), [modo, setModo] = useState<ModoId | null>(null), p = PASOS[i];
  return <main className="pantalla con-pie"><Encabezado titulo="Cómo jugar" volver={volver} />
    <section className="demo" aria-live="polite"><h2>{p.t}</h2><p>{p.d}</p><div className="demo-p"><span className="palabra a">{p.a}</span><Ondas fase={p.une ? 'unida' : 'libre'} ondas={[{ color: '#FF739D' }, { color: '#63DFFF' }]} /><span className="palabra b">{p.b}</span></div>
      <div className="demo-j"><figure><Avatar av={AVATAR_BASE} animo={p.une ? 'victoria' : p.x ? 'confirmado' : 'pensando'} /><figcaption style={{ '--c': '#FF739D' } as React.CSSProperties}>{p.x || '…'}</figcaption></figure><figure><Avatar av={{ ...AVATAR_BASE, color: 'celeste' }} animo={p.une ? 'victoria' : p.y ? 'confirmado' : 'pensando'} /><figcaption style={{ '--c': '#63DFFF' } as React.CSSProperties}>{p.y || '…'}</figcaption></figure></div>
      <div className="fila"><Boton tono="noche" disabled={!i} onClick={() => setI(i - 1)}>Atrás</Boton>{i < 3 ? <Boton tono="celeste" onClick={() => setI(i + 1)}>Siguiente</Boton> : <Boton tono="menta" onClick={() => ir('crear')}>A jugar</Boton>}</div></section>
    <ul className="reglas"><li>No distingue mayúsculas ni tildes: «Árbol» es «arbol». La Ñ sí cuenta.</li><li>Los sinónimos no valen: «auto» no es «coche».</li><li>No se puede usar ninguna de las dos palabras en pantalla.</li></ul>
    <h3>Modalidades</h3><ListaModos actual={modo ?? undefined} elegir={(m) => setModo(m === modo ? null : m)} />{modo && <div className="franja-modo" role="status"><b>{FICHAS[modo].nombre}</b><ol className="reglas">{FICHAS[modo].reglas.map((r) => <li key={r}>{r}</li>)}</ol><Boton bloque onClick={() => { usar.setState({ modoInicial: modo }); ir('crear'); }}>Crear esta partida</Boton><BotonIcono n="cerrar" nombre="Cerrar" onClick={() => setModo(null)} /></div>}</main>;
}
export function Ajustes() {
  const { volver, ajustes: a, setAjustes } = usar();
  const vol = (n: string, k: 'musica' | 'efectos') => <label className="volumen"><b>{n}</b><input type="range" min={0} max={1} step={0.05} value={a[k]} onChange={(e) => setAjustes({ [k]: +e.target.value })} onPointerUp={() => k === 'efectos' && sonar('confirmar')} /><span>{Math.round(a[k] * 100)}%</span></label>;
  return <main className="pantalla"><Encabezado titulo="Configuración" volver={volver} />
    <h3>Sonido</h3><Interruptor nombre="Sonido general" valor={!a.silencio} cambiar={(v) => setAjustes({ silencio: !v })} />{vol('Música', 'musica')}{vol('Efectos', 'efectos')}<Interruptor nombre="Vibración" detalle="Si tu dispositivo la admite" valor={a.vibracion} cambiar={(v) => { setAjustes({ vibracion: v }); if (v) setTimeout(() => vibrar(40), 50); }} />
    <h3>Pantalla</h3><Opciones nombre="Animaciones" valor={a.movimiento} cambiar={(movimiento) => setAjustes({ movimiento })} ops={[{ v: 'auto', t: 'Animaciones completas' }, { v: 'reducido', t: 'Reducidas' }]} /><p className="nota">Si tu dispositivo pide menos movimiento, se reducen solas.</p><Interruptor nombre="Alto contraste" valor={a.contraste} cambiar={(contraste) => setAjustes({ contraste })} /></main>;
}

const TIPOS = [['pares', 'Pares'], ['palabras', 'Palabras'], ['preguntas', 'Preguntas'], ['prohibidas', 'Prohibidas']] as const;
type Tipo = (typeof TIPOS)[number][0];
const bajar = (n: string, t: string, m: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: m })); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); };
export function Conjuntos() {
  const { volver, conjuntos, setConjuntos, avisar } = usar();
  const [id, setId] = useState<string | null>(null), [tipo, setTipo] = useState<Tipo>('pares'), [a, setA] = useState(''), [b, setB] = useState(''), [cat, setCat] = useState(''), [borra, setBorra] = useState(false);
  const arch = useRef<HTMLInputElement>(null), campo = useRef<HTMLInputElement>(null);
  const c = conjuntos.find((x) => x.id === id);
  const poner = (x: ConjuntoPropio) => setConjuntos(conjuntos.map((y) => (y.id === x.id ? x : y)));
  const nuevo = (x?: Partial<ConjuntoPropio>) => { const n: ConjuntoPropio = { id: local.nuevoId(), nombre: 'Nuestro conjunto', palabras: [], pares: [], preguntas: [], prohibidas: [], ...x }; setConjuntos([...conjuntos, n]); setId(n.id); };
  const importar = async (f?: File) => {
    if (!f) return;
    if (f.size > 500_000) return avisar('El archivo es demasiado grande.');
    const r = deCsv(await f.text());
    if (!r.total) return avisar('No encontramos palabras. Revisá que tenga las columnas tipo, texto_a, texto_b y categoria.');
    if (c) poner({ ...c, palabras: [...new Set([...c.palabras, ...r.palabras])], pares: [...c.pares, ...r.pares], preguntas: [...c.preguntas, ...r.preguntas], prohibidas: [...new Set([...c.prohibidas, ...r.prohibidas])] });
    else nuevo({ nombre: f.name.replace(/\.csv$/i, '').slice(0, 32), palabras: r.palabras, pares: r.pares, preguntas: r.preguntas, prohibidas: r.prohibidas });
    avisar(`${cuantos(r.total, 'fila importada', 'filas importadas')}${r.malas ? `, ${r.malas} con errores` : ''}.`, 'bien');
  };
  const entrada = <input ref={arch} type="file" accept=".csv,text/csv" hidden onChange={(e) => { void importar(e.target.files?.[0]); e.target.value = ''; }} />;
  if (!c) return <main className="pantalla con-pie"><Encabezado titulo="Conjuntos propios" volver={volver} />{entrada}
    {conjuntos.length ? <ul className="modos">{conjuntos.map((x) => <li key={x.id}><button onClick={() => { setId(x.id); setBorra(false); }}><span><b>{x.nombre}</b><small>{cuantos(x.pares.length, 'par', 'pares')}, {cuantos(x.palabras.length, 'palabra', 'palabras')}, {cuantos(x.preguntas.length, 'pregunta', 'preguntas')}</small></span></button></li>)}</ul> : <div className="vacio-g"><Avatar av={{ ...AVATAR_BASE, color: 'lavanda' }} animo="pensando" t={150} /><p>Armen partidas con sus propias palabras: la familia, los amigos, el cuadro, las vacaciones.</p></div>}
    <footer className="pie"><Boton grande bloque onClick={() => nuevo()}>Crear conjunto</Boton><Boton bloque tono="noche" onClick={() => arch.current?.click()}>Importar CSV</Boton></footer></main>;
  const lista: { t: string; cat?: string }[] = tipo === 'pares' ? c.pares.map((p) => ({ t: `${p.a} + ${p.b}`, cat: p.categoria })) : tipo === 'preguntas' ? c.preguntas.map((p) => ({ t: p.texto, cat: p.categoria })) : c[tipo].map((t) => ({ t }));
  const sumar = () => {
    const x = a.trim(), y = b.trim(), categoria = cat.trim() || undefined;
    if (!x || (tipo === 'pares' && !y)) return;
    if (tipo === 'pares') { if (normalizar(x) === normalizar(y)) return avisar('Las dos palabras tienen que ser distintas.'); const k = (p: { a: string; b: string }) => [normalizar(p.a), normalizar(p.b)].sort().join('|'); if (c.pares.some((p) => k(p) === k({ a: x, b: y }))) return avisar('Ese par ya está.'); poner({ ...c, pares: [...c.pares, { a: x, b: y, categoria }] }); }
    else if (tipo === 'preguntas') poner({ ...c, preguntas: [...c.preguntas, { texto: x, categoria }] });
    else { if (c[tipo].some((t) => normalizar(t) === normalizar(x))) return avisar('Esa palabra ya está.'); poner({ ...c, [tipo]: [...c[tipo], x] }); }
    setA(''); setB(''); campo.current?.focus();
  };
  const editar = (i: number) => { if (tipo === 'pares') { setA(c.pares[i].a); setB(c.pares[i].b); setCat(c.pares[i].categoria ?? ''); } else if (tipo === 'preguntas') { setA(c.preguntas[i].texto); setCat(c.preguntas[i].categoria ?? ''); } else setA(c[tipo][i]); quitar(i); campo.current?.focus(); };
  const quitar = (i: number) => poner({ ...c, [tipo]: (c[tipo] as unknown[]).filter((_, k) => k !== i) });
  return <main className="pantalla"><Encabezado titulo="Editar conjunto" volver={() => setId(null)} />{entrada}
    <label className="campo">Nombre<input type="text" value={c.nombre} maxLength={32} autoComplete="off" onChange={(e) => poner({ ...c, nombre: e.target.value })} /></label>
    <Opciones nombre="Tipo" valor={tipo} cambiar={(t) => { setTipo(t); setA(''); setB(''); }} ops={TIPOS.map(([v, t]) => ({ v, t: `${t} ${c[v].length}` }))} />
    <form className="sumar" onSubmit={(e) => { e.preventDefault(); sumar(); }}><input ref={campo} type="text" aria-label={tipo === 'preguntas' ? 'Pregunta' : 'Palabra'} value={a} maxLength={tipo === 'preguntas' ? 120 : 24} autoComplete="off" placeholder={{ pares: 'Tía Marta', palabras: 'Piriápolis', preguntas: '¿Quién quemó el asado?', prohibidas: 'Asado' }[tipo]} onChange={(e) => setA(e.target.value)} />{tipo === 'pares' && <input type="text" aria-label="Segunda palabra" value={b} maxLength={24} autoComplete="off" placeholder="Domingo" onChange={(e) => setB(e.target.value)} />}{(tipo === 'pares' || tipo === 'preguntas') && <input type="text" aria-label="Categoría" value={cat} maxLength={24} autoComplete="off" placeholder="Categoría (opcional)" onChange={(e) => setCat(e.target.value)} />}<Boton type="submit" tono="menta" disabled={!a.trim() || (tipo === 'pares' && !b.trim())}>Agregar</Boton></form>
    <ul className="elementos">{lista.map((x, i) => <li key={i}><span>{x.t}{x.cat && <small>{x.cat}</small>}</span><BotonIcono n="lapiz" nombre={`Editar ${x.t}`} onClick={() => editar(i)} /><BotonIcono n="basura" nombre={`Quitar ${x.t}`} onClick={() => quitar(i)} /></li>)}{!lista.length && <li className="nota">{tipo === 'prohibidas' ? 'Lo que agregues acá no se va a poder usar como respuesta.' : 'Todavía no hay nada acá.'}</li>}</ul>
    <div className={cx('fila', 'envuelve')}><Boton tono="noche" onClick={() => arch.current?.click()}>Importar CSV</Boton><Boton tono="noche" onClick={() => bajar(`${c.nombre}.csv`, '\ufeff' + aCsv(c), 'text/csv;charset=utf-8')}>Exportar CSV</Boton><Boton tono="noche" onClick={() => bajar(`${c.nombre}.json`, JSON.stringify(c, null, 2), 'application/json')}>Exportar JSON</Boton></div>
    <Boton bloque tono="coral" onClick={() => { if (!borra) return setBorra(true); setConjuntos(conjuntos.filter((x) => x.id !== c.id)); setId(null); }}>{borra ? 'Tocá de nuevo para borrarlo' : 'Borrar conjunto'}</Boton></main>;
}

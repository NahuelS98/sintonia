import { randomInt } from 'node:crypto';
import { sanearConfig } from '../compartido/modos.ts';
import { limpiar } from '../compartido/texto.ts';
import type { Resultado } from '../compartido/tipos.ts';
import { ACCIONES } from './acciones.ts';
import { AlmacenMemoria } from './almacen-memoria.ts';
import { azarDe } from './azar.ts';
import { fechaDe, Registro } from './estadisticas.ts';
import type { Tiempos } from './partida.ts';
import { Sala, sanearConjunto, type Perfil, type R, type RegistroSala, type SalaGuardada } from './sala.ts';
import { ALFABETO, codigoValido, LARGO } from './codigos.ts';
import { MotorVirtual, REAL, usarMotor } from './tiempo.ts';

/**
 * Versión sin proceso permanente. De cada sala se guarda una copia fuera de partida y los eventos
 * posteriores. Cada pedido los vuelve a recorrer con un reloj virtual, así que el motor y las reglas
 * son exactamente los mismos que en Node. Los relojes que vencieron se cumplen en su hora exacta.
 */
interface Evento { t: number; q: string; a: string; d: unknown; s: string; x?: { id?: string; llave?: string; hechos?: string[] } }
export interface DocSala {
  base: SalaGuardada | null; baseT: number; eventos: Evento[]; avisado: number; registradas: string[];
  niveles: Record<string, { nivel: number; logros: string[] }>; hechos: string[];
}
export interface BaseDatos {
  leer(codigo: string): Promise<{ version: number; doc: DocSala } | null>;
  crear(codigo: string, doc: DocSala): Promise<boolean>;
  /** Guarda sólo si nadie guardó antes. */
  guardar(codigo: string, version: number, doc: DocSala): Promise<boolean>;
  borrar(codigo: string, version: number): Promise<boolean>;
  /** Claves "tabla/clave". Un asterisco final trae todas las que empiezan así. */
  leerDocs(claves: string[]): Promise<Record<string, unknown>>;
  guardarDocs(docs: Record<string, unknown>): Promise<void>;
}
export interface Mensaje { canal: string; dato: unknown }
export interface Entorno { bd: BaseDatos; difundir(m: Mensaje[]): Promise<void>; tiempos?: Tiempos; ahora?: () => number }
export interface Pedido { a?: unknown; d?: unknown; sesion?: { codigo?: unknown; llave?: unknown } | null }
export interface VistaNube { n: number; v: ReturnType<Sala['verComo']>; proximo: number | null; logros?: string[] }

const no = (error: string, motivo?: string) => ({ ok: false as const, error, motivo });
const PERFIL = /^[\w-]{16,64}$/;
/** Canal privado de cada jugador: sólo lo conoce quien tiene su llave. */
export const canalDe = (llave: string) => `j-${llave.slice(0, 20)}`;
export const canalSala = (codigo: string) => `s-${codigo}`;

function reconstruir(doc: DocSala, tiempos?: Tiempos) {
  const m = new MotorVirtual(doc.baseT);
  usarMotor(m);
  const fines: { r: Resultado; perfiles: Map<string, string | null> }[] = [];
  let vacia = false;
  const registro: RegistroSala = {
    nivel: (p) => (p && doc.niveles[p]) || { nivel: 1, logros: [] },
    vista: (p) => ({ diario: { hecho: doc.hechos.includes(p) ? {} : null } }) as ReturnType<Registro['vista']>,
    registrar: (r, perfiles) => { fines.push({ r, perfiles: new Map(perfiles) }); return new Map(); },
  };
  const sala = Sala.restaurar(doc.base!, { registro, tiempos, emitir: () => {}, vacia: () => { vacia = true; } });
  const aplicar = (e: Evento): R<object> => {
    m.avanzar(e.t);
    m.fuente = azarDe(e.s); m.proximoId = e.x?.id ?? null; m.proximaLlave = e.x?.llave ?? null;
    if (e.x?.hechos) doc.hechos = e.x.hechos;
    let r: R<object> | void;
    if (e.a === 'entrar') r = sala.entrar(e.d as Perfil);
    else if (e.a === 'salir') r = sala.sacar(e.q);
    else if (e.a === 'cayo') r = sala.desconectar(e.q);
    else if (e.a === 'volver') { sala.volver(e.q); r = { ok: true }; }
    else r = ACCIONES[e.a](sala, e.q, e.d as Record<string, unknown>);
    m.proximoId = m.proximaLlave = null;
    return r ?? { ok: true };
  };
  doc.eventos.forEach(aplicar);
  return { m, sala, aplicar, fines, estaVacia: () => vacia };
}

/** Lee sólo los documentos que hacen falta, corre el registro de siempre y devuelve lo que cambió. */
async function conRegistro<T>(bd: BaseDatos, claves: string[], fn: (r: Registro) => T): Promise<{ r: T; cambios: Record<string, unknown> }> {
  const mem = new AlmacenMemoria(), cambios: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(await bd.leerDocs(claves))) { const i = k.indexOf('/'); mem.guardar(k.slice(0, i), k.slice(i + 1), v); }
  const poner = mem.guardar.bind(mem);
  mem.guardar = (t, k, d) => { poner(t, k, d); cambios[`${t}/${k}`] = structuredClone(d); };
  return { r: fn(new Registro(mem)), cambios };
}

export async function manejar(p: Pedido, en: Entorno): Promise<{ r: R<object>; v?: VistaNube }> {
  const a = String(p.a ?? ''), d = (p.d && typeof p.d === 'object' ? p.d : {}) as Record<string, unknown>;
  const { bd } = en, reloj = en.ahora ?? Date.now;
  if (a === 'hola') return { r: { ok: true } };
  if (a === 'perfil') {
    if (typeof d.id !== 'string' || !PERFIL.test(d.id)) return { r: { ok: true } };
    const id = d.id;
    usarMotor(REAL);
    const { r } = await conRegistro(bd, [`perfiles/${id}`, `compartidas/${id}|*`, `diario/${id}|*`], (reg) => { usarMotor(REAL); return reg.vista(id); });
    return { r: { ok: true, ...r } };
  }
  const nuevaLlave = () => REAL.llave() + REAL.id();
  const semilla = () => REAL.llave();
  const pideCodigo = a === 'consultar' || a === 'entrar';

  let codigo = String((pideCodigo ? d.codigo : p.sesion?.codigo) ?? '').trim().toUpperCase();
  if (a === 'crear') {
    const perfil = (d.perfil ?? {}) as Perfil, id = typeof perfil.id === 'string' && PERFIL.test(perfil.id) ? perfil.id : null;
    const niveles = await nivelesDe(bd, id);
    const config = sanearConfig(d.config), x = { id: REAL.id(), llave: nuevaLlave() };
    for (let i = 0; i < 5; i++) {
      codigo = Array.from({ length: LARGO }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');
      const doc: DocSala = { base: { codigo, nombre: typeof d.nombre === 'string' ? [...limpiar(d.nombre)].slice(0, 24).join('') : '', config, fase: 'LOBBY', anfitrion: '', orden: [], conjunto: d.conjunto ? sanearConjunto(d.conjunto) : null, resultado: null, miembros: [] }, baseT: reloj(), eventos: [], avisado: 0, registradas: [], niveles, hechos: [] };
      const s = reconstruir(doc, en.tiempos);
      const r = s.aplicar({ t: s.m.t, q: '', a: 'entrar', d: perfil, s: semilla(), x });
      if (!r.ok) return { r };
      s.sala.nombre ||= `Sala de ${s.sala.miembros[0].nombre}`.slice(0, 24);
      doc.base = s.sala.volcar();
      const v = { n: 1, v: s.sala.verComo(x.id), proximo: s.m.proximo };
      if (await bd.crear(codigo, doc)) return { r: { ok: true, ...x, codigo } as R<object>, v };
    }
    return { r: no('No se pudo crear la sala. Probá de nuevo.') };
  }
  if (!codigoValido(codigo)) return { r: pideCodigo ? no('El código tiene seis letras o números. Revisalo.', 'codigo') : no('Ya no estás en esa sala.', 'fuera') };

  for (let intento = 0; intento < 12; intento++) {
    if (intento) await new Promise((ok) => setTimeout(ok, 15 + Math.random() * 40 * intento));
    const fila = await bd.leer(codigo);
    if (!fila) return { r: pideCodigo ? no('No hay ninguna sala con ese código.', 'inexistente') : no('Tu lugar en esa sala ya se liberó.', 'fuera') };
    const doc = fila.doc;
    // Lo que haya que leer aparte se lee antes de tocar el motor: desde acá hasta guardar no hay esperas.
    const perfil = (d.perfil ?? {}) as Perfil, pid = a === 'entrar' && typeof perfil.id === 'string' && PERFIL.test(perfil.id) ? perfil.id : null;
    if (pid) Object.assign(doc.niveles, await nivelesDe(bd, pid));
    let s = reconstruir(doc, en.tiempos);
    const previa = s.sala;
    s.m.avanzar(Math.max(reloj(), doc.eventos.at(-1)?.t ?? 0));

    if (a === 'consultar') {
      const mio = previa.miembros.find((m) => m.perfil && m.perfil === d.perfil && !m.conectado);
      if (s.estaVacia()) return { r: no('No hay ninguna sala con ese código.', 'inexistente') };
      if (!mio && previa.enPartida) return { r: no('La partida ya comenzó. Esperá a que termine para entrar.', 'comenzada') };
      if (!mio && previa.miembros.length >= previa.config.maxJugadores) return { r: no('La sala está completa.', 'completa') };
      return { r: { ok: true, nombre: previa.nombre, modo: previa.config.modo, jugadores: previa.miembros.length, max: previa.config.maxJugadores, colores: previa.miembros.map((m) => m.avatar.color), vuelve: !!mio } as R<object> };
    }
    let yo = previa.miembros.find((m) => m.llave === p.sesion?.llave);
    if (a !== 'entrar' && !yo) {
      // El vencimiento del lugar puede no haberse guardado todavía.
      return { r: no('Tu lugar en esa sala ya se liberó.', 'fuera') };
    }

    let r: R<object> = { ok: true };
    const antes = previa.miembros.map((m) => ({ id: m.id, llave: m.llave }));
    const t = s.m.t;
    let cambio = s.m.ultimoDisparo > doc.avisado;
    let ev: Evento | null = null;
    // Un pedido atrasado de quien se cortó no lo da por presente: para volver hay que reconectar.
    if (a === 'tic') ev = null;
    else if (a === 'entrar') ev = { t, q: '', a, d: perfil, s: semilla(), x: { id: REAL.id(), llave: nuevaLlave() } };
    else if (a === 'reconectar') { if (!yo!.conectado) ev = { t, q: yo!.id, a: 'volver', d: null, s: semilla() }; }
    else if (a === 'cayo') {
      const otro = previa.de(String(d.jugador));
      if (!otro || otro.id === yo!.id || !otro.conectado) return { r };
      ev = { t, q: otro.id, a, d: null, s: semilla() };
    } else if (a === 'salir') ev = { t, q: yo!.id, a, d: null, s: semilla() };
    else if (a !== 'escribe' && Object.hasOwn(ACCIONES, a)) ev = { t, q: yo!.id, a, d, s: semilla() };
    else return { r: no('Pedido desconocido.') };

    if (ev && (a === 'iniciar' || a === 'revancha') && previa.config.modo === 'diario') {
      const hoy = fechaDe(t), claves = previa.miembros.filter((m) => m.perfil).map((m) => `diario/${m.perfil}|${hoy}`);
      const hay = await bd.leerDocs(claves);
      ev.x = { hechos: Object.keys(hay).map((k) => k.slice('diario/'.length).split('|')[0]) };
      s = reconstruir(doc, en.tiempos); s.m.avanzar(t); // otro pedido pudo usar el motor durante la espera
      yo = s.sala.miembros.find((m) => m.llave === p.sesion?.llave);
    }
    const { sala, m } = s;
    const compactar = () => { doc.base = sala.volcar(); doc.baseT = m.t; doc.eventos = []; };
    if (ev) {
      if (!sala.enPartida) compactar();
      m.sucio = false;
      r = s.aplicar(ev);
      if (r.ok || m.sucio) { doc.eventos.push(ev); cambio ||= m.sucio; }
    }
    const idMio = a === 'entrar' ? (r.ok ? (r as unknown as { id: string }).id : null) : yo!.id;
    if (!cambio) return { r, v: idMio ? { n: fila.version, v: sala.verComo(idMio), proximo: m.proximo } : undefined };

    if (s.estaVacia()) { if (await bd.borrar(codigo, fila.version)) return { r }; continue; }
    // Vistas y copia se arman acá, en un solo paso; después puede haber esperas.
    const nuevas = s.fines.filter((f) => !doc.registradas.includes(f.r.id));
    let docs: Record<string, unknown> = {};
    const logros = new Map<string, string[]>();
    const miembros = sala.miembros.map((x) => ({ id: x.id, llave: x.llave, conectado: x.conectado, perfil: x.perfil }));
    const proximo = m.proximo;
    const libre = !sala.enPartida;
    if (libre) compactar();
    const vistas = new Map(miembros.map((x) => [x.id, sala.verComo(x.id)]));
    doc.avisado = m.t;
    for (const { r: res, perfiles } of nuevas) {
      const ps = [...perfiles.values()].filter((x): x is string => !!x);
      const claves = ps.flatMap((x) => [`perfiles/${x}`, `diario/${x}|${res.fecha}`, ...ps.filter((y) => y !== x).map((y) => `compartidas/${x}|${y}`)]);
      const { r: n, cambios } = await conRegistro(bd, claves, (reg) => {
        const l = reg.registrar(res, perfiles);
        for (const x of ps) doc.niveles[x] = reg.nivel(x);
        return l;
      });
      docs = { ...docs, ...cambios };
      n.forEach((l, id) => l.length && logros.set(id, l));
      doc.registradas = [...doc.registradas, res.id].slice(-20);
    }
    if (nuevas.length) {
      const nivel = (id: string) => { const q = miembros.find((x) => x.id === id)?.perfil; return (q && doc.niveles[q]?.nivel) || 1; };
      if (libre) for (const x of doc.base!.miembros) x.nivel = nivel(x.id);
      for (const v of vistas.values()) for (const j of v.jugadores) j.nivel = nivel(j.id);
    }
    if (!(await bd.guardar(codigo, fila.version, doc))) continue;
    if (nuevas.length) await bd.guardarDocs(docs);
    const n = fila.version + 1;
    const sobre = (id: string): VistaNube => ({ n, v: vistas.get(id)!, proximo, ...(logros.has(id) ? { logros: logros.get(id) } : {}) });
    const echados = antes.filter((x) => !miembros.some((y) => y.id === x.id) && x.id !== idMio);
    await en.difundir([...miembros.filter((x) => x.conectado && x.id !== idMio).map((x) => ({ canal: canalDe(x.llave), dato: sobre(x.id) })), ...echados.map((x) => ({ canal: canalDe(x.llave), dato: { fuera: a === 'expulsar' } }))]);
    return { r: a === 'entrar' && r.ok ? ({ ...r, codigo } as R<object>) : r, v: idMio && vistas.has(idMio) ? sobre(idMio) : undefined };
  }
  return { r: no('Hay mucho movimiento en la sala. Probá de nuevo.') };
}
async function nivelesDe(bd: BaseDatos, id: string | null) {
  if (!id) return {};
  const { r } = await conRegistro(bd, [`perfiles/${id}`], (reg) => reg.nivel(id));
  return { [id]: r };
}

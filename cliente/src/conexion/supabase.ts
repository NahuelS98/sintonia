import { RealtimeClient, type RealtimeChannel } from '@supabase/realtime-js';
import type { SalaVista } from '../../../compartido/tipos.ts';
import type { Sesion } from '../local.ts';
import type { Conexion, Evento } from './tipos.ts';

const URL_ = import.meta.env.VITE_SUPABASE_URL as string, CLAVE = import.meta.env.VITE_SUPABASE_CLAVE as string;
const FUNCION = `${URL_}/functions/v1/juego?forceFunctionRegion=${import.meta.env.VITE_SUPABASE_REGION}`;
interface Sobre { n: number; v: SalaVista; proximo: number | null; logros?: string[]; fuera?: boolean; pedir?: boolean }

const oyentes: Partial<Record<Evento, ((x: any) => void)[]>> = {};
const avisar = (e: Evento, x?: unknown) => oyentes[e]?.forEach((f) => f(x));
const tiempoReal = new RealtimeClient(`${URL_.replace(/^http/, 'ws')}/realtime/v1`, { params: { apikey: CLAVE }, heartbeatIntervalMs: 12_000 });

let activa = false, reintento = 0;
let sesion: Sesion | null = null;
let ultimo: Sobre | null = null, recibido = 0;
let canales: RealtimeChannel[] = [], comun: RealtimeChannel | null = null;
let reloj = 0;
const escribiendo = new Set<string>(), falta = new Map<string, number>();
let entro = 0;

async function mandar(a: string, d: object, plazo = 9000): Promise<any> {
  const corte = new AbortController(), t = setTimeout(() => corte.abort(), plazo);
  try {
    const r = await fetch(FUNCION, { method: 'POST', signal: corte.signal, headers: { 'content-type': 'application/json', apikey: CLAVE }, body: JSON.stringify({ a, d, sesion }) });
    const x = await r.json();
    if (!x?.r) throw new Error('respuesta');
    marcar(true);
    return x;
  } catch (e) { marcar(false); throw e; } finally { clearTimeout(t); }
}
function marcar(si: boolean) {
  if (si === activa) return;
  activa = si;
  clearTimeout(reintento);
  if (si) avisar('connect'); else { avisar('disconnect'); reintentar(800); }
}
function reintentar(ms: number) { clearTimeout(reintento); reintento = window.setTimeout(() => { if (!activa) mandar('hola', {}, 6000).catch(() => reintentar(Math.min(6000, ms * 1.6))); }, ms); }

/** La hora del servidor: la demora sólo puede atrasarla, así que vale la mayor diferencia vista. */
let desfase = -Infinity;
const hora = () => Date.now() + (Number.isFinite(desfase) ? desfase : 0);

function recibir(s: Sobre) {
  if (!sesion || !s.v || s.v.codigo !== sesion.codigo || (ultimo && s.n < ultimo.n)) return;
  if (s.v.juego?.ronda !== ultimo?.v.juego?.ronda || s.v.juego?.fase !== ultimo?.v.juego?.fase) escribiendo.clear();
  if (!ultimo || s.n > ultimo.n || s.v.ahora >= ultimo.v.ahora) ultimo = s;
  recibido = Date.now();
  desfase = Math.max(desfase, s.v.ahora - Date.now());
  if (s.logros) avisar('logros', s.logros);
  pintar(); programar();
  if (!s.v.jugadores.find((j) => j.id === s.v.tu)?.conectado) void mandar('reconectar', {}).then((x) => x.v && recibir(x.v)).catch(() => {});
}
/** "Escribiendo" viaja directo entre celulares; nunca lleva contenido. */
function pintar() {
  if (!ultimo) return;
  let v = ultimo.v;
  if (v.juego && escribiendo.size) v = { ...v, juego: { ...v.juego, estados: Object.fromEntries(Object.entries(v.juego.estados).map(([k, e]) => [k, e === 'pensando' && escribiendo.has(k) ? 'escribiendo' : e])) } };
  avisar('sala', v);
}
/** No hay un proceso esperando los relojes: cuando uno vence, el primer celular disponible lo avisa. */
function programar() {
  clearTimeout(reloj);
  if (!ultimo?.proximo) return;
  const con = ultimo.v.jugadores.filter((j) => j.conectado), turno = Math.max(0, con.findIndex((j) => j.id === ultimo!.v.tu));
  reloj = window.setTimeout(tic, Math.min(2 ** 30, Math.max(0, ultimo.proximo - hora()) + 25 + turno * 260));
}
async function tic() {
  if (!sesion) return;
  try {
    const x = await mandar('tic', {});
    if (x.v) recibir(x.v); else if (x.r.motivo === 'fuera') echar(false);
  } catch { clearTimeout(reloj); reloj = window.setTimeout(tic, 1500); }
}
function echar(expulsado: boolean) { const habia = !!sesion; cerrar(); if (habia) { if (expulsado) avisar('expulsado'); else { sesion = null; avisar('connect'); } } }

function abrir(s: Sesion, yo: string) {
  if (sesion?.llave === s.llave && canales.length) return;
  cerrar();
  sesion = s; entro = Date.now();
  const mio = tiempoReal.channel(`j-${s.llave.slice(0, 20)}`, { config: { private: false } });
  mio.on('broadcast', { event: 'v' }, ({ payload }) => { const p = payload as Sobre; if (p.pedir) void tic(); else if (p.fuera !== undefined) { if (p.fuera) echar(true); } else recibir(p); });
  // Al (re)conectar el canal puede haberse perdido algo: se pide el estado.
  mio.subscribe((e) => { if (e === 'SUBSCRIBED') void tic(); });
  comun = tiempoReal.channel(`s-${s.codigo}`, { config: { private: false, presence: { key: yo }, broadcast: { self: false } } });
  const c = comun;
  c.on('broadcast', { event: 'escribe' }, ({ payload }) => { const { id, si } = payload as { id: string; si: boolean }; if (si) escribiendo.add(id); else escribiendo.delete(id); pintar(); });
  c.on('presence', { event: 'sync' }, () => {});
  c.subscribe((e) => { if (e === 'SUBSCRIBED') void c.track({ t: Date.now() }); });
  canales = [mio, comun];
}
function cerrar() {
  canales.forEach((c) => void tiempoReal.removeChannel(c)); canales = []; comun = null;
  clearTimeout(reloj); ultimo = null; sesion = null; escribiendo.clear(); falta.clear(); recibido = 0;
}
/** Si alguien desaparece del canal, quien sigue presente lo informa al servidor. */
setInterval(() => {
  if (!sesion || !ultimo || document.hidden) return;
  if (Date.now() - recibido > (ultimo.v.juego ? 9000 : 20_000)) { recibido = Date.now(); void tic(); }
  if (!comun || comun.state !== 'joined') { falta.clear(); return; }
  const aca = new Set(Object.keys(comun.presenceState())), v = ultimo.v;
  if (!aca.has(v.tu)) return;
  const testigo = v.jugadores.find((j) => aca.has(j.id))?.id === v.tu;
  for (const j of v.jugadores) {
    if (j.id === v.tu || !j.conectado || aca.has(j.id)) { falta.delete(j.id); continue; }
    const desde = falta.get(j.id) ?? Date.now(); falta.set(j.id, desde);
    if (testigo && Date.now() - desde > 5000 && Date.now() - entro > 9000) { falta.delete(j.id); void mandar('cayo', { jugador: j.id }).then((x) => x.v && recibir(x.v)).catch(() => {}); }
  }
}, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && sesion) void tic(); });

export const conexion: Conexion = {
  get activa() { return activa; },
  conectar() { if (!activa) reintentar(0); },
  on(e, f) { (oyentes[e] ??= []).push(f); },
  async pedir(a, d) {
    if (a === 'escribe') { const j = ultimo?.v; if (j && comun?.state === 'joined') void comun.send({ type: 'broadcast', event: 'escribe', payload: { id: j.tu, si: (d as { si: boolean }).si } }); return { ok: true }; }
    if (a === 'reconectar') sesion ??= d as Sesion;
    const antes = sesion;
    const x = await mandar(a, d);
    if (x.r.ok && (a === 'crear' || a === 'entrar')) { abrir({ codigo: x.r.codigo, llave: x.r.llave }, x.r.id); ultimo = null; }
    else if (a === 'reconectar') { if (x.r.ok && x.v) { const s = antes!; if (!canales.length) { sesion = null; abrir(s, x.v.v.tu); } } else if (!x.r.ok) cerrar(); }
    else if (a === 'salir') { cerrar(); return x.r; }
    // La vista llega después de que la interfaz guarde su sesión.
    if (x.v) setTimeout(() => recibir(x.v), 0);
    return x.r;
  },
};
setTimeout(() => reintentar(0), 0);

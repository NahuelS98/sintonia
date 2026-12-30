import { create } from 'zustand';
import { io } from 'socket.io-client';
import type { Ack, Config, ConjuntoPropio, PerfilVista, SalaVista } from '../../compartido/tipos.ts';
import { local, type Ajustes, type PerfilLocal } from './local.ts';

export type Pantalla = 'inicio' | 'crear' | 'unirse' | 'sala' | 'editor' | 'estadisticas' | 'logros' | 'diario' | 'ayuda' | 'ajustes' | 'conjuntos';
interface Estado {
  pantalla: Pantalla; pila: Pantalla[];
  perfil: PerfilLocal; ajustes: Ajustes; conjuntos: ConjuntoPropio[];
  sala: SalaVista | null; conectado: boolean; recuperando: boolean;
  /** Resultado que la persona ya cerró; con eso ve la sala aunque los demás sigan mirándolo. */
  visto: string | null;
  servidor: PerfilVista | null; aviso: { texto: string; tono: 'mal' | 'bien'; n: number } | null; logros: string[]; codigoInicial: string; modoInicial: string | null;
  ir: (p: Pantalla) => void; volver: () => void;
  setPerfil: (p: Partial<PerfilLocal>) => void; setAjustes: (a: Partial<Ajustes>) => void; setConjuntos: (c: ConjuntoPropio[]) => void;
  avisar: (t: string, tono?: 'mal' | 'bien') => void;
}
const q = new URLSearchParams(location.search);
const invitacion = (q.get('sala') ?? '').toUpperCase().slice(0, 6);
let nAviso = 0;

export const usar = create<Estado>((set, get) => ({
  pantalla: invitacion ? 'unirse' : 'inicio', pila: [], perfil: local.perfil(), ajustes: local.ajustes(), conjuntos: local.conjuntos(),
  sala: null, conectado: false, recuperando: !!local.sesion(), visto: null, servidor: null, aviso: null, logros: [], codigoInicial: invitacion, modoInicial: null,
  ir: (p) => { if (p === get().pantalla) return; set((s) => ({ pantalla: p, pila: [...s.pila, s.pantalla].slice(-8) })); scrollTo(0, 0); },
  volver: () => set((s) => ({ pantalla: s.pila.at(-1) ?? 'inicio', pila: s.pila.slice(0, -1) })),
  setPerfil: (p) => set((s) => { const perfil = { ...s.perfil, ...p }; local.guardarPerfil(perfil); return { perfil }; }),
  setAjustes: (a) => set((s) => { const ajustes = { ...s.ajustes, ...a }; local.guardarAjustes(ajustes); return { ajustes }; }),
  setConjuntos: (conjuntos) => { local.guardarConjuntos(conjuntos); set({ conjuntos }); },
  avisar: (texto, tono = 'mal') => { const n = ++nAviso; set({ aviso: { texto, tono, n } }); setTimeout(() => get().aviso?.n === n && set({ aviso: null }), 3800); },
}));

// ───────── Conexión ─────────
export const socket = io({ transports: ['websocket', 'polling'], reconnectionDelay: 400, reconnectionDelayMax: 3000 });

/** Diferencia con el reloj del servidor. La demora de red sólo puede achicarla, así que vale la mayor vista. */
let desfase = -Infinity;
export const ahora = () => Date.now() + (Number.isFinite(desfase) ? desfase : 0);

export async function pedir<T = object>(ev: string, datos: object = {}): Promise<Ack<T>> {
  try { return (await socket.timeout(7000).emitWithAck(ev, datos)) as Ack<T>; }
  catch { return { ok: false, error: 'No hay conexión con el servidor. Probá de nuevo.', motivo: 'conexion' }; }
}
/** Pide algo y muestra el error si falla. */
export async function accion<T = object>(ev: string, datos: object = {}) {
  const r = await pedir<T>(ev, datos);
  if (!r.ok) usar.getState().avisar(r.error);
  return r;
}
export async function traerPerfil() {
  const r = await pedir<PerfilVista>('perfil', { id: usar.getState().perfil.id });
  if (r.ok) usar.setState({ servidor: { stats: r.stats, compartidas: r.compartidas, diario: r.diario } });
}
const quitarInvitacion = () => { const u = new URL(location.href); u.searchParams.delete('sala'); history.replaceState(null, '', u); };
function salirLocal(aviso?: string) {
  local.guardarSesion(null);
  quitarInvitacion();
  usar.setState({ sala: null, pantalla: 'inicio', pila: [], recuperando: false, visto: null, codigoInicial: '' });
  if (aviso) usar.getState().avisar(aviso);
}
const entrarLocal = (r: { codigo: string; llave: string }) => { local.guardarSesion({ codigo: r.codigo, llave: r.llave }); usar.setState({ pantalla: 'sala', pila: [], visto: null }); };

export async function crearSala(nombre: string, config: Config, conjunto?: ConjuntoPropio | null) {
  const { perfil } = usar.getState();
  const r = await accion<{ codigo: string; llave: string }>('crear', { nombre, config, conjunto, perfil });
  if (r.ok) { local.guardarConfig(config); entrarLocal(r); }
  return r.ok;
}
export async function entrarSala(codigo: string) {
  const r = await pedir<{ codigo: string; llave: string }>('entrar', { codigo, perfil: usar.getState().perfil });
  if (r.ok) entrarLocal(r);
  return r;
}
export async function salirSala() { await pedir('salir'); salirLocal(); void traerPerfil(); }

socket.on('connect', async () => {
  desfase = -Infinity;
  usar.setState({ conectado: true });
  const s = local.sesion();
  if (s) {
    const r = await pedir('reconectar', s);
    if (r.ok) usar.setState({ pantalla: 'sala', pila: [], recuperando: false });
    else if (r.motivo !== 'conexion') salirLocal(r.error);
  }
  void traerPerfil();
});
socket.on('disconnect', () => usar.setState({ conectado: false }));
socket.on('sala', (sala: SalaVista) => {
  if (!local.sesion() && usar.getState().pantalla !== 'crear' && usar.getState().pantalla !== 'unirse') return;
  desfase = Math.max(desfase, sala.ahora - Date.now());
  const antes = usar.getState().sala;
  usar.setState({ sala });
  if (sala.resultado && sala.resultado.id !== antes?.resultado?.id) void traerPerfil();
});
socket.on('logros', (l: string[]) => usar.setState((s) => ({ logros: [...s.logros, ...l] })));
socket.on('expulsado', () => salirLocal('El anfitrión te sacó de la sala.'));
socket.on('reemplazada', () => salirLocal('Abriste la partida en otra pestaña.'));
// Al volver del segundo plano el navegador puede tardar en notar el corte.
document.addEventListener('visibilitychange', () => { if (!document.hidden && !socket.connected) socket.connect(); });

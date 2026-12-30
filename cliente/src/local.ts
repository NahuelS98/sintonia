import { AVATAR_BASE, COLORES, type Avatar } from '../../compartido/avatares.ts';
import type { ConjuntoPropio } from '../../compartido/tipos.ts';

/** `?jugador=2` abre un perfil aparte, para probar varios jugadores en un mismo navegador. */
const jugador = new URLSearchParams(location.search).get('jugador')?.replace(/\W/g, '') ?? '';
const pre = `sintonia${jugador ? '-' + jugador : ''}:`;
export const sufijoJugador = jugador;

function leer<T>(k: string, def: T, donde: Storage = localStorage): T {
  try { const v = donde.getItem(pre + k); return v ? (JSON.parse(v) as T) : def; } catch { return def; }
}
function guardar(k: string, v: unknown, donde: Storage = localStorage) {
  try { if (v === null) donde.removeItem(pre + k); else donde.setItem(pre + k, JSON.stringify(v)); } catch { /* sin almacenamiento se juega igual */ }
}
export interface PerfilLocal { id: string; nombre: string; avatar: Avatar }
export interface Ajustes { musica: number; efectos: number; vibracion: boolean; silencio: boolean; movimiento: 'auto' | 'reducido'; contraste: boolean }
export interface Sesion { codigo: string; llave: string }
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''));

export const local = {
  perfil(): PerfilLocal {
    const p = leer<Partial<PerfilLocal>>('perfil', {});
    const r: PerfilLocal = { id: p.id ?? uuid(), nombre: p.nombre ?? '', avatar: { ...AVATAR_BASE, color: COLORES[Math.floor(Math.random() * COLORES.length)].id, ...p.avatar } };
    if (!p.id) guardar('perfil', r);
    return r;
  },
  guardarPerfil: (p: PerfilLocal) => guardar('perfil', p),
  ajustes: (): Ajustes => ({ musica: 0.5, efectos: 0.8, vibracion: true, silencio: false, movimiento: 'auto', contraste: false, ...leer<Partial<Ajustes>>('ajustes', {}) }),
  guardarAjustes: (a: Ajustes) => guardar('ajustes', a),
  // La sesión de sala es por pestaña: dos pestañas no se pisan el lugar.
  sesion: () => leer<Sesion | null>('sesion', null, sessionStorage),
  guardarSesion: (s: Sesion | null) => guardar('sesion', s, sessionStorage),
  conjuntos: () => leer<ConjuntoPropio[]>('conjuntos', []),
  guardarConjuntos: (c: ConjuntoPropio[]) => guardar('conjuntos', c),
  config: () => leer<unknown>('config', null),
  guardarConfig: (c: unknown) => guardar('config', c),
  nuevoId: uuid,
};

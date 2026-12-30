import { canalDe, manejar, type BaseDatos, type DocSala, type Entorno, type VistaNube } from '../servidor/nube.ts';
import { Bot, CORTO } from './cliente.ts';

/** Supabase en memoria: base con control de versión y canales de difusión. */
export function nubeLocal(demora = 2) {
  const salas = new Map<string, { version: number; doc: string }>(), docs = new Map<string, string>(), oyentes = new Map<string, (d: any) => void>();
  const esperar = () => new Promise((r) => setTimeout(r, Math.random() * demora));
  const bd: BaseDatos = {
    async leer(c) { await esperar(); const s = salas.get(c); return s ? { version: s.version, doc: JSON.parse(s.doc) as DocSala } : null; },
    async crear(c, d) { await esperar(); if (salas.has(c)) return false; salas.set(c, { version: 1, doc: JSON.stringify(d) }); return true; },
    async guardar(c, v, d) { await esperar(); if (salas.get(c)?.version !== v) return false; salas.set(c, { version: v + 1, doc: JSON.stringify(d) }); return true; },
    async borrar(c, v) { await esperar(); return salas.get(c)?.version === v && salas.delete(c); },
    async leerDocs(ks) { await esperar(); return Object.fromEntries(ks.flatMap((k) => (k.endsWith('*') ? [...docs.keys()].filter((x) => x.startsWith(k.slice(0, -1))) : docs.has(k) ? [k] : [])).map((k) => [k, JSON.parse(docs.get(k)!)])); },
    async guardarDocs(o) { await esperar(); for (const [k, v] of Object.entries(o)) docs.set(k, JSON.stringify(v)); },
  };
  const en: Entorno = { bd, tiempos: CORTO, difundir: async (ms) => { await esperar(); for (const m of JSON.parse(JSON.stringify(ms))) oyentes.get(m.canal)?.(m.dato); } };
  return { en, oyentes, salas, docs, bots: new Set<BotNube>() };
}
export type Nube = ReturnType<typeof nubeLocal>;

/** Jugador automatizado contra la versión de Supabase: mismo trato que el de Node. */
export class BotNube extends Bot {
  private n = 0; private reloj: ReturnType<typeof setTimeout> | null = null; private viva = false; declare private oyente: Record<string, ((x: any) => void)[]>;
  constructor(private nube: Nube, nombre: string) { super(-1, nombre); nube.bots.add(this); }
  protected override abrir() {
    const s = { on: (e: string, f: (x: any) => void) => (((this.oyente ??= {})[e] ??= []).push(f)), emit: (a: string, d: unknown) => void this.mandar(a, d), disconnect: () => {} } as never;
    this.escuchar(s); return s;
  }
  private avisar(e: string, x?: unknown) { this.oyente[e]?.forEach((f) => f(x)); }
  private async mandar(a: string, d: unknown) {
    const x = JSON.parse(JSON.stringify({ a, d: d ?? null, sesion: { codigo: this.codigo, llave: this.llave } }));
    const { r, v } = JSON.parse(JSON.stringify(await manejar(x, this.nube.en)));
    if ((a === 'crear' || a === 'entrar') && r.ok) { this.codigo = r.codigo; this.llave = r.llave; this.n = 0; this.viva = true; this.nube.oyentes.set(canalDe(r.llave), (m) => (m.fuera !== undefined ? m.fuera && this.avisar('expulsado') : this.recibir(m))); }
    if (a === 'reconectar' && r.ok) this.viva = true;
    if (a === 'salir') { this.viva = false; this.nube.oyentes.delete(canalDe(this.llave)); }
    if (v) this.recibir(v);
    return r;
  }
  private recibir(m: VistaNube) {
    if (!this.viva || m.n < this.n) return;
    this.n = m.n;
    if (this.reloj) clearTimeout(this.reloj);
    if (m.proximo) this.reloj = setTimeout(() => this.viva && void this.mandar('tic', {}), Math.max(0, m.proximo - Date.now()) + 1 + Math.random() * 3);
    if (m.logros) this.avisar('logros', m.logros);
    this.avisar('sala', m.v);
  }
  override pedir<T = any>(ev: string, d: object = {}): Promise<T> { return this.mandar(ev, d) as Promise<T>; }
  override cortar() {
    if (!this.viva) return;
    this.viva = false; if (this.reloj) clearTimeout(this.reloj);
    const yo = this.v?.tu, otro = [...this.nube.bots].find((b) => b.viva && b.codigo === this.codigo);
    if (otro && yo) void otro.mandar('cayo', { jugador: yo });
  }
  override async reconectar() { return this.mandar('reconectar', {}); }
}

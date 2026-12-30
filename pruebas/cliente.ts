import { io, type Socket } from 'socket.io-client';
import { randomUUID } from 'node:crypto';
import type { Config, SalaVista } from '../compartido/tipos.ts';
import type { Tiempos } from '../servidor/partida.ts';

/** Tiempos cortos para que las pruebas con red real no tarden. */
export const CORTO: Tiempos = { cuenta: 60, presentar: 25, revelar: 25, grupos: 40, sigue: 30, logro: 40, parejas: 60, equivalencia: 400, reserva: 500, reservaSala: 1500 };

/** Jugador automatizado: sólo existe en las pruebas, nunca en partidas reales. */
export class Bot {
  s: Socket; v: SalaVista | null = null; perfil = randomUUID(); codigo = ''; llave = ''; logros: string[] = []; eventos: string[] = [];
  /** Decide qué responder a partir de lo que ve. */
  piensa: ((v: SalaVista) => string | null) | null = null;
  private hecha = ''; fugas: string[] = [];
  constructor(protected puerto: number, readonly nombre: string) { this.s = this.abrir(); }
  protected abrir() {
    const s = io(`http://localhost:${this.puerto}`, { transports: ['websocket'], forceNew: true, reconnection: false });
    this.escuchar(s);
    return s;
  }
  protected escuchar(s: Socket) {
    s.on('sala', (v: SalaVista) => {
      this.v = v;
      const j = v.juego;
      // Antes de revelar no puede llegar ninguna respuesta de la ronda en curso.
      if (j && ['PRESENTING', 'ANSWERING'].includes(j.fase) && j.resultado) this.fugas.push(j.ronda);
      if (j?.fase === 'ANSWERING' && j.juegas && this.piensa && this.hecha !== j.ronda) {
        const t = this.piensa(v);
        if (t) { this.hecha = j.ronda; void this.pedir('responder', { ronda: j.ronda, texto: t }); }
      }
    });
    s.on('logros', (l: string[]) => this.logros.push(...l));
    for (const e of ['expulsado', 'reemplazada']) s.on(e, () => this.eventos.push(e));
  }
  pedir<T = any>(ev: string, d: object = {}): Promise<T> { return this.s.timeout(4000).emitWithAck(ev, d); }
  datos(color = 'rosa') { return { id: this.perfil, nombre: this.nombre, avatar: { color } }; }
  async crear(config: Partial<Config>, conjunto?: object) { const r = await this.pedir('crear', { config, perfil: this.datos(), conjunto }); this.codigo = r.codigo; this.llave = r.llave; return r; }
  async entrar(codigo: string) { const r = await this.pedir('entrar', { codigo, perfil: this.datos() }); if (r.ok) { this.codigo = r.codigo; this.llave = r.llave; } return r; }
  cortar() { this.s.disconnect(); }
  async reconectar() { this.s = this.abrir(); return this.pedir('reconectar', { codigo: this.codigo, llave: this.llave }); }
  async hasta(cond: (v: SalaVista) => unknown, ms = 15000) {
    const t = Date.now();
    while (!(this.v && cond(this.v))) { if (Date.now() - t > ms) throw new Error(`${this.nombre}: se agotó la espera. Fase ${this.v?.fase}, impedimento ${this.v?.impedimento}`); await new Promise((r) => setTimeout(r, 5)); }
    return this.v!;
  }
}

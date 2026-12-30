import { randomBytes, randomUUID } from 'node:crypto';

/**
 * Reloj y azar del motor. En el servidor Node son los reales; en Supabase se reemplazan por
 * uno virtual que vuelve a recorrer los eventos guardados y llega siempre al mismo estado.
 */
export type Espera = { cancelada?: boolean } | ReturnType<typeof setTimeout>;
export interface Motor {
  ahora(): number;
  esperar(fn: () => void, ms: number): Espera;
  cancelar(e: Espera): void;
  /** Ejecuta al terminar la tarea actual. */
  pronto(fn: () => void): void;
  azar(): number;
  id(): string;
  llave(): string;
}
export const REAL: Motor = {
  ahora: () => Date.now(), esperar: (fn, ms) => setTimeout(fn, ms), cancelar: (e) => clearTimeout(e as ReturnType<typeof setTimeout>), pronto: (fn) => void setImmediate(fn),
  azar: () => Math.random(), id: () => randomUUID().slice(0, 8), llave: () => randomBytes(33).toString('base64url'),
};
export let motor: Motor = REAL;
export const usarMotor = (m: Motor) => { motor = m; };

interface Tarea { t: number; n: number; fn: () => void; cancelada?: boolean }
export class MotorVirtual implements Motor {
  private cola: Tarea[] = [];
  private n = 0;
  /** Hora de la última tarea que se ejecutó por vencimiento. */
  ultimoDisparo = 0;
  sucio = false;
  fuente: () => number = () => 0.5;
  proximoId: string | null = null;
  proximaLlave: string | null = null;
  constructor(public t: number) {}
  ahora() { return this.t; }
  esperar(fn: () => void, ms: number) { const x: Tarea = { t: this.t + Math.max(0, ms), n: this.n++, fn }; this.cola.push(x); return x as Espera; }
  cancelar(e: Espera) { (e as Tarea).cancelada = true; this.cola = this.cola.filter((x) => x !== e); }
  pronto(fn: () => void) { this.sucio = true; fn(); }
  azar() { return this.fuente(); }
  id() { const p = this.proximoId; this.proximoId = null; return p ?? Math.floor(this.fuente() * 2 ** 32).toString(16).padStart(8, '0'); }
  llave() { if (!this.proximaLlave) throw new Error('Falta la llave'); const p = this.proximaLlave; this.proximaLlave = null; return p; }
  get proximo() { return this.cola.length ? Math.min(...this.cola.map((x) => x.t)) : null; }
  avanzar(hasta: number) {
    for (let i = 0; i < 100_000; i++) {
      const x = this.cola.filter((y) => y.t <= hasta).sort((a, b) => a.t - b.t || a.n - b.n)[0];
      if (!x) break;
      this.cola = this.cola.filter((y) => y !== x);
      this.t = Math.max(this.t, x.t); this.ultimoDisparo = this.t;
      x.fn();
    }
    this.t = Math.max(this.t, hasta);
  }
}

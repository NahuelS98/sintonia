import { motor, type Espera } from './tiempo.ts';
/** Temporizadores con hora de cierre absoluta que se pueden pausar todos juntos. */
export class Reloj {
  fin = 0;
  private resta: number;
  private t: Espera | null = null;
  constructor(private grupo: Relojes, ms: number, private fn: () => void) {
    this.resta = Math.max(0, ms);
  }
  arrancar() {
    this.fin = motor.ahora() + this.resta;
    this.t = motor.esperar(() => { this.t = null; this.resta = 0; this.grupo.activos.delete(this); this.fn(); }, this.resta);
  }
  pausar() { if (this.t) { motor.cancelar(this.t); this.t = null; this.resta = Math.max(0, this.fin - motor.ahora()); } }
  /** Milisegundos que quedan. */
  get queda() { return this.t ? Math.max(0, this.fin - motor.ahora()) : this.resta; }
  cancelar() { if (this.t) motor.cancelar(this.t); this.t = null; this.grupo.activos.delete(this); }
}
export class Relojes {
  activos = new Set<Reloj>();
  pausado = false;
  programar(ms: number, fn: () => void): Reloj {
    const r = new Reloj(this, ms, fn);
    this.activos.add(r);
    if (this.pausado) r.fin = motor.ahora() + ms; else r.arrancar();
    return r;
  }
  pausar() { if (this.pausado) return; this.pausado = true; this.activos.forEach((r) => r.pausar()); }
  reanudar() { if (!this.pausado) return; this.pausado = false; this.activos.forEach((r) => r.arrancar()); }
  limpiar() { [...this.activos].forEach((r) => r.cancelar()); }
}

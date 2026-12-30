import { randomInt } from 'node:crypto';
import { sanearConfig } from '../compartido/modos.ts';
import { limpiar } from '../compartido/texto.ts';
import { Sala } from './sala.ts';

/** Sin letras ni números que se confundan (0/O, 1/I/L). */
export const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const LARGO = 6;
const INACTIVA = 2 * 60 * 60 * 1000;

export class Salas {
  private m = new Map<string, Sala>();
  constructor(private dep: Omit<ConstructorParameters<typeof Sala>[3], 'vacia'>, private maximo = 2000) {}
  get cantidad() { return this.m.size; }
  crear(nombre: unknown, config: unknown): Sala | null {
    if (this.m.size >= this.maximo) return null;
    let c: string;
    do c = Array.from({ length: LARGO }, () => ALFABETO[randomInt(ALFABETO.length)]).join(''); while (this.m.has(c));
    const s = new Sala(c, typeof nombre === 'string' ? [...limpiar(nombre)].slice(0, 24).join('') : '', sanearConfig(config), { ...this.dep, vacia: (x) => this.borrar(x.codigo) });
    this.m.set(c, s);
    return s;
  }
  buscar(codigo: unknown) { return typeof codigo === 'string' ? this.m.get(codigo.trim().toUpperCase()) : undefined; }
  borrar(c: string) { this.m.get(c)?.cerrar(); this.m.delete(c); }
  barrer(ahora = Date.now()) { for (const s of this.m.values()) if (ahora - s.ultimoUso > INACTIVA) this.borrar(s.codigo); }
  cerrar() { [...this.m.keys()].forEach((c) => this.borrar(c)); }
}
export const codigoValido = (c: unknown) => typeof c === 'string' && new RegExp(`^[${ALFABETO}]{${LARGO}}$`).test(c.trim().toUpperCase());

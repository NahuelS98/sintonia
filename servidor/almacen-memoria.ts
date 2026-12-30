import type { Almacen } from './almacen.ts';

export class AlmacenMemoria implements Almacen {
  private m = new Map<string, string>();
  leer<T>(t: string, k: string) { const v = this.m.get(`${t}/${k}`); return v ? (JSON.parse(v) as T) : null; }
  guardar(t: string, k: string, d: unknown) { this.m.set(`${t}/${k}`, JSON.stringify(d)); }
  listar<T>(t: string, p: string) { const pre = `${t}/${p}`; return [...this.m].filter(([k]) => k.startsWith(pre)).map(([k, v]) => ({ clave: k.slice(t.length + 1), dato: JSON.parse(v) as T })); }
  cerrar() {}
}

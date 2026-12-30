import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { AlmacenMemoria } from './almacen-memoria.ts';

/** Guarda documentos JSON por (tabla, clave). Para pasar a PostgreSQL alcanza con otra implementación de esta interfaz. */
export interface Almacen {
  leer<T>(tabla: string, clave: string): T | null;
  guardar(tabla: string, clave: string, dato: unknown): void;
  /** Documentos cuya clave empieza con el prefijo. */
  listar<T>(tabla: string, prefijo: string): { clave: string; dato: T }[];
  cerrar(): void;
}
/** SQLite incluido en Node (>= 22.13): no hay nada que compilar. */
export async function abrirAlmacen(ruta: string): Promise<Almacen> {
  if (ruta === ':memoria:') return new AlmacenMemoria();
  try {
    const { DatabaseSync } = await import('node:sqlite');
    mkdirSync(dirname(ruta), { recursive: true });
    const db = new DatabaseSync(ruta);
    db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS docs (tabla TEXT NOT NULL, clave TEXT NOT NULL, dato TEXT NOT NULL, PRIMARY KEY (tabla, clave)) WITHOUT ROWID;');
    const leer = db.prepare('SELECT dato FROM docs WHERE tabla=? AND clave=?');
    const poner = db.prepare('INSERT INTO docs VALUES (?,?,?) ON CONFLICT(tabla,clave) DO UPDATE SET dato=excluded.dato');
    const lista = db.prepare('SELECT clave, dato FROM docs WHERE tabla=? AND clave>=? AND clave<?');
    return {
      leer<T>(t: string, k: string) { const f = leer.get(t, k) as { dato: string } | undefined; return f ? (JSON.parse(f.dato) as T) : null; },
      guardar(t, k, d) { poner.run(t, k, JSON.stringify(d)); },
      listar<T>(t: string, p: string) { return (lista.all(t, p, p + '\uffff') as { clave: string; dato: string }[]).map((f) => ({ clave: f.clave, dato: JSON.parse(f.dato) as T })); },
      cerrar() { db.close(); },
    };
  } catch (e) {
    console.warn('No se pudo abrir SQLite; las estadísticas quedan en memoria hasta reiniciar.', (e as Error).message);
    return new AlmacenMemoria();
  }
}

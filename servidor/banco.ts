import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { claveDe, normalizar, type Plurales } from '../compartido/texto.ts';
import { ILUSTRACIONES } from '../compartido/ilustraciones.ts';
import type { Config, ConjuntoPropio, Dificultad, Estimulo } from '../compartido/tipos.ts';
import { azarDe, elegir, type Azar } from './azar.ts';

interface Base { id: string; categoria: string; dificultad: Exclude<Dificultad, 'mixta'>; activo: boolean }
export interface Palabra extends Base { texto: string }
export interface Par extends Base { a: string; b: string }
const cargar = <T extends Base>(n: string): T[] => (JSON.parse(readFileSync(new URL(`../datos/${n}.json`, import.meta.url), 'utf8')) as T[]).filter((x) => x.activo);

export const palabras = cargar<Palabra>('palabras');
export const pares = cargar<Par>('pares');
export const preguntasPareja = cargar<Palabra>('preguntas_pareja');
export const preguntasGrupo = cargar<Palabra>('preguntas_grupo');
export const plurales: Plurales = JSON.parse(readFileSync(new URL('../datos/plurales.json', import.meta.url), 'utf8'));
export const versionCatalogo = createHash('sha1').update(pares.map((p) => p.id).join()).digest('hex').slice(0, 8);

export const claveParDe = (a: string, b: string) => [normalizar(a), normalizar(b)].sort().join('|');
const PASOS = ['facil', 'media', 'dificil'] as const;

export interface Selector {
  siguiente(numero: number, total: number): Estimulo;
  /** Palabra suelta del catálogo, para completar un par. */
  nueva(excluir: string[]): string;
  prohibidas: string[];
}

/** Los cinco pares del día: dependen sólo de la fecha y de la versión del catálogo. */
export function paresDelDia(fecha: string): Par[] {
  const r = azarDe(`${fecha}#${versionCatalogo}`);
  const res: Par[] = [];
  const usadas = new Set<string>();
  for (const d of ['facil', 'facil', 'media', 'media', 'dificil']) {
    const p = elegir(pares.filter((x) => x.dificultad === d && !usadas.has(normalizar(x.a)) && !usadas.has(normalizar(x.b))), r);
    usadas.add(normalizar(p.a)).add(normalizar(p.b));
    res.push(p);
  }
  return res;
}

export function crearSelector(cfg: Config, op: { azar: Azar; fuente: 'banco' | 'ilustraciones' | 'pareja' | 'propio' | 'diario'; fecha: string; conjunto?: ConjuntoPropio | null }): Selector {
  const { azar } = op;
  let usados = new Set<string>();
  let vistas = new Set<string>();
  const conjunto = op.conjunto;

  /** Elige algo no usado; si se agotó, empieza de nuevo. */
  function sinRepetir<T>(lista: T[], clave: (x: T) => string, textos: (x: T) => string[]): T {
    let libres = lista.filter((x) => !usados.has(clave(x)));
    if (!libres.length) { lista.forEach((x) => usados.delete(clave(x))); vistas = new Set(); libres = lista; }
    const frescos = libres.filter((x) => !textos(x).some((t) => vistas.has(normalizar(t))));
    const x = elegir(frescos.length ? frescos : libres, azar);
    usados.add(clave(x));
    textos(x).forEach((t) => vistas.add(normalizar(t)));
    return x;
  }
  /** Dos palabras sueltas distintas que todavía no formaron par. */
  function combinar(l: string[]): [string, string] {
    let ultimo: [string, string] = [l[0], l[1]];
    for (let i = 0; i < 80; i++) {
      const a = elegir(l, azar), b = elegir(l, azar);
      if (claveDe(a, plurales) === claveDe(b, plurales)) continue;
      ultimo = [a, b];
      const k = claveParDe(a, b);
      if (!usados.has(k) && (i > 40 || (!vistas.has(normalizar(a)) && !vistas.has(normalizar(b))))) { usados.add(k); break; }
    }
    ultimo.forEach((t) => vistas.add(normalizar(t)));
    return ultimo;
  }
  const dificultadEn = (n: number, total: number): Dificultad => cfg.dificultad !== 'mixta' || cfg.orden === 'azar' ? cfg.dificultad : PASOS[Math.min(2, Math.floor(((n - 1) / Math.max(1, total)) * 3))];

  const catalogo = (cat: string | null, dif: Dificultad) => {
    const f = <T extends Base>(l: T[]) => l.filter((x) => (!cat || x.categoria === cat) && (dif === 'mixta' || x.dificultad === dif));
    return { pares: f(pares), palabras: f(palabras) };
  };
  const diario = op.fuente === 'diario' ? paresDelDia(op.fecha) : [];

  return {
    prohibidas: op.fuente === 'propio' ? conjunto?.prohibidas ?? [] : [],
    nueva(excluir) {
      const no = new Set(excluir.map((x) => claveDe(x, plurales)));
      const propias = op.fuente === 'propio' ? (conjunto?.palabras ?? []).filter((t) => !no.has(claveDe(t, plurales))) : [];
      if (propias.length) return elegir(propias, azar);
      const cat = cfg.categorias.length ? elegir(cfg.categorias, azar) : null;
      const l = palabras.filter((p) => !p.texto.includes(' ') && (!cat || p.categoria === cat) && !no.has(claveDe(p.texto, plurales)));
      return elegir(l, azar).texto;
    },
    siguiente(numero, total) {
      if (op.fuente === 'diario') { const p = diario[(numero - 1) % diario.length]; return { tipo: 'palabras', a: p.a, b: p.b, categoria: p.categoria }; }
      if (op.fuente === 'ilustraciones') { const [a, b] = combinar(Object.keys(ILUSTRACIONES)); return { tipo: 'ilustraciones', a, b, categoria: 'general' }; }
      if (op.fuente === 'propio' && conjunto) {
        if (cfg.contenido === 'preguntas') { const q = sinRepetir(conjunto.preguntas, (x) => x.texto, () => []); return { tipo: 'pregunta', texto: q.texto, categoria: q.categoria || conjunto.nombre }; }
        const libres = conjunto.pares.filter((p) => !usados.has(claveParDe(p.a, p.b)));
        if (libres.length || conjunto.palabras.length < 2) { const p = sinRepetir(conjunto.pares, (x) => claveParDe(x.a, x.b), (x) => [x.a, x.b]); return { tipo: 'palabras', a: p.a, b: p.b, categoria: p.categoria || conjunto.nombre }; }
        const [a, b] = combinar(conjunto.palabras);
        return { tipo: 'palabras', a, b, categoria: conjunto.nombre };
      }
      if (op.fuente === 'pareja' || cfg.contenido === 'preguntas') {
        const q = sinRepetir(op.fuente === 'pareja' ? preguntasPareja : preguntasGrupo, (x) => x.id, () => []);
        return { tipo: 'pregunta', texto: q.texto, categoria: q.categoria };
      }
      const dif = dificultadEn(numero, total);
      const cat = cfg.categorias.length ? elegir(cfg.categorias, azar) : null;
      const c = catalogo(cat, dif);
      const libres = c.pares.some((p) => !usados.has(claveParDe(p.a, p.b)));
      const cuota = dif === 'dificil' ? 0.35 : dif === 'mixta' ? 0.12 : 0;
      if (c.palabras.length >= 2 && (!libres || azar() < cuota)) {
        const [a, b] = combinar(c.palabras.map((p) => p.texto));
        return { tipo: 'palabras', a, b, categoria: palabras.find((p) => p.texto === a)!.categoria };
      }
      const p = sinRepetir(c.pares, (x) => claveParDe(x.a, x.b), (x) => [x.a, x.b]);
      return { tipo: 'palabras', a: p.a, b: p.b, categoria: p.categoria };
    },
  };
}

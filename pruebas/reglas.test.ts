import { describe, expect, it } from 'vitest';
import { claveDe, limpiarNombre, normalizar, validar } from '../compartido/texto.ts';
import { FICHAS, MODOS, sanearConfig } from '../compartido/modos.ts';
import { sanearAvatar } from '../compartido/avatares.ts';
import { azarDe } from '../servidor/azar.ts';
import { claveParDe, crearSelector, palabras, pares, paresDelDia, plurales, preguntasGrupo, preguntasPareja } from '../servidor/banco.ts';
import { agrupar, puestos, puntosContrarreloj, puntosGrupo, puntosPareja, requeridos, siguientePar, sincronizacion } from '../servidor/puntaje.ts';
import { segundosPresion } from '../servidor/modos/presion.ts';
import { sanearConjunto } from '../servidor/sala.ts';

const resp = (o: Record<string, string>) => Object.entries(o).map(([jugador, t]) => ({ jugador, texto: t, clave: normalizar(t), ms: 0 }));

describe('normalización', () => {
  it.each([['Árbol', 'arbol'], ['Fútbol', 'FUTBOL'], ['MAR', 'mar'], ['Café', 'cafe'], ['Helado', 'HELADO'], ['  dulce   de  leche ', 'Dulce de Leche'], ['pingüino', 'PINGUINO'], ['cafe\u0301', 'café'], ['AÑO', 'an\u0303o']])('%s = %s', (a, b) => expect(normalizar(a)).toBe(normalizar(b)));
  it.each([['Perro', 'gato'], ['Auto', 'coche'], ['Casa', 'casita'], ['Playa', 'mar'], ['Año', 'ano']])('%s ≠ %s', (a, b) => expect(normalizar(a)).not.toBe(normalizar(b)));
  it('plural sólo en modo flexible', () => {
    expect(claveDe('Perros')).not.toBe(claveDe('perro'));
    for (const [a, b] of [['Perros', 'perro'], ['peces', 'pez'], ['LEONES', 'león'], ['canciones', 'canción'], ['luces', 'luces']]) expect(claveDe(a, plurales)).toBe(claveDe(b, plurales));
    expect(claveDe('constructor', plurales)).toBe('constructor');
    expect(claveDe('casita', plurales)).not.toBe(claveDe('casa', plurales));
  });
});
describe('validación', () => {
  const r = { frases: false, actuales: ['PLAYA', 'Frutilla'] };
  it.each(['', '   ', '123', '!!!', '¿?', 'mar\u0007', 'playa', 'FRUTILLA', 'dos palabras', 'a'.repeat(25), null, 5, {}])('rechaza %j', (t) => expect(validar(t, r).ok).toBe(false));
  it('acepta y conserva el original', () => expect(validar(' Árbol ', r)).toEqual({ ok: true, texto: 'Árbol', clave: 'arbol' }));
  it('frases hasta 50', () => { expect(validar('milanesa con papas', { frases: true }).ok).toBe(true); expect(validar('a'.repeat(51), { frases: true }).ok).toBe(false); });
  it('usadas, prohibidas y plural de la palabra en pantalla', () => {
    expect(validar('mar', { frases: false, usadas: ['MAR'] }).ok).toBe(false);
    expect(validar('Sol', { frases: false, prohibidas: ['sol'] }).ok).toBe(false);
    expect(validar('playas', { ...r, plurales }).ok).toBe(false);
  });
  it('nombres', () => { expect(limpiarNombre('  Nahuel\n  el grande y poderoso')).toHaveLength(16); expect(limpiarNombre(' \u200b ')).toBe(''); });
});
describe('agrupación y puntos', () => {
  it('ejemplo de Fiesta', () => {
    const g = agrupar(resp({ Nahuel: 'MAR', Sofía: 'HELADO', Martín: 'mar', Lucía: 'SOL', Federico: 'helado', Agustina: 'Mar' }));
    expect(g.map((x) => [x.clave, x.jugadores.length, puntosGrupo(x.jugadores.length)])).toEqual([['mar', 3, 200], ['helado', 2, 100], ['sol', 1, 0]]);
  });
  it('las vacías nunca coinciden', () => expect(agrupar(resp({ a: '', b: '' }))).toEqual([]));
  it('tablas de puntos', () => {
    expect([1, 2, 3, 4, 5, 6, 9].map(puntosPareja)).toEqual([500, 400, 300, 200, 100, 50, 50]);
    expect([1, 2, 3, 4, 8].map(puntosContrarreloj)).toEqual([300, 200, 150, 100, 100]);
  });
  it('requeridos y sincronización', () => {
    expect([requeridos(5, 50), requeridos(2, 50), requeridos(7, 75), requeridos(12, 100)]).toEqual([3, 2, 6, 12]);
    expect(sincronizacion([{ jugadores: Array(6).fill('x') }], 10)).toBe(60);
  });
  it('empates comparten puesto', () => {
    const p = puestos([{ id: 'a', puntos: 300, desempate: [2, 3] }, { id: 'b', puntos: 300, desempate: [3, 2] }, { id: 'c', puntos: 300, desempate: [2, 3] }, { id: 'd', puntos: 0, desempate: [0, 0] }]);
    expect(p.map((x) => [x.id, x.puesto])).toEqual([['b', 1], ['a', 2], ['c', 2], ['d', 4]]);
  });
  it('escala de Presión', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 20].map((n) => segundosPresion(n, 5))).toEqual([20, 18, 15, 12, 10, 8, 7, 5, 5]);
    expect([7, 8, 9, 30].map((n) => segundosPresion(n, 3))).toEqual([5, 4, 3, 3]);
  });
});
describe('próximo par', () => {
  const g = (o: Record<string, string>) => agrupar(resp(o));
  it('de a dos usa las dos respuestas en orden', () => { for (let i = 0; i < 20; i++) expect(siguientePar(g({ a: 'HELADO', b: 'VERANO' }), Math.random, () => 'x', ['a', 'b'])).toEqual(['HELADO', 'VERANO']); });
  it('elige las dos más repetidas y sortea empates', () => {
    const base = { a: 'mar', b: 'mar', c: 'mar', d: 'sol', e: 'sal', f: 'pan' };
    const vistas = new Set<string>();
    for (let i = 0; i < 200; i++) { const p = siguientePar(g(base), Math.random, () => 'x')!; expect(p[0]).toBe('mar'); vistas.add(p[1]); }
    expect([...vistas].sort()).toEqual(['pan', 'sal', 'sol']);
  });
  it('una sola respuesta suma una nueva; ninguna repite', () => {
    expect(siguientePar(g({ a: 'mar' }), Math.random, () => 'nueva')).toEqual(['mar', 'nueva']);
    expect(siguientePar([], Math.random, () => 'x')).toBeNull();
  });
});
describe('banco', () => {
  it('cumple los objetivos de contenido', () => {
    expect(palabras.length).toBeGreaterThanOrEqual(1000);
    expect(pares.length).toBeGreaterThanOrEqual(500);
    expect(preguntasPareja.length).toBeGreaterThanOrEqual(300);
    expect(preguntasGrupo.length).toBeGreaterThanOrEqual(200);
    expect(new Set(pares.map((p) => p.categoria)).size).toBe(16);
  });
  it('sin pares idénticos ni invertidos', () => {
    expect(new Set(pares.map((p) => claveParDe(p.a, p.b))).size).toBe(pares.length);
    expect(pares.every((p) => normalizar(p.a) !== normalizar(p.b))).toBe(true);
  });
  it.each(['facil', 'media', 'dificil', 'mixta'] as const)('no repite en 50 rondas (%s)', (dificultad) => {
    const s = crearSelector(sanearConfig({ modo: 'fiesta', dificultad }), { azar: azarDe('x'), fuente: 'banco', fecha: '' });
    const k = Array.from({ length: 50 }, (_, i) => { const e = s.siguiente(i + 1, 50); return e.tipo === 'palabras' ? claveParDe(e.a, e.b) : ''; });
    expect(new Set(k).size).toBe(50);
  });
  it('sigue dando pares cuando se agota una categoría', () => {
    const s = crearSelector(sanearConfig({ modo: 'categorias', categorias: ['series'], dificultad: 'dificil' }), { azar: azarDe('y'), fuente: 'banco', fecha: '' });
    for (let i = 1; i < 80; i++) { const e = s.siguiente(i, 80); expect(e.categoria).toBe('series'); if (e.tipo === 'palabras') expect(normalizar(e.a)).not.toBe(normalizar(e.b)); }
  });
  it('orden progresivo va de fácil a difícil', () => {
    const dif = new Map(pares.map((p) => [claveParDe(p.a, p.b), p.dificultad]));
    const s = crearSelector(sanearConfig({ modo: 'fiesta', orden: 'progresivo' }), { azar: azarDe('z'), fuente: 'banco', fecha: '' });
    const e = s.siguiente(1, 9); expect(e.tipo === 'palabras' && dif.get(claveParDe(e.a, e.b))).toBe('facil');
  });
  it('desafío diario determinista', () => {
    expect(paresDelDia('2026-12-25')).toEqual(paresDelDia('2026-12-25'));
    expect(paresDelDia('2026-12-25')).not.toEqual(paresDelDia('2026-12-26'));
    expect(paresDelDia('2026-12-25')).toHaveLength(5);
  });
});
describe('datos que llegan de afuera', () => {
  it('configuración absurda queda dentro de los límites', () => {
    const c = sanearConfig({ modo: 'parejas', maxJugadores: 7, desafios: 1e9, segundosTotal: -4, vidas: NaN, categorias: ['x', 'futbol', 'futbol'] });
    expect([c.maxJugadores, c.desafios, c.segundosTotal, c.vidas, c.categorias]).toEqual([6, 50, 30, 3, ['futbol']]);
    expect(sanearConfig({ modo: 'constructor' }).modo).toBe('clasico');
    for (const m of MODOS) { const x = sanearConfig({ modo: m.id }); expect(x.maxJugadores).toBeLessThanOrEqual(FICHAS[m.id].max); }
  });
  it('avatar bloqueado o inventado vuelve al base', () => {
    expect(sanearAvatar({ color: 'x', cabeza: 'corona', boca: '<script>' })).toMatchObject({ color: 'rosa', cabeza: 'nada', boca: 'sonrisa' });
    expect(sanearAvatar({ cabeza: 'corona' }, 6).cabeza).toBe('corona');
  });
  it('conjunto propio', () => {
    expect(sanearConjunto({ nombre: 'F', palabras: ['a', 'A', 3, ''], pares: [{ a: 'x', b: 'X' }, { a: 'x', b: 'y' }, null] })).toMatchObject({ palabras: ['A'], pares: [{ a: 'x', b: 'y' }] });
    expect(sanearConjunto('hola')).toBeNull();
  });
});

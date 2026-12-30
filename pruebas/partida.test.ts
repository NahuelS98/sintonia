import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AVATAR_BASE } from '../compartido/avatares.ts';
import { sanearConfig } from '../compartido/modos.ts';
import type { Config, Resultado } from '../compartido/tipos.ts';
import { azarDe } from '../servidor/azar.ts';
import { NORMAL, Partida } from '../servidor/partida.ts';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

function armar(cfg: Partial<Config>, n: number, extra = {}) {
  const ids = Array.from({ length: n }, (_, i) => 'j' + (i + 1));
  let res: Resultado | null = null;
  const p = new Partida({ cfg: sanearConfig(cfg), orden: ids, fecha: '2026-12-25', azar: azarDe('t'), tiempos: NORMAL, jugadores: ids.map((id) => ({ id, nombre: id, avatar: AVATAR_BASE, marca: 0 })), cambio: () => {}, fin: (r) => { res = r; }, ...extra });
  p.empezar();
  const v = (id = 'j1') => p.verComo(id);
  const dar = (o: Record<string, string>) => { for (const [id, t] of Object.entries(o)) { const r = p.responder(id, v(id).ronda, t); if (!r.ok) throw new Error(`${id}: ${r.error}`); } };
  const pasar = (ms: number) => vi.advanceTimersByTime(ms);
  const abrir = () => pasar(NORMAL.presentar);
  const revelar = () => pasar(NORMAL.revelar);
  const todos = (t: string) => Object.fromEntries(ids.map((id) => [id, t]));
  return { p, v, dar, pasar, abrir, revelar, todos, ids, fin: () => res as Resultado | null };
}

describe('Clásico', () => {
  it('recorrido del ejemplo: tres intentos', () => {
    const g = armar({ modo: 'clasico', desafios: 1 }, 2);
    expect(g.v().fase).toBe('PRESENTING');
    g.abrir();
    g.dar({ j1: 'HELADO', j2: 'VERANO' }); g.revelar(); g.pasar(NORMAL.sigue);
    expect(g.v().estimulo).toMatchObject({ a: 'HELADO', b: 'VERANO' });
    g.abrir(); g.dar({ j1: 'CALOR', j2: 'PLAYA' }); g.revelar(); g.pasar(NORMAL.sigue);
    g.abrir(); g.dar({ j1: 'MAR', j2: 'mar' }); g.revelar();
    expect(g.v().resultado).toMatchObject({ logrado: true, intento: 3 });
    g.pasar(NORMAL.logro);
    expect(g.fin()).toMatchObject({ logrados: 1, intentos: 3, sync: 33 });
  });
  it('oculta las respuestas ajenas hasta la revelación', () => {
    const g = armar({ modo: 'clasico' }, 2); g.abrir();
    g.p.escribe('j2', true); expect(g.v().estados.j2).toBe('escribiendo');
    g.dar({ j2: 'zanahoria' });
    expect(JSON.stringify(g.v('j1'))).not.toContain('zanahoria');
    expect(g.v('j1').estados.j2).toBe('confirmado');
    expect(g.v('j2')).toMatchObject({ tuRespuesta: 'zanahoria', fase: 'WAITING' });
    g.dar({ j1: 'perejil' });
    expect(g.v('j1').fase).toBe('REVEALING'); expect(JSON.stringify(g.v('j1'))).toContain('zanahoria');
  });
  it('rechaza duplicadas, tardías y de rondas anteriores', () => {
    const g = armar({ modo: 'clasico' }, 2);
    const antes = g.v().ronda;
    expect(g.p.responder('j1', antes, 'mar').ok).toBe(false);
    g.abrir(); g.dar({ j1: 'uno' });
    expect(g.p.responder('j1', antes, 'dos').ok).toBe(false);
    g.dar({ j2: 'tres' }); g.revelar(); g.pasar(NORMAL.sigue); g.abrir();
    expect(g.p.responder('j1', antes, 'cuatro')).toMatchObject({ ok: false, error: 'Esa ronda ya cerró.' });
  });
  it('pasar de desafío necesita a los dos', () => {
    const g = armar({ modo: 'clasico', desafios: 2 }, 2); g.abrir();
    g.p.saltar('j1'); expect(g.v().numero).toBe(1);
    g.p.saltar('j2'); expect(g.v().numero).toBe(2);
  });
  it('sin repetición', () => {
    const g = armar({ modo: 'clasico', repetir: false }, 2); g.abrir();
    g.dar({ j1: 'aaa', j2: 'bbb' }); g.revelar(); g.pasar(NORMAL.sigue); g.abrir();
    g.dar({ j1: 'ccc', j2: 'ddd' }); g.revelar(); g.pasar(NORMAL.sigue); g.abrir();
    expect(g.p.responder('j1', g.v().ronda, 'aaa').ok).toBe(false);
  });
});
describe('Fiesta', () => {
  it('suma por grupo y cierra por tiempo', () => {
    const g = armar({ modo: 'fiesta', desafios: 5, segundos: 20 }, 6); g.abrir();
    g.dar({ j1: 'xmar', j2: 'xhelado', j3: 'XMAR', j5: 'xhelado', j6: 'xmar' });
    g.pasar(19_999); expect(g.v().fase).toBe('WAITING');
    g.pasar(1); expect(g.v().fase).toBe('REVEALING');
    expect(g.p.responder('j4', g.v('j4').ronda, 'xmar').ok).toBe(false);
    g.revelar();
    expect(g.v().puntos).toEqual({ j1: 200, j2: 100, j3: 200, j4: 0, j5: 100, j6: 200 });
    expect(g.v().resultado!.sinResponder).toEqual(['j4']);
    for (const id of g.ids) g.p.continuar(id);
    expect(g.v().numero).toBe(2);
  });
  it('nadie responde: no hay coincidencia', () => {
    const g = armar({ modo: 'fiesta', segundos: 10 }, 3); g.abrir(); g.pasar(10_000); g.revelar();
    expect(g.v().resultado).toMatchObject({ grupos: [], sync: 0, logrado: false });
    expect(Object.values(g.v().puntos)).toEqual([0, 0, 0]);
  });
});
describe('Todos en sintonía', () => {
  it('todos deben coincidir y se informa la sincronización', () => {
    const g = armar({ modo: 'todos', desafios: 1, segundos: 15 }, 10); g.abrir();
    g.dar({ ...g.todos('xmar'), j7: 'xsol', j8: 'xsol', j9: 'xsol', j10: 'xpan' }); g.revelar();
    expect(g.v().resultado).toMatchObject({ logrado: false, sync: 60 });
    g.pasar(NORMAL.sigue); expect(g.v().estimulo).toMatchObject({ a: 'xmar', b: 'xsol' });
    g.abrir(); g.dar(g.todos('verano')); g.revelar(); expect(g.v().resultado).toMatchObject({ logrado: true, sync: 100, perfecto: true });
  });
  it('coincidir sin que respondan todos no alcanza; suma palabra nueva', () => {
    const g = armar({ modo: 'todos', segundos: 10 }, 3); g.abrir(); g.dar({ j1: 'xmar', j2: 'xmar' }); g.pasar(10_000); g.revelar();
    expect(g.v().resultado!.logrado).toBe(false); g.pasar(NORMAL.sigue);
    const e = g.v().estimulo!; expect(e).toMatchObject({ a: 'xmar' }); expect(e.tipo === 'palabras' && e.b).not.toBe('xmar');
  });
  it('nadie responde: repite el par', () => {
    const g = armar({ modo: 'todos', segundos: 10 }, 3); const e = g.v().estimulo; g.abrir(); g.pasar(10_000); g.revelar(); g.pasar(NORMAL.sigue);
    expect(g.v().estimulo).toEqual(e);
  });
  it('máximo de intentos', () => {
    const g = armar({ modo: 'todos', desafios: 2, maxIntentos: 5 }, 3);
    for (let i = 0; i < 5; i++) { g.abrir(); g.dar({ j1: 'a' + i, j2: 'b' + i, j3: 'c' + i }); g.revelar(); g.pasar(NORMAL.sigue); }
    expect(g.v()).toMatchObject({ numero: 2, logrados: 0 });
  });
});
describe('Parejas', () => {
  it('avanzan por separado, no se espían y puntúan por intento', () => {
    const g = armar({ modo: 'parejas', desafios: 1 }, 4); g.abrir();
    g.dar({ j1: 'secretouno', j2: 'secretodos' }); g.revelar(); g.pasar(NORMAL.sigue); g.abrir();
    expect(g.v('j1').intento).toBe(2); expect(g.v('j3').intento).toBe(1);
    expect(JSON.stringify(g.v('j3'))).not.toContain('secreto');
    g.dar({ j3: 'xmar', j4: 'xmar' }); g.revelar(); g.pasar(NORMAL.logro);
    expect(g.v('j3')).toMatchObject({ fase: 'WAITING', desafioParejas: null });
    expect(JSON.stringify(g.v('j3'))).not.toContain('secreto');
    g.dar({ j1: 'xsol', j2: 'xsol' }); g.revelar(); g.pasar(NORMAL.logro);
    expect(g.v('j1').desafioParejas).toHaveLength(2); expect(g.v('j1').faseHasta).not.toBeNull();
    expect(g.v('j1').puntos).toEqual({ j1: 400, j2: 400, j3: 500, j4: 500 });
    g.pasar(NORMAL.parejas);
    expect(g.fin()!.ranking.map((r) => [r.jugadores.join('+'), r.puesto, r.puntos])).toEqual([['j3+j4', 1, 500], ['j1+j2', 2, 400]]);
  });
  it('sin coincidir a tiempo: cero', () => {
    const g = armar({ modo: 'parejas', desafios: 1, segundosTotal: 60 }, 4); g.abrir();
    g.dar({ j1: 'xx', j2: 'xx' }); g.pasar(60_000);
    expect(g.v().desafioParejas!.map((d) => [d.logrado, d.puntos])).toEqual([[true, 500], [false, 0]]);
  });
  it('empate de puntos se define por tiempo', () => {
    const g = armar({ modo: 'parejas', desafios: 1 }, 4); g.abrir(); g.pasar(1000); g.dar({ j3: 'xx', j4: 'xx' }); g.pasar(1000); g.dar({ j1: 'xx', j2: 'xx' }); g.revelar(); g.pasar(NORMAL.logro); g.pasar(NORMAL.parejas);
    expect(g.fin()!.ranking[0].jugadores).toEqual(['j3', 'j4']);
  });
});
describe('Contrarreloj', () => {
  it('el tiempo total se detiene en las transiciones y puntúa por intento', () => {
    const g = armar({ modo: 'contrarreloj', segundosTotal: 60, segundos: 0 }, 2);
    expect(g.v()).toMatchObject({ totalResta: 60_000, totalLimite: null }); g.abrir(); g.pasar(10_000);
    g.dar({ j1: 'xx', j2: 'xx' }); expect(g.v().totalResta).toBe(50_000);
    g.revelar(); g.pasar(NORMAL.logro); expect(g.v().totalResta).toBe(50_000); expect(g.v().puntos.j1).toBe(300);
    g.abrir(); g.dar({ j1: 'yy' }); g.pasar(50_000); expect(g.v().fase).toBe('REVEALING');
    expect(g.v().resultado!.respuestas).toHaveLength(1);
    g.revelar(); g.pasar(NORMAL.logro); expect(g.fin()).toMatchObject({ logrados: 1, parcial: false });
  });
  it('de a tres usa puntos de Fiesta', () => { const g = armar({ modo: 'contrarreloj' }, 3); expect(g.v()).toMatchObject({ mecanica: 'grupos', coop: false }); });
  it('variante cooperativa', () => { const g = armar({ modo: 'contrarreloj', variante: 'coop' }, 5); expect(g.v()).toMatchObject({ mecanica: 'cadena', coop: true, requeridos: 5 }); });
});
describe('Presión', () => {
  it('cooperativo: acelera al coincidir y pierde una sola vida por ronda', () => {
    const g = armar({ modo: 'presion', variante: 'coop' }, 4); g.abrir();
    expect(g.v().limiteDura).toBe(20_000); g.dar(g.todos('xx')); g.revelar(); g.pasar(NORMAL.logro); g.abrir();
    expect(g.v().limiteDura).toBe(18_000);
    g.dar({ j1: 'a1', j2: 'a2', j3: 'a3', j4: 'a4' }); g.revelar(); expect(g.v().vidas).toBe(3); g.pasar(NORMAL.sigue); g.abrir();
    for (let v = 2; v >= 0; v--) { g.pasar(18_000); g.revelar(); expect(g.v().vidas).toBe(v); g.pasar(NORMAL.sigue); g.abrir(); }
    expect(g.fin()).toMatchObject({ logrados: 1, vidasPerdidas: 3 });
  });
  it('competitivo: el que no responde pierde vidas y queda mirando', () => {
    const g = armar({ modo: 'presion', variante: 'comp', vidas: 1 }, 3); g.abrir(); g.dar({ j1: 'xx', j2: 'xx' }); g.pasar(20_000); g.revelar();
    expect(g.v().vidasDe).toEqual({ j1: 1, j2: 1, j3: 0 }); g.pasar(NORMAL.grupos); g.abrir();
    expect(g.v('j3')).toMatchObject({ juegas: false, limiteDura: 18_000 }); expect(g.p.responder('j3', g.v().ronda, 'yy').ok).toBe(false);
    g.dar({ j2: 'zz' }); g.pasar(18_000); g.revelar(); g.pasar(NORMAL.grupos);
    expect(g.fin()!.ranking[0].jugadores).toEqual(['j2']);
  });
});
describe('Pareja', () => {
  it('la equivalencia necesita a los dos', () => {
    const g = armar({ modo: 'pareja', desafios: 5 }, 2); expect(g.v().estimulo!.tipo).toBe('pregunta'); g.abrir();
    g.dar({ j1: 'milanesa con papas', j2: 'milanesa y papas fritas' }); g.revelar();
    expect(g.v().equivalencia).toEqual({ votos: [], abierta: true });
    g.p.equivaler('j1', true); expect(g.v().resultado!.logrado).toBe(false);
    g.p.equivaler('j2', true); expect(g.v().resultado).toMatchObject({ logrado: true, aceptada: true });
    g.pasar(NORMAL.sigue); g.abrir(); g.dar({ j1: 'pizza', j2: 'sushi' }); g.revelar();
    g.p.equivaler('j1', true); g.p.equivaler('j2', false); expect(g.v().equivalencia!.abierta).toBe(false);
    for (let i = 0; i < 3; i++) { g.pasar(i ? NORMAL.grupos : NORMAL.sigue); g.abrir(); g.dar(g.todos('pizza')); g.revelar(); }
    g.pasar(NORMAL.grupos); expect(g.fin()).toMatchObject({ sync: 80, total: 5 });
  });
});
describe('Supervivencia', () => {
  it('cinco intentos por desafío, tres vidas', () => {
    const g = armar({ modo: 'supervivencia', vidas: 3 }, 2); g.abrir(); g.dar(g.todos('xx')); g.revelar(); g.pasar(NORMAL.logro);
    for (let d = 0; d < 3; d++) { expect(g.v().vidas).toBe(3 - d); for (let i = 0; i < 5; i++) { g.abrir(); g.dar({ j1: `a${i}`, j2: `b${i}` }); g.revelar(); g.pasar(NORMAL.sigue); } }
    expect(g.fin()).toMatchObject({ logrados: 1, vidasPerdidas: 3 });
  });
  it('umbral del 50% redondea hacia arriba', () => {
    const g = armar({ modo: 'supervivencia', umbral: 50 }, 5); g.abrir(); g.dar({ j1: 'xx', j2: 'xx', j3: 'yy', j4: 'zz', j5: 'ww' }); g.revelar(); expect(g.v().resultado!.logrado).toBe(false);
    g.pasar(NORMAL.sigue); g.abrir(); g.dar({ j1: 'aa', j2: 'aa', j3: 'aa', j4: 'bb', j5: 'cc' }); g.revelar(); expect(g.v().resultado!.logrado).toBe(true);
  });
});
describe('Visual, Categorías, Diario y Personalizado', () => {
  it('ilustraciones: nombrar un dibujo no vale', () => {
    const g = armar({ modo: 'visual' }, 3); g.abrir(); const e = g.v().estimulo!; expect(e.tipo).toBe('ilustraciones');
    if (e.tipo === 'ilustraciones') expect(g.p.responder('j1', g.v().ronda, e.a === 'arbol' ? 'Árbol' : e.a === 'montana' ? 'montaña' : e.a)).toMatchObject({ ok: false });
  });
  it('visual cooperativo sigue con las palabras escritas', () => {
    const g = armar({ modo: 'visual', variante: 'coop' }, 3); g.abrir(); g.dar({ j1: 'xx', j2: 'xx', j3: 'yy' }); g.revelar(); g.pasar(NORMAL.sigue);
    expect(g.v().estimulo).toMatchObject({ tipo: 'palabras', a: 'xx', b: 'yy' });
  });
  it('categoría elegida', () => { const g = armar({ modo: 'categorias', categorias: ['futbol'] }, 4); expect(g.v().estimulo!.categoria).toBe('futbol'); });
  it('diario: mismo par para dos salas', () => { expect(armar({ modo: 'diario' }, 2).v().estimulo).toEqual(armar({ modo: 'diario' }, 7, { azar: azarDe('otra') }).v().estimulo); });
  it('personalizado: pares propios y prohibidas', () => {
    const conjunto = { id: '1', nombre: 'Familia', palabras: [], pares: [{ a: 'tía', b: 'asado' }], preguntas: [], prohibidas: ['Domingo'] };
    const g = armar({ modo: 'personalizado' }, 3, { conjunto }); g.abrir();
    expect(g.v().estimulo).toMatchObject({ a: 'tía', b: 'asado', categoria: 'Familia' }); expect(g.p.responder('j1', g.v().ronda, 'domingo').ok).toBe(false);
  });
});
describe('Pausa y ausencias', () => {
  it('la pausa congela los relojes', () => {
    const g = armar({ modo: 'clasico', segundos: 20 }, 2); g.abrir(); g.pasar(5000); g.p.pausar(); g.pasar(60_000);
    expect(g.v()).toMatchObject({ pausado: true, fase: 'ANSWERING', limite: null }); expect(g.p.responder('j1', g.v().ronda, 'mar').ok).toBe(false);
    g.p.reanudar(); expect(g.v().limite! - Date.now()).toBe(15_000); g.pasar(15_000); expect(g.v().fase).toBe('REVEALING');
  });
  it('la pausa no regala tiempo total', () => {
    const g = armar({ modo: 'contrarreloj', segundosTotal: 60, segundos: 0 }, 2); g.p.pausar(); g.p.reanudar(); g.abrir(); g.pasar(1000); g.p.pausar(); g.pasar(9000); g.p.reanudar(); g.pasar(1000); expect(g.v().totalResta).toBe(58_000);
  });
  it('si se va quien faltaba, la ronda cierra', () => { const g = armar({ modo: 'todos' }, 4); g.abrir(); g.dar({ j1: 'xx', j2: 'xx', j3: 'xx' }); g.p.retirar('j4'); expect(g.v().resultado!.logrado).toBe(true); });
});

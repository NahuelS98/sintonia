import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { Config, ModoId, SalaVista } from '../compartido/tipos.ts';
import { crearServidor } from '../servidor/app.ts';
import { Bot, CORTO } from './cliente.ts';
import { BotNube, nubeLocal } from './cliente-nube.ts';

// Las mismas pruebas contra las dos versiones del servidor.
describe.each(['node', 'supabase'] as const)('%s', (version) => {
let srv: Awaited<ReturnType<typeof crearServidor>> | null = null;
const nube = nubeLocal();
let bots: Bot[] = [];
beforeAll(async () => { if (version === 'node') srv = await crearServidor({ tiempos: CORTO }); });
afterAll(() => srv?.cerrar());
afterEach(() => { bots.forEach((b) => b.cortar()); bots = []; });
const bot = (n: string): Bot => { const b = srv ? new Bot(srv.puerto, n) : new BotNube(nube, n); bots.push(b); return b; };

async function mesa(n: number, config: Partial<Config>, conjunto?: object) {
  const js = Array.from({ length: n }, (_, i) => bot(`Jugador ${i + 1}`));
  const r = await js[0].crear(config, conjunto);
  expect(r).toMatchObject({ ok: true }); expect(r.codigo).toMatch(/^[A-Z2-9]{6}$/);
  for (const j of js.slice(1)) expect(await j.entrar(r.codigo)).toMatchObject({ ok: true });
  await js[0].hasta((v) => v.jugadores.length === n);
  return js;
}
async function arrancar(js: Bot[]) { for (const j of js) await j.pedir('listo', { si: true }); expect(await js[0].pedir('iniciar')).toMatchObject({ ok: true }); }
const base = (x: SalaVista) => (x.juego!.intento % 2 ? 'xmar' : 'xsol');

describe('salas', () => {
  it('mensajes claros al entrar', async () => {
    const [a] = await mesa(2, { modo: 'clasico' });
    const c = bot('C');
    expect(await c.entrar('ABC')).toMatchObject({ ok: false, motivo: 'codigo' });
    expect(await c.entrar('ZZZZZZ')).toMatchObject({ ok: false, motivo: 'inexistente' });
    expect(await c.entrar(a.codigo)).toMatchObject({ ok: false, motivo: 'completa' });
    const [d] = await mesa(3, { modo: 'fiesta' });
    expect(await c.pedir('entrar', { codigo: d.codigo, perfil: { nombre: '   ' } })).toMatchObject({ ok: false, motivo: 'nombre' });
  });
  it('doce entran, el trece no; colores únicos', async () => {
    const js = await mesa(12, { modo: 'fiesta' });
    expect(await bot('13').entrar(js[0].codigo)).toMatchObject({ motivo: 'completa' });
    const v = await js[11].hasta((x) => x.jugadores.length === 12);
    expect(new Set(v.jugadores.map((j) => j.avatar.color)).size).toBe(12);
  });
  it('nombres iguales se distinguen', async () => {
    const [a] = await mesa(1, { modo: 'fiesta' }); const b = bot('jugador 1'); await b.entrar(a.codigo);
    expect((await a.hasta((v) => v.jugadores.length === 2)).jugadores.map((j) => j.marca)).toEqual([1, 2]);
  });
  it('permisos del anfitrión, expulsión y traspaso', async () => {
    const [a, b, c] = await mesa(3, { modo: 'fiesta' });
    expect(await b.pedir('configurar', { config: { modo: 'todos' } })).toMatchObject({ ok: false });
    expect(await b.pedir('expulsar', { jugador: a.v!.tu })).toMatchObject({ ok: false });
    expect(await a.pedir('iniciar')).toMatchObject({ ok: false });
    await a.pedir('expulsar', { jugador: c.v!.tu }); await a.hasta((v) => v.jugadores.length === 2); expect(c.eventos).toEqual(['expulsado']);
    await a.pedir('salir'); expect((await b.hasta((v) => v.jugadores.length === 1)).jugadores[0].anfitrion).toBe(true);
  });
  it('no se entra a una partida empezada', async () => {
    const js = await mesa(3, { modo: 'fiesta' }); await arrancar(js); await js[0].hasta((v) => v.juego);
    expect(await bot('Tarde').entrar(js[0].codigo)).toMatchObject({ motivo: 'comenzada' });
  });
  it('mensajes basura no rompen el servidor', async () => {
    const [a] = await mesa(2, { modo: 'clasico' });
    a.s.emit('responder', null); a.s.emit('configurar', [1, 2]); a.s.emit('expulsar', { jugador: { $ne: 1 } }, 'x'); a.s.emit('cambiarPerfil', { nombre: {}, avatar: 7 });
    expect(await a.pedir('cambiarPerfil', { nombre: 'Ok', avatar: null })).toMatchObject({ ok: true });
  });
});

describe('partidas completas por red', () => {
  const casos: [ModoId, number, Partial<Config>][] = [
    ['clasico', 2, { desafios: 3 }], ['fiesta', 3, { desafios: 5 }], ['fiesta', 8, { desafios: 5, contenido: 'preguntas' }], ['fiesta', 12, { desafios: 5 }],
    ['todos', 3, { desafios: 2 }], ['todos', 6, { desafios: 2 }], ['todos', 12, { desafios: 2 }],
    ['parejas', 4, { desafios: 3 }], ['parejas', 6, { desafios: 2 }], ['parejas', 8, { desafios: 2, parejas: 'manual' }], ['parejas', 12, { desafios: 2 }],
    ['pareja', 2, { desafios: 5 }], ['categorias', 2, { desafios: 5 }], ['categorias', 6, { desafios: 5 }], ['categorias', 4, { desafios: 5, variante: 'coop' }],
    ['visual', 2, { desafios: 3 }], ['visual', 8, { desafios: 3 }], ['visual', 4, { desafios: 3, variante: 'coop' }], ['diario', 2, {}], ['diario', 4, {}],
  ];
  it.each(casos)('%s con %i jugadores', async (modo, n, cfg) => {
    const js = await mesa(n, { modo, ...cfg, segundos: modo === 'fiesta' ? 20 : 0 });
    const deA2 = modo === 'parejas';
    // En cadena fallan el primer intento y coinciden en el segundo; por puntos se parten en dos grupos.
    js.forEach((j, i) => { j.piensa = (v) => (v.juego!.mecanica === 'cadena' && v.juego!.intento === 1 ? `falla${deA2 ? v.orden.indexOf(v.tu) % 2 : i}x`.replace(/\d/g, (d) => 'abcdefghij'[+d]) + 'q'.repeat(i) : v.juego!.mecanica === 'grupos' && n > 2 ? (i < 2 ? 'xdos' : 'xmuchos') : base(v)); });
    await arrancar(js);
    const vs = await Promise.all(js.map((j) => j.hasta((v) => v.resultado)));
    const r = vs[0].resultado!;
    expect(vs.every((v) => JSON.stringify(v.resultado) === JSON.stringify(r))).toBe(true); // igual en todos los dispositivos
    expect(r.parcial).toBe(false); expect(js.flatMap((j) => j.fugas)).toEqual([]);
    const des = modo === 'diario' ? 5 : cfg.desafios!;
    if (r.mecanica === 'cadena') { expect(r.desafios).toHaveLength(deA2 ? (des * n) / 2 : des); expect(r.desafios.every((d) => d.logrado && d.intentos === 2)).toBe(true); }
    else if (n > 2) { expect(r.ranking.map((f) => f.puntos).sort((a, b) => b - a)).toEqual([...Array(n - 2).fill((n - 3) * 100 * des), 100 * des, 100 * des].sort((a, b) => b - a)); }
    else expect(r.sync).toBe(100);
    if (deA2) expect(new Set(r.ranking.map((f) => f.puntos))).toEqual(new Set([400 * des]));
  });
  it('contrarreloj, presión y supervivencia terminan', async () => {
    const c = await mesa(2, { modo: 'contrarreloj', segundosTotal: 30 }); // 30 s es el mínimo; se corta antes
    c.forEach((j) => (j.piensa = base)); await arrancar(c); await c[0].hasta((v) => (v.juego?.logrados ?? 0) >= 3);
    expect(await c[1].pedir('terminar')).toMatchObject({ ok: false }); await c[0].pedir('terminar');
    expect((await c[1].hasta((v) => v.resultado)).resultado).toMatchObject({ parcial: true });
    const s = await mesa(4, { modo: 'supervivencia', umbral: 75, vidas: 3 });
    s.forEach((j, i) => (j.piensa = (v) => (v.juego!.logrados < 2 && i < 3 ? base(v) : 'solo' + 'abcd'[i] + 'z'.repeat(v.juego!.intento)))); await arrancar(s);
    expect((await s[3].hasta((v) => v.resultado)).resultado).toMatchObject({ logrados: 2, vidasPerdidas: 3, parcial: false });
  });
  it('presión competitiva: queda uno en pie', async () => {
    const js = await mesa(3, { modo: 'presion', variante: 'comp', vidas: 1 }); js[0].piensa = base; await arrancar(js);
    const v = await js[2].hasta((x) => x.resultado, 25000); expect(v.resultado!.ranking[0].jugadores).toEqual([js[0].v!.tu]);
  });
  it('personalizado con preguntas propias', async () => {
    const js = await mesa(2, { modo: 'personalizado', contenido: 'preguntas', desafios: 5 }, { nombre: 'Nosotros', preguntas: [{ texto: '¿Dónde fue la primera cita?' }] });
    js.forEach((j) => (j.piensa = () => 'en el puerto')); await arrancar(js); expect((await js[1].hasta((v) => v.resultado)).resultado).toMatchObject({ sync: 100, total: 5 });
  });
  it('revancha inmediata y vuelta a la sala', async () => {
    const js = await mesa(2, { modo: 'clasico', desafios: 1 }); js.forEach((j) => (j.piensa = base)); await arrancar(js);
    const uno = (await js[0].hasta((v) => v.resultado)).resultado!.id;
    await js[1].pedir('revancha'); await js[0].hasta((v) => v.jugadores[1].listo); await js[0].pedir('revancha');
    await js[0].hasta((v) => v.resultado && v.resultado.id !== uno); await js[0].pedir('aLobby'); expect((await js[1].hasta((v) => v.fase === 'LOBBY')).jugadores).toHaveLength(2);
  });
});

describe('conexiones', () => {
  it('de a dos: pausa, recupera estado y sigue', async () => {
    const js = await mesa(2, { modo: 'clasico', desafios: 1 }); await arrancar(js); await js[1].hasta((v) => v.fase === 'ANSWERING');
    await js[1].pedir('responder', { ronda: js[1].v!.juego!.ronda, texto: 'xmar' });
    js[1].cortar(); expect((await js[0].hasta((v) => v.pausa)).juego!.pausado).toBe(true);
    expect(await js[1].reconectar()).toMatchObject({ ok: true });
    expect((await js[1].hasta((v) => !v.pausa)).juego).toMatchObject({ tuRespuesta: 'xmar', pausado: false });
    await js[0].hasta((v) => !v.pausa); await js[0].pedir('responder', { ronda: js[0].v!.juego!.ronda, texto: 'xmar' }); expect((await js[0].hasta((v) => v.resultado)).resultado!.logrados).toBe(1);
  });
  it('de a dos: si no vuelve, regresa a la sala con lo parcial y traspasa la corona', async () => {
    const js = await mesa(2, { modo: 'clasico', desafios: 3 }); js.forEach((j) => (j.piensa = base)); await arrancar(js); await js[1].hasta((v) => (v.juego?.logrados ?? 0) >= 1); js[0].cortar();
    const v = await js[1].hasta((x) => x.fase === 'LOBBY'); expect(v.resultado).toMatchObject({ parcial: true }); expect(v.jugadores).toMatchObject([{ anfitrion: true }]);
    expect(await js[0].reconectar()).toMatchObject({ ok: false, motivo: 'fuera' });
  });
  it('en grupo sin tiempo: el anfitrión decide continuar', async () => {
    const js = await mesa(4, { modo: 'todos', desafios: 1 }); js.slice(0, 3).forEach((j) => (j.piensa = base)); await arrancar(js); await js[3].hasta((v) => v.fase === 'ANSWERING'); const id = js[3].v!.tu; js[3].cortar();
    await js[0].hasta((v) => v.jugadores.some((j) => j.vencido)); expect(await js[1].pedir('continuarSin', { jugador: id })).toMatchObject({ ok: false });
    await js[0].pedir('continuarSin', { jugador: id }); expect((await js[0].hasta((v) => v.resultado)).resultado!.logrados).toBe(1);
  });
  it('en grupo con tiempo conserva puntaje al volver', async () => {
    const js = await mesa(4, { modo: 'fiesta', desafios: 5, segundos: 5 }); js.forEach((j) => (j.piensa = () => 'xx')); await arrancar(js); await js[3].hasta((v) => (v.juego?.numero ?? 0) >= 2); js[3].piensa = null; js[3].cortar();
    await js[3].reconectar(); expect((await js[3].hasta((v) => v.juego)).juego!.puntos[js[3].v!.tu]).toBeGreaterThanOrEqual(300);
  });
  it('mismo perfil desde otra pestaña recupera su lugar', async () => {
    const js = await mesa(3, { modo: 'fiesta' }); const id = js[2].v!.tu; js[2].cortar(); await js[0].hasta((v) => v.jugadores.some((j) => !j.conectado));
    const x = bot('Otro'); x.perfil = js[2].perfil; expect(await x.entrar(js[0].codigo)).toMatchObject({ ok: true, id });
  });
});

describe('estadísticas', () => {
  it('guarda perfil, compartidas, logros y diario una sola vez', async () => {
    const js = await mesa(2, { modo: 'diario' }); js.forEach((j) => (j.piensa = base)); await arrancar(js); await js[0].hasta((v) => v.resultado);
    const p = await js[0].pedir('perfil', { id: js[0].perfil });
    expect(p.stats).toMatchObject({ partidas: 1, ganadas: 1, coincidencias: 5, primerIntento: 5, mejorRacha: 5, dias: 1 }); expect(p.stats.logros).toEqual(expect.arrayContaining(['primera', 'racha-5', 'una-neurona', 'partida-perfecta'])); expect(js[0].logros).toContain('primera');
    expect(p.compartidas[0]).toMatchObject({ nombre: 'Jugador 2', partidas: 1, iguales: 5, rondas: 5, primer: 5 }); expect(p.diario).toMatchObject({ racha: 1, hecho: { con: ['Jugador 2'] } });
    js.forEach((j, i) => (j.piensa = (v) => (v.juego!.intento < 3 ? 'n' + 'ab'[i] + 'c'.repeat(v.juego!.intento) : 'xx'))); await js[0].pedir('revancha'); await js[1].pedir('revancha'); await js[0].hasta((v) => v.juego); expect((await js[0].hasta((v) => v.resultado)).resultado!.practica).toBe(true);
    const q = await js[0].pedir('perfil', { id: js[0].perfil }); expect(q.diario).toEqual(p.diario); expect(q.stats.partidas).toBe(2);
  });
});
});

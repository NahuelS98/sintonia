import { motor } from './tiempo.ts';
import { nivelDe, XP } from '../compartido/progreso.ts';
import type { Avatar } from '../compartido/avatares.ts';
import type { Compartida, DiarioRegistro, Estadisticas, PerfilVista, Resultado, RondaVista } from '../compartido/tipos.ts';
import type { Almacen } from './almacen.ts';

export const VACIAS = (): Estadisticas => ({ partidas: 0, ganadas: 0, coincidencias: 0, primerIntento: 0, desafios: 0, intentos: 0, mejorRacha: 0, rachaActual: 0, msRespuestas: 0, respuestas: 0, categorias: {}, palabras: {}, puntajeMax: 0, dias: 0, mejorDias: 0, ultimoDia: '', xp: 0, logros: [], mejorSupervivencia: 0 });
const sumar = (o: Record<string, number>, k: string, n = 1) => { o[k] = (Object.hasOwn(o, k) ? o[k] : 0) + n; };
/** Conserva las claves más usadas para que el documento no crezca sin fin. */
const podar = (o: Record<string, number>, max = 300) => Object.keys(o).length <= max ? o : Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, max / 2));

export const ZONA = globalThis.process?.env?.ZONA_HORARIA ?? 'America/Montevideo';
export const fechaDe = (ms = motor.ahora()) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);
export const ayerDe = (f: string) => new Date(Date.parse(f + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10);
const semanaDe = (f: string) => { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };

const grupoDe = (r: RondaVista, id: string) => { const x = r.respuestas.find((y) => y.jugador === id); return x ? r.respuestas.filter((y) => y.grupo === x.grupo).map((y) => y.jugador) : []; };
const textoDe = (r: RondaVista, id: string) => r.respuestas.find((y) => y.jugador === id)?.texto.toLocaleUpperCase('es');

export class Registro {
  constructor(private a: Almacen) {}
  stats(perfil: string): Estadisticas { return { ...VACIAS(), ...this.a.leer<Estadisticas>('perfiles', perfil) }; }
  nivel(perfil: string | null) { const s = perfil ? this.stats(perfil) : VACIAS(); return { nivel: nivelDe(s.xp), logros: s.logros }; }

  vista(perfil: string): PerfilVista {
    const hoy = fechaDe();
    const s = this.stats(perfil);
    if (s.ultimoDia !== hoy && s.ultimoDia !== ayerDe(hoy)) s.dias = 0;
    const compartidas = this.a.listar<Compartida>('compartidas', perfil + '|').map((x) => x.dato).sort((x, y) => y.partidas - x.partidas).slice(0, 50);
    let racha = 0, f = hoy;
    if (!this.a.leer('diario', `${perfil}|${f}`)) f = ayerDe(f);
    while (this.a.leer('diario', `${perfil}|${f}`)) { racha++; f = ayerDe(f); }
    return { stats: s, compartidas, diario: { fecha: hoy, racha, hecho: this.a.leer<DiarioRegistro>('diario', `${perfil}|${hoy}`) } };
  }

  /** Suma una partida terminada. `perfiles`: id de jugador -> id de perfil. Devuelve los logros nuevos de cada jugador. */
  registrar(r: Resultado, perfiles: Map<string, string | null>): Map<string, string[]> {
    const nuevos = new Map<string, string[]>();
    if (!r.desafios.some((d) => d.rondas.length)) return nuevos;
    const cadena = r.mecanica === 'cadena';
    for (const j of r.jugadores) {
      const perfil = perfiles.get(j.id);
      if (!perfil) continue;
      const s = this.stats(perfil);
      const mios = r.desafios.filter((d) => d.jugadores.includes(j.id));
      const antes = new Set(s.logros);
      const fila = r.ranking.find((f) => f.jugadores.includes(j.id));
      const logro = (id: string, si: boolean) => { if (si && !s.logros.includes(id)) s.logros.push(id); };
      let hechas = 0, primeras = 0, mayor = 0, unidades = 0;
      for (const d of mios) {
        for (const x of d.rondas) {
          const resp = x.respuestas.find((y) => y.jugador === j.id);
          if (resp) { s.respuestas++; s.msRespuestas += resp.ms; sumar(s.palabras, resp.texto.toLocaleUpperCase('es')); }
          const g = grupoDe(x, j.id);
          if (g.length > 1 && !x.aceptada) mayor = Math.max(mayor, g.length);
        }
        if (!d.rondas.length) continue;
        unidades++;
        // Una coincidencia es un desafío resuelto (cadena) o una ronda en la que alguien escribió lo mismo (puntos).
        const acierto = cadena ? d.logrado : grupoDe(d.rondas[0], j.id).length > 1;
        if (acierto) {
          hechas++; s.coincidencias++; s.rachaActual++; sumar(s.categorias, d.inicio.categoria);
          if (d.intentos === 1) { primeras++; s.primerIntento++; }
          if (cadena) { s.desafios++; s.intentos += d.intentos; }
        } else s.rachaActual = 0;
        s.mejorRacha = Math.max(s.mejorRacha, s.rachaActual);
      }
      s.partidas++;
      const gano = !r.parcial && (r.coop ? (r.modo === 'pareja' ? r.sync >= 50 : r.logrados > 0) : fila?.puesto === 1 && fila.puntos > 0);
      if (gano) s.ganadas++;
      s.puntajeMax = Math.max(s.puntajeMax, fila?.puntos ?? 0);
      if (r.modo === 'supervivencia') s.mejorSupervivencia = Math.max(s.mejorSupervivencia, r.logrados);
      if (s.ultimoDia !== r.fecha) { s.dias = s.ultimoDia === ayerDe(r.fecha) ? s.dias + 1 : 1; s.ultimoDia = r.fecha; s.mejorDias = Math.max(s.mejorDias, s.dias); }
      s.xp += XP.partida + hechas * XP.coincidencia + primeras * XP.primerIntento + (gano ? XP.victoria : 0);
      logro('primera', s.coincidencias > 0);
      logro('primer-intento', s.primerIntento > 0);
      logro('racha-5', s.mejorRacha >= 5);
      logro('racha-10', s.mejorRacha >= 10);
      logro('partida-perfecta', !r.parcial && unidades >= 5 && hechas === unidades);
      logro('una-neurona', cadena && primeras >= 5);
      logro('sin-perder-vidas', (r.modo === 'presion' || r.modo === 'supervivencia') && this.antesDeCaer(r, j.id) >= 5);
      logro('seis-juntos', mayor >= 6);
      logro('doce-juntos', mayor >= 12);
      logro('siete-dias', s.dias >= 7);
      logro('cien-partidas', s.partidas >= 100);
      logro('futbol', (s.categorias.futbol ?? 0) >= 20);
      logro('comidas', (s.categorias.comidas ?? 0) >= 20);
      s.palabras = podar(s.palabras); s.categorias = podar(s.categorias, 60);
      this.a.guardar('perfiles', perfil, s);
      nuevos.set(j.id, s.logros.filter((l) => !antes.has(l)));
      for (const o of r.jugadores) if (o.id !== j.id) this.compartir(r, j.id, perfil, o, perfiles.get(o.id));
      if (r.modo === 'diario' && !r.parcial && !this.a.leer('diario', `${perfil}|${r.fecha}`)) {
        const reg: DiarioRegistro = { fecha: r.fecha, ms: mios.reduce((t, d) => t + d.ms, 0), con: r.jugadores.filter((o) => o.id !== j.id).map((o) => o.nombre), desafios: mios.map((d) => ({ logrado: d.logrado, intentos: d.intentos, ms: d.ms })) };
        this.a.guardar('diario', `${perfil}|${r.fecha}`, reg);
      }
    }
    return nuevos;
  }
  /** Coincidencias conseguidas antes de perder la primera vida. */
  private antesDeCaer(r: Resultado, id: string) {
    let n = 0;
    for (const d of r.desafios) {
      if (d.rondas.some((x) => x.vidaPerdida.includes('') || x.vidaPerdida.includes(id)) || (r.modo === 'supervivencia' && !d.logrado)) break;
      if (r.mecanica === 'cadena' ? d.logrado : d.rondas.some((x) => grupoDe(x, id).length > 1)) n++;
    }
    return n;
  }
  private compartir(r: Resultado, id: string, perfil: string, otro: { id: string; nombre: string; avatar: Avatar }, perfilOtro?: string | null) {
    if (!perfilOtro || perfilOtro === perfil) return;
    const k = `${perfil}|${perfilOtro}`;
    const c: Compartida = this.a.leer<Compartida>('compartidas', k) ?? { con: perfilOtro.slice(-6), nombre: '', avatar: null, partidas: 0, iguales: 0, rondas: 0, desafios: 0, primer: 0, intentos: 0, mejorRacha: 0, categorias: {}, palabras: {}, semanas: {}, ultimas: [] };
    c.nombre = otro.nombre; c.avatar = otro.avatar; c.partidas++;
    let iguales = 0, rondas = 0, racha = 0;
    for (const d of r.desafios.filter((x) => x.jugadores.includes(id) && x.jugadores.includes(otro.id))) {
      let junta = false;
      for (const x of d.rondas) {
        const g = grupoDe(x, id);
        if (!g.length || !x.respuestas.some((y) => y.jugador === otro.id)) continue;
        rondas++;
        if (g.includes(otro.id)) { junta = true; iguales++; sumar(c.palabras, textoDe(x, id)!); if (x.intento === 1) c.primer++; }
      }
      if (!d.rondas.length) continue;
      c.desafios++; c.intentos += d.intentos;
      if (junta) { sumar(c.categorias, d.inicio.categoria); racha++; c.mejorRacha = Math.max(c.mejorRacha, racha); } else racha = 0;
    }
    c.iguales += iguales; c.rondas += rondas;
    const sem = semanaDe(r.fecha);
    const v = (c.semanas[sem] ??= { iguales: 0, rondas: 0 }); v.iguales += iguales; v.rondas += rondas;
    c.semanas = Object.fromEntries(Object.entries(c.semanas).sort().slice(-12));
    c.ultimas = [{ fecha: r.fecha, modo: r.modo, iguales, rondas }, ...c.ultimas].slice(0, 10);
    c.palabras = podar(c.palabras, 100);
    this.a.guardar('compartidas', k, c);
  }
}

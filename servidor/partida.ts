import { motor } from './tiempo.ts';
import { ILUSTRACIONES } from '../compartido/ilustraciones.ts';
import { validar } from '../compartido/texto.ts';
import type { Afinidad, Config, ConjuntoPropio, DesafioVista, EstadoJugador, Estimulo, Fase, FilaRanking, JuegoVista, Mecanica, Resultado, RondaVista } from '../compartido/tipos.ts';
import type { Avatar } from '../compartido/avatares.ts';
import type { Azar } from './azar.ts';
import { crearSelector, plurales, type Selector } from './banco.ts';
import { REGLAS } from './modos/indice.ts';
import type { Contexto, Reglas } from './modos/reglas.ts';
import { agrupar, puestos, puntosGrupo, requeridos, siguientePar, sincronizacion, vistaGrupos, type Respuesta } from './puntaje.ts';
import { Relojes, type Reloj } from './relojes.ts';
import { comentar } from './comentarios.ts';

export interface Tiempos { cuenta: number; presentar: number; revelar: number; grupos: number; sigue: number; logro: number; parejas: number; equivalencia: number; reserva: number; reservaSala: number }
export const NORMAL: Tiempos = { cuenta: 3800, presentar: 1600, revelar: 2700, grupos: 7000, sigue: 3200, logro: 7000, parejas: 10000, equivalencia: 20000, reserva: 60000, reservaSala: 900000 };
const RAPIDO: Partial<Tiempos> = { presentar: 500, revelar: 900, grupos: 1800, sigue: 1300, logro: 1500 };

export interface JugadorPartida { id: string; nombre: string; avatar: Avatar; marca: number }

/** Un grupo que juega junto. Hay una sola pista, salvo en Parejas, donde cada pareja tiene la suya. */
interface Pista {
  jugadores: string[]; fase: Fase; faseReloj: Reloj | null; limite: Reloj | null; limiteDura: number | null;
  estimulo: Estimulo; intento: number; ronda: string; desde: number; ms: number;
  respuestas: Map<string, Respuesta>; rondas: RondaVista[]; usadas: string[];
  inicio: Estimulo; logrado: boolean; terminada: boolean; puntos: number;
  siguen: Set<string>; saltar: Set<string>; votos: Map<string, boolean>; equivalencia: boolean; resultado: RondaVista | null;
}
export interface OpcionesPartida {
  cfg: Config; jugadores: JugadorPartida[]; orden: string[]; azar?: Azar; fecha: string; conjunto?: ConjuntoPropio | null;
  tiempos?: Tiempos; cambio: () => void; fin: (r: Resultado) => void; practica?: boolean;
}
type R = { ok: true } | { ok: false; error: string };
const no = (error: string): R => ({ ok: false, error });
const SI: R = { ok: true };

export class Partida {
  readonly id = motor.id();
  readonly mecanica: Mecanica;
  readonly coop: boolean;
  readonly cfg: Config;
  private reglas: Reglas;
  private selector: Selector;
  private azar: Azar;
  private t: Tiempos;
  private relojes = new Relojes();
  private total: Reloj | null = null;
  private pistas: Pista[] = [];
  private desafios: DesafioVista[] = [];
  private numero = 0;
  private logrados = 0;
  private racha = 0;
  private mejorRacha = 0;
  private rondasConCoincidencia = 0;
  private tiempoAgotado = false;
  private cierreParejas = false;
  private terminada = false;
  private vidas: number | null = null;
  private vidasDe: Map<string, number> | null = null;
  private vidasPerdidas = 0;
  private puntos = new Map<string, number>();
  private retirados = new Set<string>();
  private escribiendo = new Set<string>();
  private ausentes = new Set<string>();
  private inicio = motor.ahora();
  private secuencia = 0;

  constructor(private op: OpcionesPartida) {
    this.cfg = op.cfg;
    this.azar = op.azar ?? (() => motor.azar());
    this.reglas = REGLAS[op.cfg.modo];
    const n = op.jugadores.length;
    this.mecanica = this.reglas.mecanica(op.cfg, n);
    this.coop = this.reglas.coop(op.cfg, n);
    this.t = { ...(op.tiempos ?? NORMAL), ...(this.reglas.rapido && !op.tiempos ? RAPIDO : {}) };
    this.selector = crearSelector(op.cfg, { azar: this.azar, fuente: this.reglas.fuente(op.cfg), fecha: op.fecha, conjunto: op.conjunto });
    for (const j of op.jugadores) this.puntos.set(j.id, 0);
    const v = this.reglas.vidas?.(op.cfg);
    if (v === 'compartidas') this.vidas = op.cfg.vidas;
    if (v === 'propias') this.vidasDe = new Map(op.jugadores.map((j) => [j.id, op.cfg.vidas]));
  }

  // ───────── Flujo ─────────
  empezar() {
    this.inicio = motor.ahora();
    if (this.reglas.relojTotal === 'partida') this.total = this.relojTotal(this.cfg.segundosTotal * 1000);
    this.nuevoDesafio();
  }
  /** El reloj total nace detenido: sólo corre mientras se escribe. */
  private relojTotal(ms: number): Reloj {
    const r = this.relojes.programar(ms, () => this.agotarTotal());
    if (this.reglas.relojTotal === 'partida') r.pausar();
    return r;
  }
  private get activos() {
    return this.op.jugadores.map((j) => j.id).filter((id) => !this.retirados.has(id) && (!this.vidasDe || this.vidasDe.get(id)! > 0));
  }
  private get contexto(): Contexto {
    return { cfg: this.cfg, numero: this.numero, logrados: this.logrados, rondasConCoincidencia: this.rondasConCoincidencia, vidas: this.vidas, vidasDe: this.vidasDe, activos: this.activos, tiempoAgotado: this.tiempoAgotado };
  }
  private nuevoDesafio() {
    this.numero++;
    this.cierreParejas = false;
    const estimulo = this.selector.siguiente(this.numero, this.cfg.desafios);
    const activos = this.activos;
    const equipos = this.reglas.porParejas ? this.equipos().filter((e) => e.every((id) => activos.includes(id))) : [activos];
    this.pistas = equipos.map((jugadores) => ({
      jugadores, fase: 'PRESENTING', faseReloj: null, limite: null, limiteDura: null, estimulo, inicio: estimulo, intento: 0, ronda: '', desde: 0, ms: 0,
      respuestas: new Map(), rondas: [], usadas: [], logrado: false, terminada: false, puntos: 0, siguen: new Set(), saltar: new Set(), votos: new Map(), equivalencia: false, resultado: null,
    }));
    if (this.reglas.relojTotal === 'desafio') { this.total?.cancelar(); this.total = this.relojTotal(this.cfg.segundosTotal * 1000 + this.t.presentar); }
    this.pistas.forEach((p) => this.presentar(p, estimulo));
    this.op.cambio();
  }
  private equipos(): string[][] {
    const r: string[][] = [];
    for (let i = 0; i + 1 < this.op.orden.length; i += 2) r.push([this.op.orden[i], this.op.orden[i + 1]]);
    return r;
  }
  private enFase(p: Pista, fase: Fase, ms: number, fn: () => void) {
    p.faseReloj?.cancelar();
    p.fase = fase;
    p.faseReloj = this.relojes.programar(ms, () => { p.faseReloj = null; fn(); this.op.cambio(); });
  }
  private presentar(p: Pista, e: Estimulo) {
    p.estimulo = e; p.intento++; p.ronda = `${this.id}.${++this.secuencia}`;
    p.respuestas = new Map(); p.siguen.clear(); p.saltar.clear(); p.votos.clear(); p.equivalencia = false; p.resultado = null;
    p.jugadores.forEach((id) => this.escribiendo.delete(id));
    this.enFase(p, 'PRESENTING', this.t.presentar, () => this.escribir(p));
  }
  private escribir(p: Pista) {
    p.fase = 'ANSWERING'; p.desde = motor.ahora();
    const s = this.reglas.segundos?.(this.contexto) ?? this.cfg.segundos;
    p.limiteDura = s ? s * 1000 : null;
    p.limite = s ? this.relojes.programar(s * 1000, () => { p.limite = null; this.cerrar(p); this.op.cambio(); }) : null;
    if (this.reglas.relojTotal === 'partida' && !this.relojes.pausado) this.total?.arrancar();
  }
  private deben(p: Pista) { const a = this.activos; return p.jugadores.filter((id) => a.includes(id)); }
  private pararEscritura(p: Pista) {
    p.limite?.cancelar(); p.limite = null;
    if (this.reglas.relojTotal === 'partida') this.total?.pausar();
    p.ms += motor.ahora() - p.desde;
  }

  /** Fin oficial de la escritura: desde acá las respuestas pueden viajar a los clientes. */
  private cerrar(p: Pista) {
    if (p.fase !== 'ANSWERING') return;
    this.pararEscritura(p);
    const deben = this.deben(p);
    const respuestas = [...p.respuestas.values()].filter((r) => deben.includes(r.jugador));
    const grupos = agrupar(respuestas);
    const mayor = grupos[0]?.jugadores.length ?? 0;
    const completo = respuestas.length === deben.length;
    const cadena = this.mecanica === 'cadena';
    const logrado = cadena ? mayor >= requeridos(deben.length, this.cfg.umbral) && (this.cfg.umbral < 100 || completo) : mayor >= 2;
    const pts = cadena ? () => 0 : puntosGrupo;
    p.resultado = {
      numero: this.numero, intento: p.intento, estimulo: p.estimulo, grupos: vistaGrupos(grupos, pts),
      respuestas: grupos.flatMap((g, i) => g.jugadores.map((id) => { const r = p.respuestas.get(id)!; return { jugador: id, texto: r.texto, grupo: i, puntos: pts(g.jugadores.length), ms: r.ms }; })),
      sinResponder: deben.filter((id) => !p.respuestas.has(id)), logrado, perfecto: completo && deben.length >= 2 && mayor === deben.length,
      sync: sincronizacion(grupos, deben.length), vidaPerdida: [],
    };
    this.enFase(p, 'REVEALING', this.t.revelar, () => this.mostrar(p));
  }
  private castigar(ids: string[]) {
    for (const id of ids) {
      if (id === '' && this.vidas) { this.vidas--; this.vidasPerdidas++; }
      else if (this.vidasDe?.get(id)) this.vidasDe.set(id, this.vidasDe.get(id)! - 1);
    }
  }
  private mostrar(p: Pista) {
    const r = p.resultado!;
    p.rondas.push(r);
    p.usadas.push(...r.grupos.map((g) => g.texto));
    p.logrado = r.logrado;
    for (const x of r.respuestas) this.sumar(x.jugador, x.puntos);
    if (this.mecanica === 'cadena' && r.logrado) {
      p.puntos = this.reglas.puntosCadena?.(p.intento) ?? 0;
      p.jugadores.forEach((id) => this.sumar(id, p.puntos));
    }
    // Quien está desconectado y con el lugar reservado no pierde vidas.
    const c = this.reglas.castigoRonda?.(this.contexto, { ...r, sinResponder: r.sinResponder.filter((id) => !this.ausentes.has(id)) }) ?? [];
    r.vidaPerdida = c;
    this.castigar(c);
    if (r.grupos.some((g) => g.jugadores.length > 1)) this.rondasConCoincidencia++;
    p.equivalencia = !r.logrado && r.respuestas.length === 2 && !!this.reglas.equivalencia?.(this.cfg, this.op.jugadores.length);
    const ms = p.equivalencia ? this.t.equivalencia : this.mecanica === 'grupos' ? this.t.grupos : r.logrado ? this.t.logro : this.t.sigue;
    this.enFase(p, 'ROUND_RESULTS', ms, () => this.seguir(p));
  }
  private sumar(id: string, n: number) { this.puntos.set(id, (this.puntos.get(id) ?? 0) + n); }

  private seguir(p: Pista) {
    if (p.terminada || this.terminada) return;
    p.faseReloj?.cancelar(); p.faseReloj = null;
    const agotado = this.cfg.maxIntentos > 0 && p.intento >= this.cfg.maxIntentos;
    if (this.mecanica === 'grupos' || p.logrado || agotado || this.tiempoAgotado || this.vidas === 0) return this.terminarPista(p);
    const r = p.resultado!;
    const par = siguientePar(r.grupos.map((g) => ({ clave: g.texto, texto: g.texto, jugadores: g.jugadores })), this.azar, (x) => this.selector.nueva([...x, ...p.usadas]), p.jugadores);
    p.fase = 'NEXT_ROUND';
    this.presentar(p, par ? { tipo: 'palabras', a: par[0], b: par[1], categoria: p.inicio.categoria } : p.estimulo);
  }
  private terminarPista(p: Pista) {
    p.terminada = true; p.fase = 'WAITING';
    if (this.pistas.every((x) => x.terminada)) this.cerrarDesafio();
  }
  private vista(p: Pista): DesafioVista {
    return { numero: this.numero, jugadores: p.jugadores, inicio: p.inicio, rondas: p.rondas, logrado: p.logrado, intentos: p.rondas.length, ms: p.ms, puntos: p.puntos };
  }
  private cerrarDesafio() {
    if (this.reglas.relojTotal === 'desafio') { this.total?.cancelar(); this.total = null; }
    this.desafios.push(...this.pistas.map((p) => this.vista(p)));
    const logrado = this.pistas.some((p) => p.logrado);
    if (logrado) { this.logrados++; this.racha++; this.mejorRacha = Math.max(this.mejorRacha, this.racha); } else this.racha = 0;
    this.castigar(this.reglas.castigoDesafio?.(this.contexto, logrado) ?? []);
    if (this.reglas.porParejas) {
      this.cierreParejas = true;
      this.pistas.forEach((p) => p.siguen.clear());
      const p0 = this.pistas[0];
      if (p0) return this.enFase(p0, 'WAITING', this.t.parejas, () => this.avanzar());
    }
    this.avanzar();
  }
  private avanzar() {
    if (this.terminada) return;
    if (this.reglas.termina(this.contexto)) this.terminar(false); else this.nuevoDesafio();
  }
  private agotarTotal() {
    if (this.reglas.relojTotal === 'partida') {
      this.tiempoAgotado = true;
      this.pistas.filter((p) => p.fase === 'ANSWERING').forEach((p) => this.cerrar(p));
    } else {
      for (const p of this.pistas) {
        if (p.terminada) continue;
        if (p.fase === 'ANSWERING') this.pararEscritura(p);
        // Una coincidencia ya cerrada a tiempo cuenta aunque su animación no haya terminado.
        if (p.fase === 'REVEALING' && p.resultado) this.mostrar(p);
        p.faseReloj?.cancelar(); p.faseReloj = null;
        this.terminarPista(p);
      }
    }
    this.op.cambio();
  }

  // ───────── Acciones de jugadores ─────────
  private pistaDe(id: string) { return this.pistas.find((p) => p.jugadores.includes(id)); }
  responder(id: string, ronda: unknown, texto: unknown): R {
    const p = this.pistaDe(id);
    if (!p || !this.activos.includes(id)) return no('Estás mirando esta ronda.');
    if (this.relojes.pausado) return no('La partida está en pausa.');
    if (ronda !== p.ronda || p.fase !== 'ANSWERING') return no('Esa ronda ya cerró.');
    if (p.respuestas.has(id)) return no('Ya confirmaste tu respuesta.');
    const e = p.estimulo;
    const actuales = e.tipo === 'palabras' ? [e.a, e.b] : e.tipo === 'ilustraciones' ? nombresIlustracion(e) : [];
    const v = validar(texto, { frases: this.frases, plurales: this.cfg.validacion === 'flexible' ? plurales : null, actuales, usadas: this.cfg.repetir ? [] : p.usadas, prohibidas: this.selector.prohibidas });
    if (!v.ok) return no(v.error);
    p.respuestas.set(id, { jugador: id, texto: v.texto, clave: v.clave, ms: motor.ahora() - p.desde });
    this.escribiendo.delete(id);
    this.revisar(p);
    this.op.cambio();
    return SI;
  }
  get frases() { return this.cfg.frases || this.cfg.contenido === 'preguntas'; }
  private revisar(p: Pista) {
    if (p.fase === 'ANSWERING' && this.deben(p).every((id) => p.respuestas.has(id))) this.cerrar(p);
  }
  escribe(id: string, si: boolean) {
    const p = this.pistaDe(id);
    if (!p || p.fase !== 'ANSWERING' || p.respuestas.has(id) || this.escribiendo.has(id) === si) return;
    if (si) this.escribiendo.add(id); else this.escribiendo.delete(id);
    this.op.cambio();
  }
  private presentes(l: string[]) { const a = this.activos; return l.filter((id) => a.includes(id) && !this.ausentes.has(id)); }
  continuar(id: string): R {
    if (this.relojes.pausado) return no('La partida está en pausa.');
    if (this.cierreParejas) {
      const p0 = this.pistas[0];
      p0.siguen.add(id);
      if (this.presentes(this.pistas.flatMap((p) => p.jugadores)).every((x) => p0.siguen.has(x))) { p0.faseReloj?.cancelar(); this.avanzar(); }
    } else {
      const p = this.pistaDe(id);
      if (!p || p.fase !== 'ROUND_RESULTS') return no('Todavía no.');
      p.siguen.add(id);
      if (this.presentes(p.jugadores).every((x) => p.siguen.has(x))) this.seguir(p);
    }
    this.op.cambio();
    return SI;
  }
  equivaler(id: string, acepta: boolean): R {
    const p = this.pistaDe(id);
    if (!p || p.fase !== 'ROUND_RESULTS' || !p.equivalencia) return no('Ya no se puede cambiar.');
    p.votos.set(id, acepta);
    if (!acepta) p.equivalencia = false;
    else if (p.jugadores.every((x) => p.votos.get(x))) {
      const r = p.resultado!;
      p.equivalencia = false; p.logrado = true;
      r.logrado = r.perfecto = r.aceptada = true; r.sync = 100;
      r.respuestas.forEach((x) => { x.grupo = 0; x.puntos = puntosGrupo(2); this.sumar(x.jugador, x.puntos); });
      r.grupos = [{ texto: r.grupos.map((g) => g.texto).join(' = '), jugadores: [...p.jugadores], puntos: puntosGrupo(2) }];
      this.rondasConCoincidencia++;
    } else { this.op.cambio(); return SI; }
    this.enFase(p, 'ROUND_RESULTS', this.t.sigue, () => this.seguir(p));
    this.op.cambio();
    return SI;
  }
  saltar(id: string): R {
    const p = this.pistaDe(id);
    if (!p || !this.puedeSaltar || p.fase !== 'ANSWERING') return no('Ahora no se puede pasar.');
    if (p.saltar.has(id)) p.saltar.delete(id); else p.saltar.add(id);
    if (this.presentes(p.jugadores).every((x) => p.saltar.has(x))) { this.pararEscritura(p); p.logrado = false; this.terminarPista(p); }
    this.op.cambio();
    return SI;
  }
  private get puedeSaltar() { return !!this.reglas.saltable && this.mecanica === 'cadena'; }

  // ───────── Conexiones ─────────
  ausente(id: string, si: boolean) { if (si) this.ausentes.add(id); else this.ausentes.delete(id); }
  /** Saca a un jugador para siempre. Conserva sus puntos. */
  retirar(id: string) {
    if (this.terminada || this.retirados.has(id)) return;
    this.retirados.add(id);
    if (this.reglas.porParejas) {
      const socio = this.equipos().find((e) => e.includes(id))?.find((x) => x !== id);
      if (socio) this.retirados.add(socio);
      const p = this.pistaDe(id);
      if (p && !p.terminada) { if (p.fase === 'ANSWERING') this.pararEscritura(p); p.faseReloj?.cancelar(); p.faseReloj = null; this.terminarPista(p); }
      return;
    }
    if (this.vidasDe && this.activos.length <= 1) return this.terminar(false);
    this.pistas.forEach((p) => this.revisar(p));
  }
  get enJuego() { return this.op.jugadores.filter((j) => !this.retirados.has(j.id)).length; }
  /** Sin reloj que cierre la ronda, un ausente puede trabar la ronda. */
  get sinTiempo() { return !this.cfg.segundos && !this.reglas.segundos && !this.reglas.relojTotal; }
  pausar() { this.relojes.pausar(); }
  reanudar() {
    if (!this.relojes.pausado) return;
    this.relojes.reanudar();
    if (this.reglas.relojTotal === 'partida' && this.pistas[0]?.fase !== 'ANSWERING') this.total?.pausar();
  }
  cancelar() { this.terminada = true; this.relojes.limpiar(); }

  // ───────── Cierre ─────────
  terminar(parcial: boolean) {
    if (this.terminada) return;
    this.terminada = true;
    if (parcial) for (const p of this.pistas) if (!p.terminada && p.rondas.length) this.desafios.push(this.vista(p));
    this.relojes.limpiar();
    this.op.fin(this.armarResultado(parcial));
  }
  private armarResultado(parcial: boolean): Resultado {
    const rondas = this.desafios.flatMap((d) => d.rondas);
    const cadena = this.mecanica === 'cadena';
    const afin = new Map<string, Afinidad>();
    for (const r of rondas) for (const x of r.respuestas) for (const y of r.respuestas) {
      if (x.jugador >= y.jugador) continue;
      const k = `${x.jugador}|${y.jugador}`;
      const a = afin.get(k) ?? { a: x.jugador, b: y.jugador, iguales: 0, rondas: 0 };
      a.rondas++; if (x.grupo === y.grupo) a.iguales++;
      afin.set(k, a);
    }
    const afinidad = [...afin.values()];
    const filas = (this.reglas.porParejas ? this.equipos() : this.op.jugadores.map((j) => [j.id])).map((jugadores) => {
      const id = jugadores[0];
      const mias = this.desafios.filter((d) => d.jugadores.includes(id));
      const resp = mias.flatMap((d) => d.rondas).flatMap((r) => { const x = r.respuestas.find((y) => y.jugador === id); return x ? [{ x, n: r.respuestas.filter((y) => y.grupo === x.grupo).length }] : []; });
      const conMatch = resp.filter((r) => r.n > 1);
      const ms = cadena ? mias.reduce((s, d) => s + d.ms, 0) : resp.reduce((s, r) => s + r.x.ms, 0);
      const mejor = afinidad.filter((a) => (a.a === id || a.b === id) && a.iguales).sort((a, b) => b.iguales / b.rondas - a.iguales / a.rondas || b.iguales - a.iguales)[0];
      const mayorGrupo = Math.max(0, ...conMatch.map((r) => r.n));
      const vidas = this.vidasDe?.get(id) ?? 0;
      const coincidencias = cadena ? mias.filter((d) => d.logrado).length : conMatch.length;
      return {
        jugadores, puntos: this.puntos.get(id) ?? 0, coincidencias, unicas: resp.length - conMatch.length, mejorRonda: Math.max(0, ...(cadena ? mias.map((d) => d.puntos) : resp.map((r) => r.x.puntos))),
        mayorGrupo, ms, afin: mejor ? (mejor.a === id ? mejor.b : mejor.a) : null,
        desempate: this.reglas.porParejas ? [-ms] : [coincidencias, mayorGrupo], vidas,
      };
    });
    // En Presión competitiva gana quien queda en pie; los puntos ordenan al resto.
    const ordenadas = puestos(this.vidasDe ? filas.map((f) => ({ ...f, desempate: [f.puntos, ...f.desempate], puntos: this.retirados.has(f.jugadores[0]) ? -1 : f.vidas, reales: f.puntos })) : filas.map((f) => ({ ...f, reales: f.puntos })));
    const ranking: FilaRanking[] = ordenadas.map((f) => ({ jugadores: f.jugadores, puesto: f.puesto, puntos: f.reales, coincidencias: f.coincidencias, unicas: f.unicas, mejorRonda: f.mejorRonda, mayorGrupo: f.mayorGrupo, ms: f.ms, afin: f.afin }));
    const cuenta = new Map<string, { t: string; n: number }>();
    rondas.forEach((r) => r.grupos.forEach((g) => { const k = g.texto.toLowerCase(); const c = cuenta.get(k) ?? { t: g.texto, n: 0 }; c.n += g.jugadores.length; cuenta.set(k, c); }));
    const popular = [...cuenta.values()].sort((a, b) => b.n - a.n)[0];
    const mejores = rondas.flatMap((r) => r.grupos.filter((g) => g.jugadores.length > 1 && !r.aceptada).map((g) => ({ texto: g.texto, intento: r.intento, cuantos: g.jugadores.length }))).sort((a, b) => b.cuantos - a.cuantos || a.intento - b.intento);
    const intentos = rondas.length;
    const sync = !intentos ? 0 : this.op.jugadores.length === 2 || this.reglas.porParejas ? Math.round((rondas.filter((r) => r.logrado).length / intentos) * 100) : Math.round(rondas.reduce((s, r) => s + r.sync, 0) / intentos);
    const lento = (r: RondaVista) => r.respuestas.reduce((s, x) => s + x.ms, 0);
    const rara = rondas.filter((r) => r.estimulo.tipo === 'pregunta' && !r.logrado && r.respuestas.length > 1).sort((a, b) => lento(b) - lento(a))[0]?.estimulo;
    return {
      id: this.id, modo: this.cfg.modo, mecanica: this.mecanica, coop: this.coop, parcial, practica: !!this.op.practica, fin: motor.ahora(), ms: motor.ahora() - this.inicio, fecha: this.op.fecha,
      jugadores: this.op.jugadores.map(({ id, nombre, avatar, marca }) => ({ id, nombre, avatar, marca })), ranking, desafios: this.desafios, afinidad, sync,
      logrados: this.reglas.porParejas ? this.desafios.filter((d) => d.logrado).length : this.logrados, total: this.desafios.length, intentos, mejorRacha: this.mejorRacha, mejor: mejores[0] ?? null,
      popular: popular && popular.n > 1 ? popular.t : null, inesperada: rara?.tipo === 'pregunta' ? rara.texto : null, vidasPerdidas: this.vidasPerdidas,
      comentario: comentar(sync, this.op.jugadores.length, rondas, this.azar),
    };
  }

  // ───────── Vista personal ─────────
  /** Estado visible para un jugador. Nunca incluye respuestas ajenas antes de la revelación. */
  verComo(id: string): JuegoVista {
    const propia = this.pistaDe(id);
    const p = propia ?? this.pistas[0];
    const activos = this.activos;
    const estados: Record<string, EstadoJugador> = {};
    for (const j of this.op.jugadores) {
      const q = this.pistaDe(j.id);
      estados[j.id] = this.retirados.has(j.id) || this.ausentes.has(j.id) ? 'ausente' : !activos.includes(j.id) || !q ? 'espectador'
        : q.fase === 'WAITING' ? 'esperando' : q.respuestas.has(j.id) ? 'confirmado' : this.escribiendo.has(j.id) ? 'escribiendo' : 'pensando';
    }
    const cerrado = this.cierreParejas;
    const mia = propia?.respuestas.get(id)?.texto ?? null;
    // Quien no juega en Parejas no ve palabras de otras parejas hasta el cierre.
    const verRondas = !this.reglas.porParejas || propia || cerrado;
    const fase: Fase = cerrado ? 'ROUND_RESULTS' : p.fase === 'ANSWERING' && mia !== null ? 'WAITING' : p.fase;
    const pausado = this.relojes.pausado;
    const corre = this.total && !pausado && (this.reglas.relojTotal === 'desafio' || p.fase === 'ANSWERING');
    return {
      id: this.id, ronda: p.ronda, modo: this.cfg.modo, mecanica: this.mecanica, coop: this.coop, rapido: !!this.reglas.rapido, fase, pausado,
      faseHasta: pausado ? null : (cerrado ? this.pistas[0] : p).faseReloj?.fin ?? null, numero: this.numero, total: this.reglas.relojTotal === 'partida' || this.vidas !== null || this.vidasDe ? 0 : this.cfg.desafios, intento: p.intento, maxIntentos: this.cfg.maxIntentos,
      estimulo: verRondas ? p.estimulo : p.inicio, limite: p.limite && !pausado ? p.limite.fin : null, limiteDura: p.limiteDura,
      totalLimite: corre ? this.total!.fin : null, totalResta: this.total ? this.total.queda : null, totalDura: this.reglas.relojTotal ? this.cfg.segundosTotal * 1000 : null,
      tuRespuesta: mia, juegas: !!propia && activos.includes(id), estados, puntos: Object.fromEntries(this.puntos), vidas: this.vidas, vidasDe: this.vidasDe ? Object.fromEntries(this.vidasDe) : null,
      logrados: this.logrados, racha: this.racha, requeridos: requeridos(this.deben(p).length, this.cfg.umbral),
      resultado: verRondas && (p.fase === 'REVEALING' || p.fase === 'ROUND_RESULTS' || p.fase === 'WAITING') ? p.resultado : null,
      recorrido: verRondas ? p.rondas : [],
      desafioParejas: cerrado ? this.pistas.map((x) => this.vista(x)) : null,
      parejas: this.reglas.porParejas ? this.equipos().map((e) => { const q = this.pistaDe(e[0]); return { jugadores: e, puntos: this.puntos.get(e[0]) ?? 0, listo: !!q?.terminada, intento: q?.intento ?? 0 }; }) : null,
      equivalencia: p.resultado && this.reglas.equivalencia?.(this.cfg, this.op.jugadores.length) ? { votos: [...p.votos].filter(([, v]) => v).map(([k]) => k), abierta: p.equivalencia && p.fase === 'ROUND_RESULTS' } : null,
      votosSaltar: [...p.saltar], puedeSaltar: this.puedeSaltar, siguen: [...(cerrado ? this.pistas[0].siguen : p.siguen)], frases: this.frases,
    };
  }
}
const nombresIlustracion = (e: { a: string; b: string }) => [ILUSTRACIONES[e.a], ILUSTRACIONES[e.b]];

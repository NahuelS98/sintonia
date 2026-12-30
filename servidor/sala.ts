import { motor, type Espera } from './tiempo.ts';
import { colorDistinto, sanearAvatar, type Avatar } from '../compartido/avatares.ts';
import { CATEGORIAS, FICHAS, sanearConfig } from '../compartido/modos.ts';
import { limpiar, limpiarNombre, normalizar } from '../compartido/texto.ts';
import type { Config, ConjuntoPropio, Fase, Resultado, SalaVista } from '../compartido/tipos.ts';
import { mezclar } from './azar.ts';
import type { Registro } from './estadisticas.ts';
import { fechaDe } from './estadisticas.ts';
import { NORMAL, Partida, type Tiempos } from './partida.ts';

export interface Miembro {
  id: string; llave: string; perfil: string | null; nombre: string; avatar: Avatar; nivel: number;
  conectado: boolean; listo: boolean; vence: number | null; vencido: boolean; reserva: Espera | null;
}
export type R<T = object> = ({ ok: true } & T) | { ok: false; error: string; motivo?: string };
const no = (error: string, motivo?: string) => ({ ok: false as const, error, motivo });
const SI = { ok: true as const };
export interface Perfil { id?: unknown; nombre?: unknown; avatar?: unknown }

/** Acepta sólo texto razonable en un conjunto creado por el anfitrión. */
export function sanearConjunto(x: unknown): ConjuntoPropio | null {
  if (!x || typeof x !== 'object') return null;
  const e = x as Record<string, unknown>;
  const txt = (v: unknown, m: number) => (typeof v === 'string' ? [...limpiar(v.replace(/\p{Cc}/gu, ' '))].slice(0, m).join('') : '');
  const lista = (v: unknown) => (Array.isArray(v) ? v.slice(0, 1000) : []);
  const cat = (v: unknown) => txt(v, 24) || undefined;
  return {
    id: txt(e.id, 40), nombre: txt(e.nombre, 32) || 'Conjunto propio',
    palabras: [...new Map(lista(e.palabras).map((p) => txt(p, 24)).filter(Boolean).map((p) => [normalizar(p), p])).values()],
    pares: lista(e.pares).map((p) => ({ a: txt(p?.a, 24), b: txt(p?.b, 24), categoria: cat(p?.categoria) })).filter((p) => p.a && p.b && normalizar(p.a) !== normalizar(p.b)),
    preguntas: lista(e.preguntas).map((p) => ({ texto: txt(p?.texto, 120), categoria: cat(p?.categoria) })).filter((p) => p.texto),
    prohibidas: lista(e.prohibidas).map((p) => txt(p, 50)).filter(Boolean),
  };
}

export type RegistroSala = Pick<Registro, 'nivel' | 'vista' | 'registrar'>;
export interface Dependencias { registro: RegistroSala; tiempos?: Tiempos; emitir: (s: Sala) => void; logros?: (id: string, l: string[]) => void; vacia: (s: Sala) => void }
export interface SalaGuardada { codigo: string; nombre: string; config: Config; fase: Fase; anfitrion: string; orden: string[]; conjunto: ConjuntoPropio | null; resultado: Resultado | null; miembros: Omit<Miembro, 'reserva'>[] }

export class Sala {
  fase: Fase = 'LOBBY';
  miembros: Miembro[] = [];
  anfitrion = '';
  orden: string[] = [];
  conjunto: ConjuntoPropio | null = null;
  partida: Partida | null = null;
  resultado: Resultado | null = null;
  ultimoUso = motor.ahora();
  private cuenta: Espera | null = null;
  private cuentaHasta: number | null = null;
  private pendiente = false;

  constructor(readonly codigo: string, public nombre: string, public config: Config, private dep: Dependencias) {}

  private get t() { return this.dep.tiempos ?? NORMAL; }
  /** Varias mutaciones seguidas producen un solo envío. */
  cambio() {
    if (this.pendiente) return;
    this.pendiente = true;
    motor.pronto(() => { this.pendiente = false; this.dep.emitir(this); });
  }
  de(id: string) { return this.miembros.find((m) => m.id === id); }
  get enPartida() { return this.fase !== 'LOBBY' && this.fase !== 'GAME_FINISHED'; }
  get conectados() { return this.miembros.filter((m) => m.conectado); }

  entrar(p: Perfil, color?: unknown): R<{ id: string; llave: string }> {
    const perfil = typeof p.id === 'string' && /^[\w-]{16,64}$/.test(p.id) ? p.id : null;
    const previo = perfil ? this.miembros.find((m) => m.perfil === perfil) : undefined;
    if (previo && !previo.conectado) { this.volver(previo.id); return { ...SI, id: previo.id, llave: previo.llave }; }
    if (this.enPartida) return no('La partida ya comenzó. Esperá a que termine para entrar.', 'comenzada');
    if (this.miembros.length >= this.config.maxJugadores) return no('La sala está completa.', 'completa');
    const nombre = limpiarNombre(p.nombre);
    if (!nombre) return no('Elegí un nombre para entrar.', 'nombre');
    // El mismo perfil abierto dos veces juega como invitado, sin mezclar estadísticas.
    const mio = previo ? null : perfil;
    const { nivel, logros } = this.dep.registro.nivel(mio);
    const avatar = sanearAvatar(p.avatar, nivel, logros);
    if (color) avatar.color = sanearAvatar({ color }).color;
    avatar.color = this.colorLibre(avatar.color);
    const m: Miembro = { id: motor.id(), llave: motor.llave(), perfil: mio, nombre, avatar, nivel, conectado: true, listo: false, vence: null, vencido: false, reserva: null };
    this.miembros.push(m); this.orden.push(m.id);
    this.anfitrion ||= m.id;
    this.cambio();
    return { ...SI, id: m.id, llave: m.llave };
  }
  private colorLibre(c: Avatar['color'], excepto?: string): Avatar['color'] {
    const usados = this.miembros.filter((m) => m.id !== excepto).map((m) => m.avatar.color);
    return usados.includes(c) ? colorDistinto(usados) : c;
  }
  perfil(id: string, p: Perfil): R {
    const m = this.de(id)!;
    if (this.enPartida) return no('Podés cambiar tu avatar al terminar la partida.');
    const nombre = limpiarNombre(p.nombre);
    if (!nombre) return no('El nombre no puede quedar vacío.');
    const { nivel, logros } = this.dep.registro.nivel(m.perfil);
    const avatar = sanearAvatar(p.avatar, nivel, logros);
    const pedido = avatar.color;
    avatar.color = this.colorLibre(pedido, id);
    m.nombre = nombre; m.avatar = avatar; m.nivel = nivel;
    this.cambio();
    return avatar.color === pedido ? SI : no('Ese color ya está en uso; te dimos otro.', 'color');
  }
  desconectar(id: string) {
    const m = this.de(id);
    if (!m || !m.conectado) return;
    m.conectado = false; // En la sala se espera más: es común salir un rato a mandar la invitación.
    this.reservar(m, this.enPartida ? this.t.reserva : this.t.reservaSala);
    this.partida?.ausente(id, true);
    // De a dos la partida se detiene hasta que vuelva.
    if (this.partida && this.miembros.length === 2) this.partida.pausar();
    else if (this.partida && !this.conectados.length) this.partida.pausar();
    if (this.fase === 'COUNTDOWN') this.cancelarCuenta();
    this.cambio();
  }
  private reservar(m: Miembro, ms: number) { m.vence = motor.ahora() + ms; m.reserva = motor.esperar(() => this.vencer(m), ms); }
  volver(id: string) {
    const m = this.de(id);
    if (!m) return false;
    if (m.reserva) motor.cancelar(m.reserva);
    Object.assign(m, { conectado: true, vence: null, vencido: false, reserva: null });
    this.partida?.ausente(id, false);
    if (this.partida && (this.miembros.length > 2 || this.conectados.length === 2)) this.partida.reanudar();
    this.cambio();
    return true;
  }
  private vencer(m: Miembro) {
    m.reserva = null; m.vence = null;
    const otros = this.conectados.length;
    if (this.partida && otros && this.miembros.length > 2 && this.partida.sinTiempo) {
      m.vencido = true;
      if (this.anfitrion === m.id) this.pasarCorona();
      this.cambio();
    } else this.sacar(m.id);
  }
  continuarSin(id: string, quien: unknown): R {
    if (id !== this.anfitrion) return no('Sólo el anfitrión puede hacerlo.');
    const m = this.miembros.find((x) => x.id === quien && x.vencido);
    if (!m) return no('Esa persona ya volvió.');
    this.sacar(m.id);
    return SI;
  }
  private pasarCorona() { this.anfitrion = (this.miembros.find((m) => m.conectado && m.id !== this.anfitrion) ?? this.miembros.find((m) => m.id !== this.anfitrion))?.id ?? ''; }
  sacar(id: string) {
    const m = this.de(id);
    if (!m) return;
    if (m.reserva) motor.cancelar(m.reserva);
    if (this.anfitrion === id) this.pasarCorona();
    this.miembros = this.miembros.filter((x) => x.id !== id);
    this.orden = this.orden.filter((x) => x !== id);
    if (this.fase === 'COUNTDOWN') this.cancelarCuenta();
    if (this.partida) {
      this.perfilesIdos.set(id, m.perfil);
      this.partida.retirar(id);
      if (this.partida && this.partida.enJuego < FICHAS[this.config.modo].min) this.partida.terminar(true);
      else if (this.partida && this.miembros.length === 2 && this.conectados.length < 2) this.partida.pausar();
    }
    if (!this.miembros.length) return this.dep.vacia(this);
    this.cambio();
  }
  private perfilesIdos = new Map<string, string | null>();

  configurar(id: string, cfg: unknown, conjunto?: unknown, nombre?: unknown): R {
    if (id !== this.anfitrion) return no('Sólo el anfitrión cambia la configuración.');
    if (this.enPartida) return no('La partida ya está en curso.');
    if (conjunto !== undefined) this.conjunto = sanearConjunto(conjunto);
    if (typeof nombre === 'string' && nombre.trim()) this.nombre = [...limpiar(nombre)].slice(0, 24).join('');
    const nueva = sanearConfig(cfg, Object.keys(CATEGORIAS));
    if (nueva.maxJugadores < this.miembros.length) {
      const f = FICHAS[nueva.modo];
      if (this.miembros.length > f.max) return no(`${f.nombre} es para ${f.max} jugadores y en la sala hay ${this.miembros.length}.`);
      nueva.maxJugadores = f.pares ? Math.min(f.max, this.miembros.length + (this.miembros.length % 2)) : this.miembros.length;
    }
    const cambioModo = nueva.modo !== this.config.modo;
    this.config = nueva;
    if (cambioModo) this.miembros.forEach((m) => (m.listo = false));
    this.cambio();
    return SI;
  }
  listo(id: string, si: boolean): R {
    if (this.enPartida) return SI;
    this.de(id)!.listo = si;
    this.cambio();
    return SI;
  }
  /** Pedido de revancha: arranca sola cuando la piden todos los conectados. */
  revancha(id: string): R {
    if (this.enPartida) return SI;
    this.de(id)!.listo = true;
    if (!this.impedimento()) return this.iniciar(this.anfitrion);
    this.cambio();
    return SI;
  }
  aLobby(id: string): R {
    if (id !== this.anfitrion) return no('Sólo el anfitrión puede llevar a todos a la sala.');
    if (this.fase === 'GAME_FINISHED') { this.fase = 'LOBBY'; this.miembros.forEach((m) => (m.listo = false)); this.cambio(); }
    return SI;
  }
  expulsar(id: string, quien: unknown): R {
    if (id !== this.anfitrion) return no('Sólo el anfitrión puede sacar a alguien.');
    if (quien === id || !this.de(String(quien))) return no('Esa persona ya no está.');
    this.sacar(String(quien));
    return SI;
  }
  intercambiar(id: string, a: unknown, b: unknown): R {
    if (id !== this.anfitrion) return no('Sólo el anfitrión arma las parejas.');
    const i = this.orden.indexOf(String(a)), j = this.orden.indexOf(String(b));
    if (i < 0 || j < 0 || this.enPartida) return no('No se pudo cambiar.');
    [this.orden[i], this.orden[j]] = [this.orden[j], this.orden[i]];
    this.cambio();
    return SI;
  }
  /** Motivo por el que todavía no se puede empezar, o null. */
  impedimento(): string | null {
    const f = FICHAS[this.config.modo], n = this.miembros.length;
    if (n < f.min) return f.min - n === 1 ? 'Falta un jugador más.' : `Faltan ${f.min - n} jugadores.`;
    if (f.pares && n % 2) return 'Tiene que haber una cantidad par.';
    if (this.config.modo === 'personalizado') {
      const c = this.conjunto;
      if (!c) return 'Falta elegir un conjunto propio.';
      if (this.config.contenido === 'preguntas' ? !c.preguntas.length : !c.pares.length && c.palabras.length < 2) return this.config.contenido === 'preguntas' ? 'El conjunto no tiene preguntas.' : 'El conjunto necesita un par o dos palabras.';
    }
    if (this.miembros.some((m) => !m.conectado)) return 'Alguien está sin conexión.';
    if (this.miembros.some((m) => !m.listo)) return 'Falta que todos estén listos.';
    return null;
  }
  iniciar(id: string): R {
    if (id !== this.anfitrion) return no('Sólo el anfitrión puede empezar.');
    if (this.enPartida) return no('La partida ya empezó.');
    this.de(id)!.listo = true;
    const x = this.impedimento();
    if (x) { this.cambio(); return no(x); }
    this.fase = 'COUNTDOWN';
    this.cuentaHasta = motor.ahora() + this.t.cuenta;
    this.cuenta = motor.esperar(() => this.arrancar(), this.t.cuenta);
    this.cambio();
    return SI;
  }
  private cancelarCuenta() {
    if (this.cuenta) motor.cancelar(this.cuenta);
    this.cuenta = null; this.cuentaHasta = null; this.fase = 'LOBBY';
  }
  private arrancar() {
    this.cuenta = null; this.cuentaHasta = null;
    this.fase = 'ANSWERING'; // la fase fina la informa la partida
    this.resultado = null;
    this.perfilesIdos.clear();
    if (this.config.modo === 'parejas' && this.config.parejas === 'azar') this.orden = mezclar(this.orden, () => motor.azar());
    const fecha = fechaDe();
    const p = new Partida({
      cfg: this.config, orden: [...this.orden], fecha, conjunto: this.conjunto, tiempos: this.dep.tiempos,
      jugadores: this.miembros.map((m) => ({ id: m.id, nombre: m.nombre, avatar: m.avatar, marca: this.marca(m) })),
      practica: this.config.modo === 'diario' && this.miembros.every((m) => !m.perfil || this.dep.registro.vista(m.perfil).diario.hecho),
      cambio: () => this.cambio(),
      fin: (r) => this.finalizar(r),
    });
    this.partida = p;
    p.empezar();
  }
  private finalizar(r: Resultado) {
    this.partida = null;
    this.resultado = r;
    // Si quedaron menos jugadores que el mínimo se vuelve a la sala, con los resultados parciales a mano.
    this.fase = r.parcial && this.miembros.length < FICHAS[this.config.modo].min ? 'LOBBY' : 'GAME_FINISHED';
    const perfiles = new Map([...this.perfilesIdos, ...this.miembros.map((m) => [m.id, m.perfil] as const)]);
    for (const m of [...this.miembros]) { m.listo = false; if (m.vencido) { m.vencido = false; this.miembros = this.miembros.filter((x) => x !== m); this.orden = this.orden.filter((x) => x !== m.id); } }
    try {
      const nuevos = this.dep.registro.registrar(r, perfiles);
      nuevos.forEach((l, id) => l.length && this.dep.logros?.(id, l));
      this.miembros.forEach((m) => (m.nivel = this.dep.registro.nivel(m.perfil).nivel));
    } catch (e) { console.error('No se pudieron guardar las estadísticas', e); }
    this.cambio();
  }
  terminar(id: string): R {
    if (id !== this.anfitrion) return no('Sólo el anfitrión puede terminar la partida.');
    if (this.partida) this.partida.terminar(true);
    return SI;
  }
  cerrar() {
    if (this.cuenta) motor.cancelar(this.cuenta);
    this.miembros.forEach((m) => m.reserva && motor.cancelar(m.reserva));
    this.partida?.cancelar();
  }
  /** Copia de la sala fuera de partida, para guardarla y seguir después. */
  volcar(): SalaGuardada {
    return structuredClone({ codigo: this.codigo, nombre: this.nombre, config: this.config, fase: this.fase, anfitrion: this.anfitrion, orden: this.orden, conjunto: this.conjunto, resultado: this.resultado, miembros: this.miembros.map(({ reserva: _r, ...m }) => m) });
  }
  static restaurar(g: SalaGuardada, dep: Dependencias): Sala {
    const s = new Sala(g.codigo, g.nombre, g.config, dep);
    Object.assign(s, { fase: g.fase, anfitrion: g.anfitrion, orden: [...g.orden], conjunto: g.conjunto, resultado: g.resultado });
    s.miembros = g.miembros.map((m) => ({ ...m, reserva: null }));
    for (const m of s.miembros) if (m.vence) s.reservar(m, m.vence - motor.ahora());
    return s;
  }
  private marca(m: Miembro) {
    const iguales = this.miembros.filter((x) => normalizar(x.nombre) === normalizar(m.nombre));
    return iguales.length > 1 ? iguales.indexOf(m) + 1 : 0;
  }
  verComo(id: string): SalaVista {
    const juego = this.partida?.verComo(id) ?? null;
    const caido = this.partida && juego?.pausado ? this.miembros.find((m) => m.vence) : undefined;
    return {
      codigo: this.codigo, nombre: this.nombre, fase: juego?.fase ?? this.fase, tu: id, config: this.config, orden: this.orden,
      jugadores: this.miembros.map((m) => ({ id: m.id, nombre: m.nombre, avatar: m.avatar, nivel: m.nivel, conectado: m.conectado, listo: m.listo, anfitrion: m.id === this.anfitrion, vence: m.vence, vencido: m.vencido, marca: this.marca(m) })),
      conjunto: this.conjunto && { nombre: this.conjunto.nombre, palabras: this.conjunto.palabras.length, pares: this.conjunto.pares.length, preguntas: this.conjunto.preguntas.length },
      impedimento: this.enPartida ? null : this.impedimento(), cuentaHasta: this.cuentaHasta, pausa: caido ? { jugador: caido.id, hasta: caido.vence! } : null,
      juego, resultado: this.enPartida ? null : this.resultado, ahora: motor.ahora(),
    };
  }
}

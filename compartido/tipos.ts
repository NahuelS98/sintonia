import type { Avatar } from './avatares.ts';

export type ModoId = 'clasico' | 'fiesta' | 'todos' | 'parejas' | 'contrarreloj' | 'presion' | 'pareja' | 'categorias' | 'visual' | 'supervivencia' | 'diario' | 'personalizado';
export type Fase = 'LOBBY' | 'COUNTDOWN' | 'PRESENTING' | 'ANSWERING' | 'WAITING' | 'REVEALING' | 'ROUND_RESULTS' | 'NEXT_ROUND' | 'GAME_FINISHED';
export type Dificultad = 'facil' | 'media' | 'dificil' | 'mixta';
/** cadena: las respuestas son el próximo par. grupos: par nuevo por ronda, puntos por coincidir. */
export type Mecanica = 'cadena' | 'grupos';

export interface Config {
  modo: ModoId;
  maxJugadores: number;
  /** Desafíos (cadena) o rondas (grupos). */
  desafios: number;
  /** Segundos por respuesta; 0 = sin límite. */
  segundos: number;
  /** Segundos totales: de la partida (contrarreloj) o de cada desafío (parejas). */
  segundosTotal: number;
  vidas: number;
  /** 0 = sin límite. */
  maxIntentos: number;
  /** Porcentaje de jugadores que deben coincidir (cadena). */
  umbral: number;
  minimoPresion: number;
  variante: 'coop' | 'comp';
  contenido: 'palabras' | 'preguntas';
  categorias: string[];
  dificultad: Dificultad;
  validacion: 'estricta' | 'flexible';
  repetir: boolean;
  frases: boolean;
  parejas: 'azar' | 'manual';
  orden: 'azar' | 'progresivo';
}

export type Estimulo =
  | { tipo: 'palabras'; a: string; b: string; categoria: string }
  | { tipo: 'ilustraciones'; a: string; b: string; categoria: string }
  | { tipo: 'pregunta'; texto: string; categoria: string };

export interface JugadorVista {
  id: string; nombre: string; avatar: Avatar; nivel: number;
  conectado: boolean; listo: boolean; anfitrion: boolean;
  /** Tiempo límite para reconectar (ms del servidor) o null. */
  vence: number | null;
  vencido: boolean;
  /** Número para distinguir nombres iguales; 0 si es único. */
  marca: number;
}
export type EstadoJugador = 'pensando' | 'escribiendo' | 'confirmado' | 'esperando' | 'espectador' | 'ausente';

export interface RespuestaVista { jugador: string; texto: string; grupo: number; puntos: number; ms: number }
export interface GrupoVista { texto: string; jugadores: string[]; puntos: number }
export interface RondaVista {
  numero: number; intento: number; estimulo: Estimulo;
  respuestas: RespuestaVista[]; grupos: GrupoVista[]; sinResponder: string[];
  logrado: boolean; perfecto: boolean; sync: number; vidaPerdida: string[]; aceptada?: boolean;
}
export interface DesafioVista {
  numero: number; jugadores: string[]; inicio: Estimulo; rondas: RondaVista[];
  logrado: boolean; intentos: number; ms: number; puntos: number;
}

export interface JuegoVista {
  id: string; ronda: string; modo: ModoId; mecanica: Mecanica; coop: boolean; rapido: boolean;
  fase: Fase; faseHasta: number | null; pausado: boolean;
  numero: number; total: number; intento: number; maxIntentos: number;
  estimulo: Estimulo | null;
  /** Cierre de la escritura, en hora del servidor. */
  limite: number | null; limiteDura: number | null;
  /** Reloj total: corre hasta `totalLimite` o está detenido en `totalResta`. */
  totalLimite: number | null; totalResta: number | null; totalDura: number | null;
  tuRespuesta: string | null; juegas: boolean;
  estados: Record<string, EstadoJugador>;
  puntos: Record<string, number>;
  vidas: number | null; vidasDe: Record<string, number> | null;
  logrados: number; racha: number; requeridos: number;
  resultado: RondaVista | null;
  recorrido: RondaVista[];
  /** Recorridos de todas las parejas; sólo al cerrar el desafío. */
  desafioParejas: DesafioVista[] | null;
  parejas: { jugadores: string[]; puntos: number; listo: boolean; intento: number }[] | null;
  equivalencia: { votos: string[]; abierta: boolean } | null;
  votosSaltar: string[]; puedeSaltar: boolean;
  siguen: string[];
  frases: boolean;
}

export interface FilaRanking { jugadores: string[]; puesto: number; puntos: number; coincidencias: number; unicas: number; mejorRonda: number; mayorGrupo: number; ms: number; afin: string | null }
export interface Afinidad { a: string; b: string; iguales: number; rondas: number }
export interface Resultado {
  id: string; modo: ModoId; mecanica: Mecanica; coop: boolean; parcial: boolean; practica: boolean;
  fin: number; ms: number; fecha: string;
  jugadores: { id: string; nombre: string; avatar: Avatar; marca: number }[];
  ranking: FilaRanking[]; desafios: DesafioVista[]; afinidad: Afinidad[];
  sync: number; logrados: number; total: number; intentos: number; mejorRacha: number;
  mejor: { texto: string; intento: number; cuantos: number } | null;
  popular: string | null; inesperada: string | null; vidasPerdidas: number;
  comentario: string;
}

export interface ConjuntoPropio {
  id: string; nombre: string; palabras: string[]; pares: { a: string; b: string; categoria?: string }[];
  preguntas: { texto: string; categoria?: string }[]; prohibidas: string[];
}
export interface SalaVista {
  codigo: string; nombre: string; fase: Fase; tu: string; config: Config; jugadores: JugadorVista[];
  /** Orden de parejas, de a dos. */
  orden: string[];
  conjunto: { nombre: string; palabras: number; pares: number; preguntas: number } | null;
  impedimento: string | null;
  cuentaHasta: number | null;
  pausa: { jugador: string; hasta: number } | null;
  juego: JuegoVista | null;
  resultado: Resultado | null;
  ahora: number;
}

export interface Estadisticas {
  partidas: number; ganadas: number; coincidencias: number; primerIntento: number; desafios: number; intentos: number;
  mejorRacha: number; rachaActual: number; msRespuestas: number; respuestas: number; categorias: Record<string, number>;
  palabras: Record<string, number>; puntajeMax: number; dias: number; mejorDias: number; ultimoDia: string; xp: number; logros: string[]; mejorSupervivencia: number;
}
export interface Compartida {
  con: string; nombre: string; avatar: Avatar | null; partidas: number; iguales: number; rondas: number; desafios: number; primer: number; intentos: number;
  mejorRacha: number; categorias: Record<string, number>; palabras: Record<string, number>;
  semanas: Record<string, { iguales: number; rondas: number }>; ultimas: { fecha: string; modo: ModoId; iguales: number; rondas: number }[];
}
export interface DiarioVista { fecha: string; racha: number; hecho: DiarioRegistro | null }
export interface DiarioRegistro { fecha: string; desafios: { logrado: boolean; intentos: number; ms: number }[]; ms: number; con: string[] }
export interface PerfilVista { stats: Estadisticas; compartidas: Compartida[]; diario: DiarioVista }

export type Ack<T = object> = ({ ok: true } & T) | { ok: false; error: string; motivo?: string };

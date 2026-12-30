import type { Config, ModoId } from './tipos.ts';

/** Ficha pública de cada modalidad: límites, valores iniciales y qué puede configurarse. */
export interface FichaModo {
  id: ModoId; nombre: string; lema: string; reglas: string[];
  min: number; max: number; pares?: boolean;
  base: Partial<Config>;
  ajustes: Partial<Record<keyof Config, readonly (number | string)[]>>;
}
const TIEMPOS = [0, 10, 15, 20, 30] as const;
const RONDAS = [5, 10, 15, 20] as const;

export const CONFIG_BASE: Config = {
  modo: 'clasico', maxJugadores: 2, desafios: 3, segundos: 0, segundosTotal: 0, vidas: 3, maxIntentos: 0, umbral: 100, minimoPresion: 5,
  variante: 'coop', contenido: 'palabras', categorias: [], dificultad: 'mixta', validacion: 'estricta', repetir: true, frases: false, parejas: 'azar', orden: 'azar',
};

export const FICHAS: Record<ModoId, FichaModo> = {
  clasico: {
    id: 'clasico', nombre: 'Clásico', lema: 'Dos mentes, una palabra', min: 2, max: 2,
    reglas: ['Cada uno escribe una palabra que una las dos de la pantalla.', 'Si no coinciden, sus respuestas pasan a ser las nuevas palabras.', 'Ganan cuando escriben lo mismo. Menos intentos, mejor.'],
    base: { maxJugadores: 2, desafios: 3 }, ajustes: { desafios: [1, 3, 5, 10], segundos: TIEMPOS },
  },
  fiesta: {
    id: 'fiesta', nombre: 'Fiesta', lema: 'Pensá como la mayoría', min: 3, max: 12,
    reglas: ['Todos responden al mismo par de palabras.', 'Sumás 100 puntos por cada persona que escribió lo mismo que vos.', 'Las respuestas únicas no suman.'],
    base: { maxJugadores: 12, desafios: 10, segundos: 20, variante: 'comp' }, ajustes: { desafios: RONDAS, segundos: TIEMPOS, contenido: ['palabras', 'preguntas'] },
  },
  todos: {
    id: 'todos', nombre: 'Todos en sintonía', lema: 'Todos o nadie', min: 3, max: 12,
    reglas: ['El grupo gana cuando todos escriben la misma palabra.', 'Si no, las dos respuestas más repetidas arman la ronda siguiente.', 'La barra muestra qué tan cerca están.'],
    base: { maxJugadores: 12, desafios: 3 }, ajustes: { desafios: [1, 3, 5, 10], maxIntentos: [0, 5, 10], segundos: TIEMPOS },
  },
  parejas: {
    id: 'parejas', nombre: 'Parejas', lema: 'Coincidan antes que el resto', min: 4, max: 12, pares: true,
    reglas: ['Todas las parejas arrancan con las mismas dos palabras.', 'Cada pareja sigue su propio recorrido hasta coincidir.', 'Al primer intento son 500 puntos; cada intento de más vale 100 menos.'],
    base: { maxJugadores: 12, desafios: 5, segundosTotal: 120, variante: 'comp' }, ajustes: { desafios: [1, 3, 5, 10], segundosTotal: [60, 120, 180, 300], parejas: ['azar', 'manual'] },
  },
  contrarreloj: {
    id: 'contrarreloj', nombre: 'Contrarreloj', lema: 'Contra el reloj', min: 2, max: 12,
    reglas: ['Consigan todas las coincidencias que puedan antes de que termine el tiempo.', 'De a dos juegan en cadena; de tres en adelante, por puntos.', 'El reloj se detiene durante las animaciones.'],
    base: { maxJugadores: 12, segundosTotal: 120, segundos: 15, variante: 'comp' }, ajustes: { segundosTotal: [60, 120, 180, 300], segundos: TIEMPOS, variante: ['comp', 'coop'] },
  },
  presion: {
    id: 'presion', nombre: 'Presión', lema: 'Cada vez menos tiempo', min: 2, max: 12,
    reglas: ['Cada coincidencia acorta el tiempo para responder, de 20 a 5 segundos.', 'No responder a tiempo cuesta una vida.', 'En equipo las vidas se comparten; en competencia, cada uno cuida las suyas.'],
    base: { maxJugadores: 12, vidas: 3, variante: 'coop' }, ajustes: { variante: ['coop', 'comp'], vidas: [1, 3, 5], minimoPresion: [5, 3] },
  },
  pareja: {
    id: 'pareja', nombre: 'Pareja', lema: '¿Qué va a decir el otro?', min: 2, max: 2,
    reglas: ['Los dos reciben la misma pregunta.', 'Respondan lo que creen que va a poner el otro.', 'Si dijeron lo mismo con otras palabras, los dos pueden darlo por válido.'],
    base: { maxJugadores: 2, desafios: 10, frases: true, contenido: 'preguntas' }, ajustes: { desafios: RONDAS, segundos: TIEMPOS },
  },
  categorias: {
    id: 'categorias', nombre: 'Categorías', lema: 'Elijan de qué hablar', min: 2, max: 12,
    reglas: ['Cada desafío pertenece a un tema.', 'El tema orienta, pero vale cualquier palabra.', 'Jueguen por puntos o todos juntos.'],
    base: { maxJugadores: 12, desafios: 10, segundos: 20, variante: 'comp', categorias: ['futbol', 'comidas', 'animales', 'peliculas'] }, ajustes: { desafios: RONDAS, segundos: TIEMPOS, variante: ['comp', 'coop'] },
  },
  visual: {
    id: 'visual', nombre: 'Visual', lema: 'Dos dibujos, una idea', min: 2, max: 12,
    reglas: ['En lugar de palabras hay dos ilustraciones.', 'Escribí una palabra que las conecte.', 'Nombrar uno de los dibujos no vale.'],
    base: { maxJugadores: 12, desafios: 5, segundos: 30, variante: 'comp' }, ajustes: { desafios: [3, 5, 10, 15], segundos: TIEMPOS, variante: ['comp', 'coop'] },
  },
  supervivencia: {
    id: 'supervivencia', nombre: 'Supervivencia', lema: 'Tres vidas, cinco intentos', min: 2, max: 12,
    reglas: ['Tienen cinco intentos para coincidir en cada desafío.', 'Si no lo logran, pierden una vida compartida.', 'Lleguen lo más lejos que puedan.'],
    base: { maxJugadores: 12, vidas: 3, maxIntentos: 5, umbral: 100 }, ajustes: { umbral: [50, 75, 100], vidas: [1, 3, 5], segundos: TIEMPOS },
  },
  diario: {
    id: 'diario', nombre: 'Desafío diario', lema: 'Los mismos cinco para todos', min: 2, max: 12,
    reglas: ['Cinco desafíos iguales para todo el mundo, nuevos cada día.', 'Cuenta el primer resultado; después pueden practicar.', 'Se juega con al menos otra persona.'],
    base: { maxJugadores: 12, desafios: 5, maxIntentos: 10 }, ajustes: {},
  },
  personalizado: {
    id: 'personalizado', nombre: 'Personalizado', lema: 'Con sus propias palabras', min: 2, max: 12,
    reglas: ['Jueguen con el conjunto de palabras o preguntas que prepararon.', 'Las palabras prohibidas no se pueden usar.', 'El conjunto sólo se ve dentro de esta sala.'],
    base: { maxJugadores: 12, desafios: 5, segundos: 30, variante: 'comp' }, ajustes: { desafios: RONDAS, segundos: TIEMPOS, variante: ['comp', 'coop'], contenido: ['palabras', 'preguntas'] },
  },
};
export const MODOS = Object.values(FICHAS);

export const CATEGORIAS: Record<string, string> = {
  general: 'General', animales: 'Animales', comidas: 'Comidas', paises: 'Países', ciudades: 'Ciudades', deportes: 'Deportes', futbol: 'Fútbol', peliculas: 'Películas',
  series: 'Series', musica: 'Música', objetos: 'Objetos', profesiones: 'Profesiones', naturaleza: 'Naturaleza', tecnologia: 'Tecnología', marcas: 'Marcas', cultura: 'Cultura general',
};
export const nombreCategoria = (c: string) => CATEGORIAS[c] ?? c.charAt(0).toUpperCase() + c.slice(1);

const entero = (v: unknown, min: number, max: number, def: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : def);
const uno = <T extends string>(v: unknown, ops: readonly T[], def: T) => (ops.includes(v as T) ? (v as T) : def);

/** Configuración válida para el modo. Lo que no se puede ajustar queda en el valor del modo. */
export function sanearConfig(x: unknown, categoriasValidas: string[] = Object.keys(CATEGORIAS)): Config {
  const e = (x && typeof x === 'object' ? x : {}) as Partial<Config>;
  const modo = Object.hasOwn(FICHAS, String(e.modo)) ? (e.modo as ModoId) : 'clasico';
  const f = FICHAS[modo];
  const b: Config = { ...CONFIG_BASE, ...f.base, modo };
  const puede = (k: keyof Config) => k in f.ajustes;
  let max = entero(e.maxJugadores, f.min, f.max, b.maxJugadores);
  if (f.pares && max % 2) max--;
  return {
    modo,
    maxJugadores: max,
    desafios: puede('desafios') ? entero(e.desafios, 1, 50, b.desafios) : b.desafios,
    segundos: puede('segundos') ? (e.segundos === 0 ? 0 : entero(e.segundos, 5, 120, b.segundos)) : b.segundos,
    segundosTotal: puede('segundosTotal') ? entero(e.segundosTotal, 30, 900, b.segundosTotal) : b.segundosTotal,
    vidas: puede('vidas') ? entero(e.vidas, 1, 9, b.vidas) : b.vidas,
    maxIntentos: puede('maxIntentos') ? entero(e.maxIntentos, 0, 20, b.maxIntentos) : b.maxIntentos,
    umbral: puede('umbral') && [50, 75, 100].includes(Number(e.umbral)) ? Number(e.umbral) : b.umbral,
    minimoPresion: e.minimoPresion === 3 && puede('minimoPresion') ? 3 : 5,
    variante: puede('variante') ? uno(e.variante, ['coop', 'comp'], b.variante) : b.variante,
    contenido: puede('contenido') ? uno(e.contenido, ['palabras', 'preguntas'], b.contenido) : b.contenido,
    categorias: modo === 'diario' ? [] : Array.isArray(e.categorias) ? [...new Set(e.categorias)].filter((c) => categoriasValidas.includes(c)).slice(0, 40) : (b.categorias ?? []),
    dificultad: uno(e.dificultad, ['facil', 'media', 'dificil', 'mixta'], b.dificultad),
    validacion: uno(e.validacion, ['estricta', 'flexible'], b.validacion),
    repetir: typeof e.repetir === 'boolean' ? e.repetir : b.repetir,
    frases: modo === 'pareja' ? true : typeof e.frases === 'boolean' ? e.frases : b.frases,
    parejas: uno(e.parejas, ['azar', 'manual'], b.parejas),
    orden: uno(e.orden, ['azar', 'progresivo'], b.orden),
  };
}

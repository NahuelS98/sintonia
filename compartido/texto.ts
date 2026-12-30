// Normalización y validación de respuestas. Es la única fuente de estas reglas:
// el servidor decide con ellas y el cliente las usa para avisar antes de enviar.

const MARCA_ENIE = '\u0001';

/** Forma comparable: sin tildes, en minúsculas, sin espacios de más. La ñ se conserva. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFC')
    .replace(/\p{Cf}/gu, '')
    .toLocaleLowerCase('es')
    .replace(/ñ/g, MARCA_ENIE)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replaceAll(MARCA_ENIE, 'ñ')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Texto original prolijo para mostrar. */
export const limpiar = (t: string) => t.normalize('NFC').replace(/\p{Cf}/gu, '').replace(/\s+/g, ' ').trim();

export type Plurales = Record<string, string>;

/** Clave de comparación. En modo flexible unifica plural y singular con el diccionario. */
export function claveDe(texto: string, plurales?: Plurales | null): string {
  const n = normalizar(texto);
  return plurales && Object.hasOwn(plurales, n) ? plurales[n] : n;
}

export interface ReglasTexto {
  frases: boolean;
  plurales?: Plurales | null;
  /** Palabras actuales del desafío. */
  actuales?: string[];
  /** Palabras ya usadas (modo sin repetición). */
  usadas?: string[];
  /** Palabras prohibidas por el conjunto propio. */
  prohibidas?: string[];
}
export type Validacion = { ok: true; texto: string; clave: string } | { ok: false; error: string };

export const MAX_PALABRA = 24;
export const MAX_FRASE = 50;

export function validar(crudo: unknown, r: ReglasTexto): Validacion {
  if (typeof crudo !== 'string') return { ok: false, error: 'Escribí una respuesta.' };
  if (/\p{Cc}/u.test(crudo)) return { ok: false, error: 'Hay caracteres que no se pueden usar.' };
  const texto = limpiar(crudo);
  if (!texto) return { ok: false, error: 'Escribí una respuesta.' };
  const max = r.frases ? MAX_FRASE : MAX_PALABRA;
  if ([...texto].length > max) return { ok: false, error: `Máximo ${max} caracteres.` };
  if (!/\p{L}/u.test(texto)) return { ok: false, error: 'Tiene que tener letras.' };
  if (!r.frases && /\s/.test(texto)) return { ok: false, error: 'Una sola palabra, sin espacios.' };
  const clave = claveDe(texto, r.plurales);
  const esta = (l?: string[]) => !!l?.some((x) => claveDe(x, r.plurales) === clave);
  if (esta(r.actuales)) return { ok: false, error: 'Esa palabra ya está en pantalla.' };
  if (esta(r.prohibidas)) return { ok: false, error: 'Esa palabra está prohibida en esta sala.' };
  if (esta(r.usadas)) return { ok: false, error: 'Esa palabra ya se usó en este desafío.' };
  return { ok: true, texto, clave };
}

export const NOMBRE_MAX = 16;
export function limpiarNombre(n: unknown): string {
  if (typeof n !== 'string') return '';
  return [...limpiar(n.replace(/\p{Cc}/gu, ''))].slice(0, NOMBRE_MAX).join('').trim();
}

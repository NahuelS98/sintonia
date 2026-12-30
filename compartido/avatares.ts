// Catálogo de personalización. Agregar una opción acá la suma al editor; su dibujo va en cliente/src/arte/avatar.ts.

export const COLORES = [
  { id: 'rosa', nombre: 'Rosa', hex: '#FF739D' },
  { id: 'celeste', nombre: 'Celeste', hex: '#63DFFF' },
  { id: 'amarillo', nombre: 'Amarillo', hex: '#FFD76B' },
  { id: 'verde', nombre: 'Verde', hex: '#72F5BB' },
  { id: 'violeta', nombre: 'Violeta', hex: '#A98BFF' },
  { id: 'naranja', nombre: 'Naranja', hex: '#FF925B' },
  { id: 'coral', nombre: 'Rojo coral', hex: '#FF5F5F' },
  { id: 'turquesa', nombre: 'Turquesa', hex: '#2FCFC0' },
  { id: 'azul', nombre: 'Azul', hex: '#5B8CFF' },
  { id: 'lavanda', nombre: 'Lavanda', hex: '#D9C2FF' },
  { id: 'lima', nombre: 'Verde lima', hex: '#BDE84F' },
  { id: 'durazno', nombre: 'Durazno', hex: '#FFC3A1' },
] as const;
export type ColorId = (typeof COLORES)[number]['id'];
export const hexDe = (id: string) => COLORES.find((c) => c.id === id)?.hex ?? '#B8B7D0';

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** Color libre más distinto de los que ya se usan en la sala. */
export function colorDistinto(usados: string[]): ColorId {
  const distancia = (a: string) => Math.min(999, ...usados.map((u) => Math.hypot(...rgb(a).map((v, i) => v - rgb(hexDe(u))[i]))));
  return COLORES.filter((c) => !usados.includes(c.id)).sort((a, b) => distancia(b.hex) - distancia(a.hex))[0]?.id ?? 'rosa';
}

export interface Opcion { id: string; nombre: string; nivel?: number; logro?: string }
const libre = (id: string, nombre: string): Opcion => ({ id, nombre });
const nivel = (id: string, nombre: string, n: number): Opcion => ({ id, nombre, nivel: n });
const logro = (id: string, nombre: string, l: string): Opcion => ({ id, nombre, logro: l });

export const CATALOGO = {
  ojos: [libre('redondos', 'Redondos'), libre('grandes', 'Enormes'), libre('dormilones', 'Dormilones'), libre('pestanas', 'Con pestañas'), libre('desparejos', 'Desparejos'), nivel('estrellas', 'Estrellados', 4)],
  boca: [libre('sonrisa', 'Sonrisa'), libre('picara', 'Pícara'), libre('dientes', 'Dientuda'), libre('lengua', 'Burlona'), libre('timida', 'Tímida'), nivel('colmillo', 'Colmillo', 3)],
  anteojos: [libre('nada', 'Sin anteojos'), libre('redondos', 'Redondos'), libre('cuadrados', 'De pasta'), libre('sol', 'De sol'), nivel('corazon', 'Corazones', 2), nivel('visor', 'Visor', 5)],
  cabeza: [
    libre('nada', 'Nada'), libre('auriculares', 'Auriculares'), libre('gorra', 'Gorra'), libre('sombrero', 'Sombrero'), libre('vincha', 'Vincha'),
    libre('jopo', 'Jopo'), libre('rulos', 'Rulos'), libre('cresta', 'Cresta'), libre('boina', 'Boina'), nivel('lana', 'Gorro de lana', 2),
    nivel('mago', 'De mago', 4), nivel('corona', 'Corona', 6), logro('antena', 'Antena', 'primer-intento'), logro('cocinero', 'Gorro de chef', 'comidas'),
  ],
  barba: [libre('nada', 'Nada'), libre('bigote', 'Bigote'), libre('manubrio', 'Manubrio'), libre('barba', 'Barba'), libre('chiva', 'Chiva'), nivel('candado', 'Candado', 3)],
  extra: [
    libre('nada', 'Nada'), libre('mono', 'Moño'), libre('bufanda', 'Bufanda'), libre('mate', 'Mate'), nivel('collar', 'Collar', 2),
    logro('medalla', 'Medalla', 'partida-perfecta'), logro('pelota', 'Pelota', 'futbol'), logro('rayo', 'Rayo', 'racha-10'), nivel('capa', 'Capa', 7),
  ],
  onda: [libre('seno', 'Suave'), libre('doble', 'Doble'), nivel('pulso', 'Pulso', 3), nivel('sierra', 'Sierra', 5), logro('latido', 'Latido', 'racha-5')],
  marco: [libre('nada', 'Sin marco'), nivel('anillo', 'Anillo', 2), nivel('orbita', 'Órbita', 5), logro('laurel', 'Laurel', 'cien-partidas')],
  fondo: [libre('noche', 'Noche'), nivel('nebulosa', 'Nebulosa', 3), nivel('aurora', 'Aurora', 6), logro('oro', 'Dorado', 'siete-dias')],
  festejo: [libre('confeti', 'Confeti'), nivel('estrellas', 'Estrellas', 2), nivel('anillos', 'Anillos', 4), logro('fuegos', 'Fuegos', 'seis-juntos')],
} satisfies Record<string, Opcion[]>;

export type Ranura = keyof typeof CATALOGO;
export const RANURAS = Object.keys(CATALOGO) as Ranura[];
export const NOMBRE_RANURA: Record<Ranura, string> = {
  ojos: 'Ojos', boca: 'Expresión', anteojos: 'Anteojos', cabeza: 'Cabeza', barba: 'Barba', extra: 'Accesorio', onda: 'Onda', marco: 'Marco', fondo: 'Fondo', festejo: 'Festejo',
};
export type Avatar = { color: ColorId } & Record<Ranura, string>;

export const AVATAR_BASE: Avatar = { color: 'rosa', ojos: 'redondos', boca: 'sonrisa', anteojos: 'nada', cabeza: 'nada', barba: 'nada', extra: 'nada', onda: 'seno', marco: 'nada', fondo: 'noche', festejo: 'confeti' };

export const desbloqueada = (o: Opcion, nivelActual: number, logros: string[]) =>
  (!o.nivel || nivelActual >= o.nivel) && (!o.logro || logros.includes(o.logro));

/** Devuelve siempre un avatar válido; lo desconocido o bloqueado vuelve al valor base. */
export function sanearAvatar(x: unknown, nivelActual = 1, logros: string[] = []): Avatar {
  const e = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const r: Avatar = { ...AVATAR_BASE };
  const c = COLORES.find((k) => k.id === e.color);
  if (c) r.color = c.id;
  for (const ran of RANURAS) {
    const o = (CATALOGO[ran] as Opcion[]).find((k) => k.id === e[ran]);
    if (o && desbloqueada(o, nivelActual, logros)) r[ran] = o.id;
  }
  return r;
}

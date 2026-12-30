export const NIVELES = [
  { nombre: 'Sin señal', xp: 0 }, { nombre: 'Buscando frecuencia', xp: 100 }, { nombre: 'Señal débil', xp: 300 }, { nombre: 'Conectados', xp: 700 },
  { nombre: 'En sintonía', xp: 1400 }, { nombre: 'Mentes sincronizadas', xp: 2500 }, { nombre: 'Telepatía', xp: 4500 }, { nombre: 'Una sola neurona', xp: 8000 },
];
export function nivelDe(xp: number) {
  let n = 1;
  NIVELES.forEach((v, i) => { if (xp >= v.xp) n = i + 1; });
  return n;
}
export const XP = { partida: 20, coincidencia: 10, primerIntento: 15, victoria: 30 };

export const LOGROS = [
  { id: 'primera', nombre: 'Primera señal', detalle: 'Conseguí tu primera coincidencia.' },
  { id: 'primer-intento', nombre: 'A la primera', detalle: 'Coincidan en el primer intento.' },
  { id: 'racha-5', nombre: 'Buena onda', detalle: 'Cinco coincidencias seguidas.' },
  { id: 'racha-10', nombre: 'Imparables', detalle: 'Diez coincidencias seguidas.' },
  { id: 'partida-perfecta', nombre: 'Partida perfecta', detalle: 'Coincidí en todas las rondas de una partida de cinco o más.' },
  { id: 'una-neurona', nombre: 'Una sola neurona', detalle: 'Cinco desafíos al primer intento en una misma partida.' },
  { id: 'sin-perder-vidas', nombre: 'Intactos', detalle: 'Completá cinco coincidencias en Presión o Supervivencia sin perder vidas.' },
  { id: 'seis-juntos', nombre: 'Media docena', detalle: 'Seis jugadores con la misma palabra.' },
  { id: 'doce-juntos', nombre: 'Colmena', detalle: 'Doce jugadores con la misma palabra.' },
  { id: 'siete-dias', nombre: 'Señal constante', detalle: 'Jugá siete días seguidos.' },
  { id: 'cien-partidas', nombre: 'Frecuencia fija', detalle: 'Cien partidas jugadas.' },
  { id: 'futbol', nombre: 'Especialista en fútbol', detalle: 'Veinte coincidencias en la categoría Fútbol.' },
  { id: 'comidas', nombre: 'Especialista en comidas', detalle: 'Veinte coincidencias en la categoría Comidas.' },
] as const;

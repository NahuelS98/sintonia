import { hexDe } from '../../compartido/avatares.ts';
import { FICHAS } from '../../compartido/modos.ts';
import type { Resultado } from '../../compartido/tipos.ts';
import { create as crearQr } from 'qrcode';
import { avatarSvg } from './arte/avatar.ts';
import { logoSvg } from './arte/logo.ts';
import { textoEstimulo } from './componentes/Recorrido.tsx';

export type Formato = 'historia' | 'publicacion' | 'cuadrado';
export const MEDIDAS: Record<Formato, [number, number]> = { historia: [1080, 1920], publicacion: [1080, 1350], cuadrado: [1080, 1080] };
export interface OpTarjeta { formato: Formato; nombres: boolean; respuestas: boolean; fecha: boolean; qr: boolean; url: string }

const imagen = (svg: string) => new Promise<HTMLImageElement>((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
const DISPLAY = '"Fredoka Variable", sans-serif', TEXTO = '"Nunito Variable", sans-serif';
const fechaLarga = (f: string) => new Intl.DateTimeFormat('es-UY', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(f + 'T12:00:00Z'));
const M = (t: string) => t.toLocaleUpperCase('es');
export const unir = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`);

/** Frase principal del resultado: la comparten la pantalla final, la tarjeta y el texto. */
export function titular(r: Resultado): { grande: string; chico: string } {
  const nom = (ids: string[]) => unir(ids.map((id) => r.jugadores.find((j) => j.id === id)?.nombre ?? ''));
  if (!r.coop) {
    const g = r.ranking.filter((f) => f.puesto === 1);
    const pts = g[0]?.puntos ?? 0;
    if (r.modo !== 'presion' && !pts) return { grande: 'Sin ganador', chico: 'Nadie sumó puntos' };
    return { grande: g.length > 1 ? 'Victoria compartida' : nom(g[0].jugadores), chico: g.length > 1 ? `${unir(g.map((f) => nom(f.jugadores)))}, ${pts} puntos` : r.modo === 'presion' ? `quedó en pie con ${pts} puntos` : g[0].jugadores.length > 1 ? `ganaron con ${pts} puntos` : `ganó con ${pts} puntos` };
  }
  if (['clasico', 'todos', 'diario'].includes(r.modo) && r.total === 1 && r.logrados) return { grande: r.intentos === 1 ? 'Al primer intento' : `${r.intentos} intentos`, chico: 'para estar en la misma frecuencia' };
  if (['supervivencia', 'presion', 'contrarreloj'].includes(r.modo)) return { grande: String(r.logrados), chico: r.modo === 'supervivencia' ? (r.logrados === 1 ? 'desafío superado' : 'desafíos superados') : r.logrados === 1 ? 'coincidencia' : 'coincidencias' };
  if (r.mecanica === 'cadena') return { grande: `${r.logrados} de ${r.total}`, chico: `desafíos, en ${r.intentos} ${r.intentos === 1 ? 'intento' : 'intentos'}` };
  return { grande: `${r.sync}%`, chico: `de sincronización, ${r.desafios.filter((d) => d.logrado).length} de ${r.total}` };
}
/** Resumen de texto. Nunca incluye las palabras del desafío diario. */
export function resumen(r: Resultado, nombres: boolean, respuestas: boolean) {
  const t = r.coop || nombres ? titular(r) : { grande: 'Partida terminada', chico: '' };
  const l = [`SINTONÍA, ${FICHAS[r.modo].nombre}`, `${t.grande} ${t.chico}`.trim()];
  if (nombres) l.push(unir(r.jugadores.map((j) => j.nombre)));
  if (r.modo === 'diario') r.desafios.forEach((d) => l.push(`${d.numero}. ${d.logrado ? '●'.repeat(d.intentos) : '○ sin coincidir'}`));
  else if (respuestas && r.mejor) l.push(`Mejor coincidencia: ${M(r.mejor.texto)}`);
  l.push(r.comentario);
  return l.join('\n');
}

export async function dibujarTarjeta(r: Resultado, op: OpTarjeta): Promise<HTMLCanvasElement> {
  await Promise.all([document.fonts.load(`700 80px ${DISPLAY}`), document.fonts.load(`800 40px ${TEXTO}`)]);
  const [W, H] = MEDIDAS[op.formato], cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!, cx = W / 2, historia = op.formato === 'historia', cuadrado = op.formato === 'cuadrado';
  const segura = historia ? 230 : cuadrado ? 58 : 76, ancho = W - 160;
  const respuestas = op.respuestas && r.modo !== 'diario';
  g.fillStyle = '#15152B'; g.fillRect(0, 0, W, H);
  const halo = (x: number, y: number, rad: number, c: string) => { const q = g.createRadialGradient(x, y, 0, x, y, rad); q.addColorStop(0, c); q.addColorStop(1, 'rgba(21,21,43,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); };
  halo(cx, H * 0.4, W * 0.75, '#2f2a5e');
  const colores = r.jugadores.map((j) => hexDe(j.avatar.color));
  const texto = (t: string, y: number, px: number, color = '#F9F8FF', peso = 700, fuente = DISPLAY, max = ancho) => { g.font = `${peso} ${px}px ${fuente}`; while (px > 22 && g.measureText(t).width > max) { px -= 2; g.font = `${peso} ${px}px ${fuente}`; } g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, cx, y); };
  const onda = (y: number, amp: number, a: number) => colores.slice(0, 6).forEach((c, i) => { g.beginPath(); for (let x = -10; x <= W + 10; x += 8) { const u = x / W; const v = y + Math.sin(u * Math.PI * 4 + (i - colores.length / 2) * 0.32) * amp * (0.4 + 0.6 * Math.abs(u - 0.5) * 2); x < 0 ? g.moveTo(x, v) : g.lineTo(x, v); } g.strokeStyle = c; g.globalAlpha = a; g.lineWidth = 7; g.stroke(); g.globalAlpha = 1; });

  interface Bloque { h: number; opcional?: number; pintar: (y: number) => void }
  const bloques: Bloque[] = [];
  const logo = await imagen(logoSvg({ ancho: 1200 })), lw = historia ? 640 : 460, lh = (lw * 130) / 700;
  bloques.push({ h: lh + 52, pintar: (y) => { g.drawImage(logo, cx - lw / 2, y, lw, (lw * logo.height) / logo.width); texto(FICHAS[r.modo].nombre + (r.practica ? ', práctica' : ''), y + lh + 40, 38, '#B8B7D0', 800, TEXTO); } });

  const n = r.jugadores.length, porFila = n <= 4 ? n : n <= 6 && !historia ? 6 : n <= 8 ? 4 : 6, filas = Math.ceil(n / porFila);
  const ta = Math.min(n === 2 ? (historia ? 340 : cuadrado ? 175 : 235) : cuadrado ? 150 : 200, (ancho + 60) / porFila - 10, n > 6 ? 170 : 400), alto = ta * 1.15 + (op.nombres ? 46 : 6);
  const imgs = await Promise.all(r.jugadores.map((j) => imagen(avatarSvg(j.avatar, r.coop ? (r.logrados ? 'victoria' : 'confundido') : r.ranking.find((f) => f.jugadores.includes(j.id))?.puesto === 1 ? 'victoria' : 'neutral', { tam: 360 }))));
  bloques.push({ h: alto * filas, pintar: (y) => {
    for (let f = 0; f < filas; f++) onda(y + f * alto + ta * 0.6, ta * 0.2, filas > 1 ? 0.5 : 0.75);
    imgs.forEach((im, i) => { const fila = Math.floor(i / porFila), en = Math.min(porFila, n - fila * porFila), paso = Math.min(ta + 50, (ancho + 60) / en), x = cx + (i % porFila - (en - 1) / 2) * paso, yy = y + fila * alto; g.drawImage(im, x - ta / 2, yy, ta, ta * 1.15); if (op.nombres) { g.font = `800 34px ${TEXTO}`; let t = r.jugadores[i].nombre; while (t.length > 3 && g.measureText(t).width > paso - 12) t = t.replace(/…?$/, '').slice(0, -1) + '…'; g.fillStyle = colores[i]; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, yy + ta * 1.15 + 20); } });
  } });

  const t = r.coop || op.nombres ? titular(r) : { grande: 'Partida terminada', chico: `${r.total} rondas` };
  const tg = historia ? 170 : cuadrado ? 104 : 132;
  bloques.push({ h: tg + 58, pintar: (y) => { texto(t.grande, y + tg / 2, tg, '#FFD76B'); texto(t.chico, y + tg + 26, 42, '#F9F8FF', 800, TEXTO); } });

  const pastilla = (partes: { t: string; c: string }[], y: number, alto = 68) => {
    let px = 38; const medir = () => partes.reduce((s, p) => s + g.measureText(p.t).width + 56, 0) + (partes.length - 1) * 18;
    g.font = `700 ${px}px ${DISPLAY}`; while (px > 20 && medir() > ancho) { px--; g.font = `700 ${px}px ${DISPLAY}`; }
    let x = cx - medir() / 2;
    for (const p of partes) { const w = g.measureText(p.t).width + 56; g.fillStyle = p.c; g.beginPath(); g.roundRect(x, y, w, alto, alto / 2); g.fill(); g.fillStyle = '#15152B'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.t, x + w / 2, y + alto / 2 + 2); x += w + 18; }
  };
  if (!r.coop) {
    const max = historia ? 5 : cuadrado ? 3 : 4, l = r.ranking.slice(0, max);
    if (op.nombres) bloques.push({ h: l.length * 78, opcional: 2, pintar: (y) => l.forEach((f, i) => { const yy = y + i * 78; g.fillStyle = i ? '#292747' : '#3a3568'; g.beginPath(); g.roundRect(cx - 400, yy, 800, 68, 34); g.fill(); g.textBaseline = 'middle'; g.font = `700 38px ${DISPLAY}`; g.textAlign = 'left'; g.fillStyle = '#FFD76B'; g.fillText(String(f.puesto), cx - 366, yy + 36); g.fillStyle = '#F9F8FF'; g.fillText(unir(f.jugadores.map((id) => r.jugadores.find((j) => j.id === id)!.nombre)), cx - 310, yy + 36, 500); g.textAlign = 'right'; g.fillText(String(f.puntos), cx + 366, yy + 36); }) });
    if (respuestas && r.popular) bloques.push({ h: 118, opcional: 4, pintar: (y) => { texto('La más repetida', y + 18, 32, '#B8B7D0', 800, TEXTO); pastilla([{ t: M(r.popular!), c: '#72F5BB' }], y + 46); } });
  } else if (respuestas) {
    if (r.mecanica === 'cadena') {
      const d = [...r.desafios].filter((x) => x.logrado).sort((a, b) => b.intentos - a.intentos)[0] ?? r.desafios.at(-1);
      if (d) {
        const lineas = [...(cuadrado ? [] : [{ e: [{ t: textoEstimulo(d.inicio), c: '#B8B7D0' }] }]), ...d.rondas.slice(historia ? -5 : cuadrado ? -2 : -3).map((x) => ({ e: x.logrado ? [{ t: M(x.grupos[0].texto), c: '#72F5BB' }] : x.grupos.slice(0, 2).map((k) => ({ t: M(k.texto), c: hexDe(r.jugadores.find((j) => j.id === k.jugadores[0])!.avatar.color) })) }))].filter((x) => x.e.length);
        bloques.push({ h: lineas.length * 86 - 18, opcional: 3, pintar: (y) => { g.strokeStyle = '#4a4580'; g.lineWidth = 6; g.setLineDash([2, 14]); g.lineCap = 'round'; g.beginPath(); g.moveTo(cx, y + 20); g.lineTo(cx, y + lineas.length * 86 - 40); g.stroke(); g.setLineDash([]); lineas.forEach((x, i) => pastilla(x.e, y + i * 86)); } });
      }
    } else {
      const ig = [...new Set(r.desafios.filter((d) => d.logrado).flatMap((d) => d.rondas.map((x) => M(x.grupos[0].texto))))].slice(0, historia ? 4 : 2);
      if (ig.length) bloques.push({ h: ig.length * 82 + 40, opcional: 3, pintar: (y) => { texto('Los dos dijeron', y + 14, 32, '#B8B7D0', 800, TEXTO); ig.forEach((x, i) => pastilla([{ t: x, c: '#72F5BB' }], y + 44 + i * 82)); } });
    }
  } else bloques.push({ h: 96, opcional: 3, pintar: (y) => { [['Coincidencias', r.mecanica === 'cadena' ? r.logrados : r.desafios.filter((d) => d.logrado).length], ['Mejor racha', r.mejorRacha], ['Sincronización', r.sync + '%']].forEach(([k, v], i) => { const x = cx + (i - 1) * 300; g.textAlign = 'center'; g.fillStyle = '#F9F8FF'; g.font = `700 58px ${DISPLAY}`; g.fillText(String(v), x, y + 28); g.fillStyle = '#B8B7D0'; g.font = `800 28px ${TEXTO}`; g.fillText(String(k), x, y + 80); }); } });
  bloques.push({ h: 48, opcional: 1, pintar: (y) => texto(r.comentario, y + 24, 38, '#F9F8FF', 700) });
  if (op.fecha || op.qr) bloques.push({ h: op.qr ? 150 : 40, pintar: (y) => {
    if (op.qr) { const q = crearQr(op.url, { errorCorrectionLevel: 'M' }).modules, tam = 150, c = tam / (q.size + 4), x0 = cx - (op.fecha ? 290 : 230); g.fillStyle = '#F9F8FF'; g.beginPath(); g.roundRect(x0, y, tam, tam, 16); g.fill(); g.fillStyle = '#15152B'; for (let a = 0; a < q.size; a++) for (let b = 0; b < q.size; b++) if (q.get(a, b)) g.fillRect(x0 + (b + 2) * c, y + (a + 2) * c, c + 0.4, c + 0.4);
      g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#F9F8FF'; g.font = `700 38px ${DISPLAY}`; g.fillText('Jueguen ustedes', x0 + tam + 30, y + (op.fecha ? 50 : 75)); if (op.fecha) { g.fillStyle = '#B8B7D0'; g.font = `800 32px ${TEXTO}`; g.fillText(fechaLarga(r.fecha), x0 + tam + 30, y + 102); }
    } else texto(fechaLarga(r.fecha), y + 20, 32, '#B8B7D0', 800, TEXTO);
  } });
  // Si no entra todo con aire, se sacan primero los bloques menos importantes.
  const libre = H - segura * 2, MIN = historia ? 38 : 24;
  let usar = bloques; const suma = (l: Bloque[]) => l.reduce((s, b) => s + b.h, 0) + (l.length - 1) * MIN;
  while (suma(usar) > libre && usar.some((b) => b.opcional)) { const m = Math.min(...usar.filter((b) => b.opcional).map((b) => b.opcional!)); usar = usar.filter((b) => b.opcional !== m); }
  const aire = Math.min(110, (libre - usar.reduce((s, b) => s + b.h, 0)) / Math.max(1, usar.length - 1));
  let y = segura + (libre - usar.reduce((s, b) => s + b.h, 0) - aire * (usar.length - 1)) / 2;
  for (const b of usar) { b.pintar(y); y += b.h + aire; }
  return cv;
}

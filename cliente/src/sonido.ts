import { usar } from './estado.ts';

/** Todo el audio se sintetiza con Web Audio: no hay archivos que descargar. */
let ctx: AudioContext | null = null;
let salidaM: GainNode, salidaE: GainNode, ruido: AudioBuffer;
let intensidad = 0;

export function despertarAudio() {
  if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return; }
  try { ctx = new AudioContext(); } catch { return; }
  const comp = ctx.createDynamicsCompressor();
  comp.connect(ctx.destination);
  salidaM = ctx.createGain(); salidaE = ctx.createGain();
  const eco = ctx.createDelay(1), re = ctx.createGain();
  eco.delayTime.value = 0.34; re.gain.value = 0.32;
  salidaM.connect(comp); salidaM.connect(eco); eco.connect(re); re.connect(eco); re.connect(comp);
  salidaE.connect(comp);
  ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  volumenes(); secuenciar();
}
function volumenes() {
  if (!ctx) return;
  const a = usar.getState().ajustes, m = a.silencio || document.hidden ? 0 : 1;
  salidaM.gain.setTargetAtTime(a.musica * 0.32 * m, ctx.currentTime, 0.1);
  salidaE.gain.setTargetAtTime(a.efectos * 0.6 * m, ctx.currentTime, 0.02);
}
usar.subscribe((s, p) => { if (s.ajustes !== p.ajustes) volumenes(); });
document.addEventListener('visibilitychange', volumenes);
/** 0 a 1. En Presión sube a medida que se achica el tiempo. */
export const tension = (n: number) => { intensidad = n; };

function nota(f: number, t: number, dur: number, op: { tipo?: OscillatorType; v?: number; a?: number; hasta?: number; sal?: AudioNode; filtro?: number } = {}) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), fl = ctx.createBiquadFilter();
  o.type = op.tipo ?? 'triangle'; o.frequency.setValueAtTime(f, t);
  if (op.hasta) o.frequency.exponentialRampToValueAtTime(op.hasta, t + dur);
  fl.type = 'lowpass'; fl.frequency.value = op.filtro ?? 6000;
  const v = op.v ?? 0.25, a = op.a ?? 0.008;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, a + 0.02));
  o.connect(fl); fl.connect(g); g.connect(op.sal ?? salidaE);
  o.start(t); o.stop(t + Math.max(dur, a + 0.02) + 0.05);
}
function soplo(t: number, dur: number, v: number, de: number, a: number, sal: AudioNode = salidaE) {
  if (!ctx) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  s.buffer = ruido; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(de, t); f.frequency.exponentialRampToValueAtTime(a, t + dur);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(sal); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

const EFECTOS = {
  toque: (t: number) => nota(420, t, 0.07, { tipo: 'sine', hasta: 620, v: 0.3 }),
  palabras: (t: number) => { nota(hz(62), t, 0.3, { v: 0.22 }); nota(hz(69), t + 0.13, 0.4, { v: 0.22 }); soplo(t, 0.25, 0.08, 500, 2600); },
  tecla: (t: number) => nota(900 + Math.random() * 180, t, 0.03, { tipo: 'sine', v: 0.09 }),
  confirmar: (t: number) => { nota(hz(69), t, 0.12, { v: 0.25 }); nota(hz(76), t + 0.08, 0.25, { v: 0.25 }); },
  conexion: (t: number) => { nota(110, t, 1.1, { tipo: 'sawtooth', hasta: 330, v: 0.09, a: 0.5, filtro: 900 }); soplo(t, 1.1, 0.05, 300, 3000); },
  cuenta: (t: number) => nota(hz(67), t, 0.16, { tipo: 'square', v: 0.12, filtro: 1800 }),
  pensar: (t: number) => [67, 71, 74, 79].forEach((m, i) => nota(hz(m), t + i * 0.05, 0.4, { v: 0.2 })),
  revelar: (t: number) => { soplo(t, 0.18, 0.25, 2600, 500); nota(hz(57), t, 0.25, { v: 0.25 }); },
  coincidencia: (t: number) => [62, 66, 69, 74, 78, 81].forEach((m, i) => nota(hz(m), t + i * 0.07, 0.6, { v: 0.2 })),
  perfecta: (t: number) => { [62, 66, 69, 74, 78, 81, 86].forEach((m, i) => nota(hz(m), t + i * 0.06, 0.8, { v: 0.18 })); [62, 69, 74, 78].forEach((m) => nota(hz(m), t + 0.5, 1.4, { tipo: 'sawtooth', v: 0.06, a: 0.05, filtro: 2200 })); soplo(t + 0.45, 0.7, 0.12, 4000, 9000); },
  fallo: (t: number) => { nota(hz(60), t, 0.2, { v: 0.2, hasta: hz(58) }); nota(hz(55), t + 0.17, 0.4, { v: 0.2, hasta: hz(51) }); },
  vida: (t: number) => { nota(hz(50), t, 0.5, { tipo: 'sawtooth', v: 0.18, hasta: hz(38), filtro: 900 }); soplo(t, 0.3, 0.2, 900, 120); },
  victoria: (t: number) => [[62, 0], [62, 0.14], [62, 0.28], [69, 0.42], [67, 0.66], [69, 0.8], [74, 0.94]].forEach(([m, d]) => { nota(hz(m), t + d, 0.45, { tipo: 'square', v: 0.1, filtro: 2600 }); nota(hz(m - 12), t + d, 0.45, { v: 0.16 }); }),
  puesto: (t: number) => nota(hz(64), t, 0.25, { tipo: 'sine', hasta: hz(76), v: 0.18 }),
  apuro: (t: number) => nota(hz(79), t, 0.06, { tipo: 'square', v: 0.07, filtro: 2400 }),
};
export type Efecto = keyof typeof EFECTOS;
export function sonar(e: Efecto) { if (ctx && ctx.state === 'running') EFECTOS[e](ctx.currentTime + 0.005); }
export function vibrar(p: number | number[]) { if (usar.getState().ajustes.vibracion && navigator.userActivation?.hasBeenActive !== false) { try { navigator.vibrate?.(p); } catch { /* sin soporte */ } } }

/** Música: colchón de sintetizador y arpegio suave en re mayor; la tensión suma pulso y velocidad. */
const ACORDES = [[50, 57, 62, 66, 69], [47, 54, 62, 66, 71], [43, 55, 59, 62, 66], [45, 52, 57, 61, 67]];
let paso = 0, proximo = 0;
function secuenciar() {
  if (!ctx) return;
  proximo = ctx.currentTime + 0.1;
  setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    const mudo = usar.getState().ajustes.silencio || !usar.getState().ajustes.musica || document.hidden;
    if (proximo < ctx.currentTime - 0.5) proximo = ctx.currentTime + 0.05;
    while (proximo < ctx.currentTime + 0.35) {
      const dur = 60 / (78 + intensidad * 52) / 2;
      if (!mudo) {
        const ac = ACORDES[Math.floor(paso / 16) % 4], p = paso % 16;
        if (p === 0) ac.slice(0, 4).forEach((m) => nota(hz(m), proximo, dur * 17, { tipo: 'sawtooth', v: 0.07, a: dur * 4, filtro: 500 + intensidad * 900, sal: salidaM }));
        if ([0, 3, 6, 10, 12].includes(p) || (intensidad > 0.4 && p % 2 === 0)) nota(hz(ac[(p * 3) % 5] + 12), proximo, 0.5, { tipo: 'sine', v: 0.16, sal: salidaM });
        if (p % 8 === 0) nota(95, proximo, 0.22, { tipo: 'sine', hasta: 45, v: 0.4, sal: salidaM });
        if (p % 4 === 2) soplo(proximo, 0.05, 0.07, 7000, 9000, salidaM);
        if (intensidad > 0.25 && p % 2 === 1) nota(hz(ac[0]), proximo, 0.14, { tipo: 'square', v: 0.1 * intensidad, filtro: 700, sal: salidaM });
      }
      paso++; proximo += dur;
    }
  }, 120);
}
addEventListener('pointerdown', despertarAudio, { passive: true });
addEventListener('keydown', despertarAudio);

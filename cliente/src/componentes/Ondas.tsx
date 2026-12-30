import { useEffect, useRef } from 'react';
import { reducido } from './basicos.tsx';

export type FaseOnda = 'libre' | 'acerca' | 'separa' | 'unida';
export interface Onda { color: string; forma?: string; estado?: 'pensando' | 'escribiendo' | 'firme' | 'apagada'; grupo?: number }

const FORMAS: Record<string, (x: number) => number> = {
  seno: Math.sin, doble: (x) => Math.sin(x) * 0.65 + Math.sin(x * 2) * 0.35, pulso: (x) => Math.tanh(Math.sin(x) * 3.2) * 0.85,
  sierra: (x) => (2 / Math.PI) * Math.asin(Math.sin(x)), latido: (x) => { const p = (((x / (Math.PI * 2)) % 1) + 1) % 1; return p < 0.08 ? -p * 4 : p < 0.16 ? (p - 0.08) * 16 - 0.32 : p < 0.26 ? 0.96 - (p - 0.16) * 14 : p < 0.32 ? -0.44 + (p - 0.26) * 7.3 : 0; },
};
/**
 * Una onda por jugador. En "acerca" todas buscan la misma frecuencia; en "unida" se funden en una; en "separa" se alejan.
 * No recibe ningún dato sobre lo que se escribe: sólo el estado.
 */
export function Ondas({ ondas, fase = 'libre', className }: { ondas: Onda[]; fase?: FaseOnda; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const datos = useRef({ ondas, fase });
  datos.current = { ondas, fase };
  useEffect(() => {
    const cv = ref.current!, g = cv.getContext('2d')!;
    let raf = 0, w = 0, h = 0, previo = 0;
    const est: { amp: number; frec: number; y: number; junta: number; f: number }[] = [];
    let brillo = 0;
    const medir = () => { const d = Math.min(2, devicePixelRatio || 1); w = cv.clientWidth; h = cv.clientHeight; cv.width = w * d; cv.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); };
    const ro = new ResizeObserver(() => { medir(); if (reducido()) pintar(0, true); }); ro.observe(cv); medir();
    function pintar(dt: number, directo = false) {
      const { ondas, fase } = datos.current, n = ondas.length, t = performance.now() / 1000;
      g.clearRect(0, 0, w, h);
      const k = directo ? 1 : 1 - Math.exp(-dt * 4.5);
      brillo += ((fase === 'unida' ? 1 : 0) - brillo) * k;
      g.lineCap = 'round'; g.lineJoin = 'round';
      const paso = Math.max(4, w / 90);
      for (let i = 0; i < n; i++) {
        const o = ondas[i], e = (est[i] ??= { amp: 0, frec: 1.5 + ((i * 0.618) % 1) * 1.6, y: 0, junta: 0, f: i * 1.7 });
        const firme = o.estado === 'firme', esc = o.estado === 'escribiendo', junto = fase === 'acerca' || fase === 'unida';
        const libreY = n > 1 ? ((i / (n - 1)) * 2 - 1) * Math.min(0.42, 0.1 + n * 0.05) : 0;
        const meta = { amp: o.estado === 'apagada' ? 0.03 : fase === 'unida' ? 0.74 : fase === 'separa' ? 0.24 : firme ? 0.3 : esc ? 0.44 + Math.sin(t * 9) * 0.05 : 0.34 + Math.sin(t * 0.9 + i) * 0.13, frec: junto ? 2 : firme ? 1.6 : 1.5 + ((i * 0.618) % 1) * 1.8, y: junto ? 0 : fase === 'separa' ? libreY * 1.8 : libreY, junta: junto ? 1 : 0 };
        e.amp += (meta.amp - e.amp) * k; e.frec += (meta.frec - e.frec) * k; e.y += (meta.y - e.y) * k; e.junta += (meta.junta - e.junta) * k;
        e.f += dt * (firme && !junto ? 1.1 : esc ? 4.2 : 2.1 + (i % 3) * 0.5) * (1 - e.junta) + dt * 3.4 * e.junta;
        const fn = FORMAS[o.forma ?? 'seno'] ?? Math.sin, comun = t * 3.4;
        g.beginPath();
        for (let x = -paso; x <= w + paso; x += paso) {
          const u = x / w, env = Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.7;
          const a = u * e.frec * Math.PI * 2;
          const v = fn(a - e.f) * (1 - e.junta) + Math.sin(u * 2 * Math.PI * 2 - comun) * e.junta;
          const y = h / 2 + (e.y + v * e.amp * env * 0.55) * (h / 2) * 1.15;
          if (x < 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.strokeStyle = o.color;
        g.globalAlpha = 0.16; g.lineWidth = Math.min(13, h * 0.16); g.stroke();
        g.globalAlpha = o.estado === 'apagada' ? 0.35 : 0.95; g.lineWidth = Math.min(4.5, 2.4 + h * 0.012); g.stroke();
        if (i === n - 1 && brillo > 0.02) { g.globalAlpha = brillo * 0.9; g.strokeStyle = '#fff'; g.lineWidth = 2.4; g.stroke(); g.globalAlpha = brillo * 0.22; g.strokeStyle = '#FFD76B'; g.lineWidth = 22; g.stroke(); }
        g.globalAlpha = 1;
      }
    }
    const ciclo = (ms: number) => { const dt = Math.min(0.05, (ms - previo) / 1000); previo = ms; if (!document.hidden && w) pintar(dt); raf = requestAnimationFrame(ciclo); };
    let lento = 0;
    if (reducido()) { pintar(0, true); lento = window.setInterval(() => pintar(0, true), 1500); } else raf = requestAnimationFrame(ciclo);
    return () => { cancelAnimationFrame(raf); clearInterval(lento); ro.disconnect(); };
  }, []);
  return <canvas ref={ref} className={cx2('ondas', className)} aria-hidden="true" />;
}
const cx2 = (a: string, b?: string) => (b ? `${a} ${b}` : a);

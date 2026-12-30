import { useEffect, useRef } from 'react';
import { reducido } from './basicos.tsx';

/** Explosión única de partículas. El tipo depende del festejo elegido en el avatar. */
export function Festejo({ tipo = 'confeti', colores }: { tipo?: string; colores: string[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (reducido()) return;
    const cv = ref.current!, g = cv.getContext('2d')!, d = Math.min(2, devicePixelRatio || 1);
    const w = cv.clientWidth, h = cv.clientHeight; cv.width = w * d; cv.height = h * d; g.scale(d, d);
    const cs = [...colores, '#FFD76B', '#F9F8FF'];
    const N = tipo === 'anillos' ? 10 : tipo === 'fuegos' ? 120 : 80;
    const ps = Array.from({ length: N }, (_, i) => {
      const foco = tipo === 'fuegos' ? i % 3 : 0, a = Math.random() * Math.PI * 2, v = 140 + Math.random() * 380;
      return { x: w * (foco === 1 ? 0.25 : foco === 2 ? 0.75 : 0.5), y: h * (foco ? 0.28 : 0.42), vx: Math.cos(a) * v, vy: Math.sin(a) * v - (tipo === 'confeti' ? 160 : 40), r: 4 + Math.random() * 6, g: Math.random() * 6, vg: (Math.random() - 0.5) * 12, c: cs[i % cs.length], ret: foco * 0.28 + (tipo === 'anillos' ? i * 0.09 : 0) };
    });
    let raf = 0, t0 = 0, prev = 0;
    const c = (ms: number) => {
      t0 ||= ms; const t = (ms - t0) / 1000, dt = Math.min(0.04, prev ? (ms - prev) / 1000 : 0.016); prev = ms;
      g.clearRect(0, 0, w, h);
      for (const p of ps) {
        const q = t - p.ret; if (q < 0) continue;
        const vida = 1 - q / 1.9; if (vida <= 0) continue;
        g.globalAlpha = Math.min(1, vida * 1.6); g.fillStyle = g.strokeStyle = p.c;
        if (tipo === 'anillos') { g.lineWidth = 6 * vida; g.beginPath(); g.arc(w / 2, h * 0.42, q * w * 0.55, 0, 7); g.stroke(); continue; }
        p.vy += (tipo === 'fuegos' ? 220 : 620) * dt; p.vx *= 1 - 1.4 * dt; p.vy *= 1 - 1.1 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.g += p.vg * dt;
        g.save(); g.translate(p.x, p.y); g.rotate(p.g);
        if (tipo === 'estrellas') { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? p.r * 0.55 : p.r * 1.3, a = (i / 10) * Math.PI * 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); }
        else if (tipo === 'fuegos') { g.beginPath(); g.arc(0, 0, p.r * 0.5 * vida + 1, 0, 7); g.fill(); }
        else { g.beginPath(); g.roundRect(-p.r, -p.r * 0.5, p.r * 2, p.r, 2.5); g.fill(); }
        g.restore();
      }
      if (t < 2.9) raf = requestAnimationFrame(c); else g.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(c);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="festejo" aria-hidden="true" />;
}

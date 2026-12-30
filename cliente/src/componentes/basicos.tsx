import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { avatarSvg, type Animo } from '../arte/avatar.ts';
import { hexDe, type Avatar as Av } from '../../../compartido/avatares.ts';
import type { JugadorVista } from '../../../compartido/tipos.ts';
import { sonar, vibrar } from '../sonido.ts';
import { ahora } from '../estado.ts';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export function Boton({ tono = 'rosa', grande, bloque, className, onClick, children, ...r }: { tono?: 'rosa' | 'celeste' | 'violeta' | 'amarillo' | 'menta' | 'noche' | 'coral'; grande?: boolean; bloque?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...r} className={cx('boton', `b-${tono}`, grande && 'grande', bloque && 'bloque', className)} onClick={(e) => { sonar('toque'); vibrar(8); onClick?.(e); }}><span>{children}</span></button>;
}
const I: Record<string, ReactNode> = {
  volver: <path d="M15 5l-7 7 7 7" />, cerrar: <path d="M6 6l12 12M18 6L6 18" />, mas: <path d="M12 5v14M5 12h14" />, menos: <path d="M5 12h14" />,
  sonido: <><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16.500 9a4 4 0 010 6M19 6.500a8 8 0 010 11" /></>, mudo: <><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M17 9.500l5 5M22 9.500l-5 5" /></>,
  ajustes: <><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.700" /><circle cx="8" cy="17" r="2.700" /></>, compartir: <><path d="M12 15V4M8 7.500L12 3.500l4 4" /><path d="M5 12v7h14v-7" /></>,
  copiar: <><rect x="8" y="8" width="12" height="12" rx="3" /><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2" /></>, tilde: <path d="M5 12.500l4.500 4.500L19 7" />, menu: <path d="M5 7h14M5 12h14M5 17h14" />,
  corona: <path d="M4 18h16M4.500 15L3.500 7l5 3.500L12 5l3.500 5.500 5-3.500-1 8z" />, corazon: <path d="M12 20C5 15 3 11 4 8c1.200-3.500 6-3.500 8 0 2-3.500 6.800-3.500 8 0 1 3-1 7-8 12z" />, lapiz: <path d="M5 19l1-4L16.500 4.500l3 3L9 18z" />,
  basura: <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />, bajar: <><path d="M12 4v11M8 11.500l4 4 4-4" /><path d="M5 20h14" /></>, subir: <><path d="M12 16V5M8 8.500l4-4 4 4" /><path d="M5 20h14" /></>, candado: <><rect x="5" y="11" width="14" height="9" rx="2.500" /><path d="M8 11V8a4 4 0 018 0v3" /></>,
  qr: <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><path d="M14 14h2v2M20 14v.01M14 20h.01M18 18h2v2" /></>, fuera: <path d="M10 5H5v14h5M14 8l4 4-4 4M18 12H9" />, wifi: <path d="M3 9a13 13 0 0118 0M6.500 12.500a8 8 0 0111 0M10 16a3 3 0 014 0M12 19.500v.01" />, cambio: <path d="M7 4L4 7l3 3M4 7h13M17 14l3 3-3 3M20 17H7" />,
  barras: <path d="M5 20v-7M12 20V5M19 20V10" />, copa: <path d="M8 4h8v6a4 4 0 01-8 0zM8 6H4.500c0 3 1.500 4.500 4 4.500M16 6h3.500c0 3-1.500 4.500-4 4.500M12 14v4M8.500 20h7" />, dia: <><rect x="4" y="6" width="16" height="14" rx="3" /><path d="M4 11h16M8.500 3.500V8M15.500 3.500V8" /></>, percha: <path d="M9 4c0 2 6 2 6 0l5 3-2 4-2-1v10H8V10l-2 1-2-4z" />,
};
export const Icono = ({ n, t = 24 }: { n: keyof typeof I | string; t?: number }) => <svg className="icono" width={t} height={t} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{I[n]}</svg>;
export function BotonIcono({ n, nombre, onClick, className }: { n: string; nombre: string; onClick: () => void; className?: string }) {
  return <button type="button" className={cx('boton-icono', className)} aria-label={nombre} title={nombre} onClick={() => { sonar('toque'); vibrar(6); onClick(); }}><Icono n={n} /></button>;
}
export function Avatar({ av, animo = 'neutral', t, className, sinPiernas }: { av: Av; animo?: Animo; t?: number; className?: string; sinPiernas?: boolean }) {
  const html = useMemo(() => avatarSvg(av, animo, { sinPiernas }), [JSON.stringify(av), animo, sinPiernas]);
  return <span className={cx('avatar', className)} style={t ? { width: t } : undefined} dangerouslySetInnerHTML={{ __html: html }} />;
}
/** Nombre con marca cuando hay dos iguales, así no dependen sólo del color. */
export const Nombre = ({ j }: { j: Pick<JugadorVista, 'nombre' | 'marca' | 'avatar'> }) => <span className="nombre" style={{ '--c': hexDe(j.avatar.color) } as React.CSSProperties}>{j.nombre}{j.marca > 0 && <sup>{j.marca}</sup>}</span>;

/** Panel modal que sube desde abajo. Usa <dialog>: foco atrapado y Escape incluidos. */
export function Hoja({ titulo, cerrar, children, className }: { titulo: string; cerrar: () => void; children: ReactNode; className?: string }) {
  const r = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = r.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return <dialog ref={r} className={cx('hoja', className)} aria-label={titulo} onCancel={(e) => { e.preventDefault(); cerrar(); }} onClick={(e) => e.target === r.current && cerrar()}><div className="hoja-in"><header><h2>{titulo}</h2><BotonIcono n="cerrar" nombre="Cerrar" onClick={cerrar} /></header>{children}</div></dialog>;
}
export function Encabezado({ titulo, volver, children }: { titulo: string; volver: () => void; children?: ReactNode }) {
  return <header className="encabezado"><BotonIcono n="volver" nombre="Volver" onClick={volver} /><h1>{titulo}</h1><div className="der">{children}</div></header>;
}
export function Opciones<T extends string | number | boolean>({ nombre, valor, ops, cambiar, inactivo }: { nombre: string; valor: T; ops: { v: T; t: string }[]; cambiar: (v: T) => void; inactivo?: boolean }) {
  return <div className="opciones" role="radiogroup" aria-label={nombre}>{ops.map((o) => <button key={String(o.v)} type="button" role="radio" aria-checked={o.v === valor} disabled={inactivo} className={cx(o.v === valor && 'si')} onClick={() => { sonar('toque'); cambiar(o.v); }}>{o.t}</button>)}</div>;
}
export function Interruptor({ nombre, valor, cambiar, detalle, inactivo }: { nombre: string; valor: boolean; cambiar: (v: boolean) => void; detalle?: string; inactivo?: boolean }) {
  return <button type="button" role="switch" aria-checked={valor} disabled={inactivo} className="interruptor" onClick={() => { sonar('toque'); cambiar(!valor); }}><span><b>{nombre}</b>{detalle && <small>{detalle}</small>}</span><i /></button>;
}
/** Hora del servidor que se refresca sola. */
export function useAhora(ms = 200, activo = true) {
  const [t, set] = useState(ahora);
  useEffect(() => { if (!activo) return; set(ahora()); const i = setInterval(() => set(ahora()), ms); return () => clearInterval(i); }, [ms, activo]);
  return t;
}
/** Ajusta el alto disponible cuando aparece el teclado del celular. */
export function useTeclado() {
  useLayoutEffect(() => {
    const vv = window.visualViewport;
    let base = window.innerHeight;
    const f = () => {
      const h = vv?.height ?? window.innerHeight;
      if (window.innerHeight > base) base = window.innerHeight;
      const el = document.activeElement;
      const escribiendo = el instanceof HTMLInputElement && el.type === 'text';
      document.documentElement.style.setProperty('--alto', `${Math.round(h)}px`);
      document.documentElement.classList.toggle('teclado', escribiendo && h < Math.max(base, screen.height * 0.8) * 0.78 && matchMedia('(pointer: coarse)').matches || h < 460);
      if (vv && vv.offsetTop > 0 && escribiendo) scrollTo(0, 0);
    };
    f();
    vv?.addEventListener('resize', f); addEventListener('resize', f); document.addEventListener('focusin', f); document.addEventListener('focusout', f);
    return () => { vv?.removeEventListener('resize', f); removeEventListener('resize', f); document.removeEventListener('focusin', f); document.removeEventListener('focusout', f); document.documentElement.classList.remove('teclado'); };
  }, []);
}
export const reducido = () => document.documentElement.dataset.movimiento === 'reducido';
export const mayus = (t: string) => t.toLocaleUpperCase('es');
export const reloj = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

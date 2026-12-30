import type { ReactNode } from 'react';
import type { ModoId } from '../../../compartido/tipos.ts';
const G: Record<ModoId, [string, ReactNode]> = {
  clasico: ['#FF739D', <><circle cx="17" cy="24" r="11" /><circle cx="31" cy="24" r="11" fill="#fff" fillOpacity=".55" /></>],
  fiesta: ['#FFD76B', <><circle cx="24" cy="14" r="8" /><circle cx="14" cy="32" r="8" fillOpacity=".6" /><circle cx="34" cy="32" r="8" /></>],
  todos: ['#72F5BB', <>{[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={24 + 14 * Math.cos((i * Math.PI) / 3)} cy={24 + 14 * Math.sin((i * Math.PI) / 3)} r="5" />)}<circle cx="24" cy="24" r="4" /></>],
  parejas: ['#A98BFF', <><rect x="6" y="9" width="36" height="13" rx="6.500" /><rect x="6" y="26" width="36" height="13" rx="6.500" fillOpacity=".55" /></>],
  contrarreloj: ['#63DFFF', <><path d="M20 4h8v5h-8z" /><path fillRule="evenodd" d="M24 10a16 16 0 100 32 16 16 0 000-32zm-2.500 7h5v8l6 5-3.200 4-7.800-6.500z" /></>],
  presion: ['#FF925B', <><path d="M6 8h36l-8 9H14z" /><path d="M6 40h36l-8-9H14z" /><rect x="17" y="21" width="14" height="6" rx="3" /></>],
  pareja: ['#FF5F5F', <path d="M24 41C4 27 5 9 16 9c5 0 7 3 8 6 1-3 3-6 8-6 11 0 12 18-8 32z" />],
  categorias: ['#5B8CFF', <><rect x="7" y="7" width="15" height="15" rx="4" /><rect x="26" y="7" width="15" height="15" rx="4" fillOpacity=".55" /><rect x="7" y="26" width="15" height="15" rx="4" fillOpacity=".55" /><rect x="26" y="26" width="15" height="15" rx="4" /></>],
  visual: ['#2FCFC0', <path fillRule="evenodd" d="M10 9h28a4 4 0 014 4v22a4 4 0 01-4 4H10a4 4 0 01-4-4V13a4 4 0 014-4zm5 5a4 4 0 100 8 4 4 0 000-8zm-4 20h26l-9-13-7 9-4-4z" />],
  supervivencia: ['#BDE84F', <><path d="M14 24C5 18 6 9 11 9c2 0 3 1 3 3 0-2 1-3 3-3 5 0 6 9-3 15z" /><path d="M34 24c-9-6-8-15-3-15 2 0 3 1 3 3 0-2 1-3 3-3 5 0 6 9-3 15z" fillOpacity=".55" /><path d="M24 42c-9-6-8-15-3-15 2 0 3 1 3 3 0-2 1-3 3-3 5 0 6 9-3 15z" /></>],
  diario: ['#FFC3A1', <path fillRule="evenodd" d="M12 5h5v5h14V5h5v5h2a4 4 0 014 4v24a4 4 0 01-4 4H10a4 4 0 01-4-4V14a4 4 0 014-4h2zm-1 14v18h26V19zm13 3l2 4 4.500.6-3.200 3.200.8 4.400L24 31l-4.100 2.200.8-4.400-3.200-3.200 4.500-.6z" />],
  personalizado: ['#D9C2FF', <path d="M7 41l3-11L31 9a5 5 0 017 7L17 37z" />],
};
export const colorModo = (m: ModoId) => G[m][0];
export const Glifo = ({ m, t = 52 }: { m: ModoId; t?: number }) => <span className="glifo" style={{ background: G[m][0], width: t, height: t }}><svg viewBox="0 0 48 48" width={t * 0.68} height={t * 0.68} fill="#1D1D38" aria-hidden="true">{G[m][1]}</svg></span>;

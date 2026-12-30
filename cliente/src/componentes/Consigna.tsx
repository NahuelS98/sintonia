import { ILUSTRACIONES } from '../../../compartido/ilustraciones.ts';
import { nombreCategoria } from '../../../compartido/modos.ts';
import type { Estimulo } from '../../../compartido/tipos.ts';
import { ilustracionSvg } from '../arte/ilustraciones.ts';
import { cx, mayus } from './basicos.tsx';
import { Ondas, type FaseOnda, type Onda } from './Ondas.tsx';

/** Tamaño de letra según la palabra más larga, para que nunca se corte. */
const talla = (t: string) => { const l = Math.max(...t.split(' ').map((x) => x.length)); return l <= 7 ? 'xl' : l <= 10 ? 'l' : l <= 14 ? 'm' : 's'; };
export function Consigna({ e, ondas, fase, clave }: { e: Estimulo; ondas: Onda[]; fase: FaseOnda; clave: string }) {
  if (e.tipo === 'pregunta') return <div className="consigna pregunta" key={clave}><p className="palabra">{e.texto}</p><Ondas ondas={ondas} fase={fase} /></div>;
  const una = (t: string, k: 'a' | 'b') => e.tipo === 'ilustraciones'
    ? <div className={cx('palabra', 'dibujo', k)} dangerouslySetInnerHTML={{ __html: ilustracionSvg(t, ILUSTRACIONES[t]) }} />
    : <p className={cx('palabra', k, talla(t))}>{mayus(t)}</p>;
  return <div className={cx('consigna', e.tipo)} key={clave}>{una(e.a, 'a')}<Ondas ondas={ondas} fase={fase} />{una(e.b, 'b')}</div>;
}
export const categoriaDe = (e: Estimulo) => (e.categoria === 'general' ? '' : nombreCategoria(e.categoria));

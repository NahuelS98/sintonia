import { useMemo } from 'react';
import { usar } from '../estado.ts';
import { Avatar, Boton, BotonIcono, Icono } from '../componentes/basicos.tsx';
import { Ondas } from '../componentes/Ondas.tsx';
import { logoSvg } from '../arte/logo.ts';
import { AVATAR_BASE } from '../../../compartido/avatares.ts';
import { nivelDe, NIVELES } from '../../../compartido/progreso.ts';

const ROSA = { ...AVATAR_BASE }, CELESTE = { ...AVATAR_BASE, color: 'celeste' as const, boca: 'picara' };
export const Logo = () => { const h = useMemo(() => logoSvg({ animado: true }), []); return <div className="logo" dangerouslySetInnerHTML={{ __html: h }} />; };

export function Inicio() {
  const { ir, ajustes, setAjustes, perfil, servidor, conectado } = usar();
  const nivel = nivelDe(servidor?.stats.xp ?? 0);
  const hecho = servidor?.diario.hecho;
  return <main className="pantalla inicio">
    <div className="barra-sup"><button className="yo" onClick={() => ir('editor')}><Avatar av={perfil.avatar} t={44} sinPiernas /><span><b>{perfil.nombre || 'Tu cerebro'}</b><small>Nivel {nivel}: {NIVELES[nivel - 1].nombre}</small></span></button>
      <BotonIcono n={ajustes.silencio ? 'mudo' : 'sonido'} nombre={ajustes.silencio ? 'Activar sonido' : 'Silenciar'} onClick={() => setAjustes({ silencio: !ajustes.silencio })} /><BotonIcono n="ajustes" nombre="Configuración" onClick={() => ir('ajustes')} /></div>
    <div className="marca"><Logo /><p>¿Están en la misma frecuencia?</p></div>
    <div className="escena"><Ondas ondas={[{ color: '#FF739D', estado: 'pensando' }, { color: '#63DFFF', estado: 'pensando' }]} /><Avatar av={ROSA} className="izq" /><Avatar av={CELESTE} className="der" />{Array.from({ length: 9 }, (_, i) => <i key={i} className="mota" style={{ left: `${(i * 37 + 9) % 96}%`, top: `${(i * 53 + 7) % 90}%`, animationDelay: `${-i * 0.9}s` }} />)}</div>
    <div className="principales"><Boton grande bloque onClick={() => ir('crear')}>Crear partida</Boton><Boton grande bloque tono="celeste" onClick={() => ir('unirse')}>Unirse a partida</Boton><Boton bloque tono="noche" onClick={() => ir('ayuda')}>Cómo jugar</Boton></div>
    <nav className="accesos" aria-label="Más opciones">
      <button onClick={() => ir('editor')}><Icono n="percha" />Avatar</button><button onClick={() => ir('diario')} className={hecho || !servidor ? '' : 'nuevo'}><Icono n="dia" />Diario</button><button onClick={() => ir('estadisticas')}><Icono n="barras" />Estadísticas</button><button onClick={() => ir('logros')}><Icono n="copa" />Logros</button>
    </nav>
    {!conectado && <p className="sin-red" role="status"><Icono n="wifi" t={18} />Buscando el servidor…</p>}
  </main>;
}

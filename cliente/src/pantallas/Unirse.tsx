import { useEffect, useState } from 'react';
import { colorDistinto, COLORES } from '../../../compartido/avatares.ts';
import { FICHAS } from '../../../compartido/modos.ts';
import { limpiarNombre } from '../../../compartido/texto.ts';
import type { ModoId } from '../../../compartido/tipos.ts';
import { entrarSala, pedir, usar } from '../estado.ts';
import { Avatar, Boton, Encabezado } from '../componentes/basicos.tsx';
import { CampoNombre } from './Crear.tsx';

interface Info { nombre: string; modo: ModoId; jugadores: number; max: number; colores: string[]; vuelve: boolean }
export function Unirse() {
  const { volver, perfil, setPerfil, codigoInicial, conectado, ir } = usar();
  const [codigo, setCodigo] = useState(codigoInicial);
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    setInfo(null); setError('');
    if (codigo.length !== 6 || !conectado) return;
    let vivo = true;
    void pedir<Info>('consultar', { codigo, perfil: perfil.id }).then((r) => {
      if (!vivo) return;
      if (!r.ok) return setError(r.error);
      if (r.vuelve) return void entrarSala(codigo);
      setInfo(r);
      if (r.colores.includes(perfil.avatar.color)) setPerfil({ avatar: { ...perfil.avatar, color: colorDistinto(r.colores) } });
    });
    return () => { vivo = false; };
  }, [codigo, conectado]);
  const entrar = async () => { setOcupado(true); const r = await entrarSala(codigo); setOcupado(false); if (!r.ok) setError(r.error); };
  return <main className="pantalla con-pie"><Encabezado titulo="Unirse" volver={volver} />
    <label className="campo codigo">Código de la sala<input type="text" value={codigo} maxLength={6} inputMode="text" autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} placeholder="ABC234" autoFocus={!codigoInicial} aria-describedby="codigo-estado" aria-invalid={!!error} onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} /></label>
    <p id="codigo-estado" role="status" className={error ? 'mal' : 'nota'}>{error || (info ? `${info.nombre}. ${FICHAS[info.modo].nombre}, ${info.jugadores} de ${info.max} adentro.` : codigo.length === 6 ? (conectado ? 'Buscando la sala…' : 'Sin conexión con el servidor. Reintentando…') : 'Está en la pantalla de quien creó la partida.')}</p>
    {info && <section className="entrada">
      <button className="cambiar-av" onClick={() => { usar.setState({ codigoInicial: codigo }); ir('editor'); }}><Avatar av={perfil.avatar} t={150} /><span className="enlace">Personalizar</span></button>
      <CampoNombre valor={perfil.nombre} cambiar={(nombre) => setPerfil({ nombre })} foco={!perfil.nombre} />
      <fieldset><legend>Color</legend><div className="colores">{COLORES.map((c) => { const t = info.colores.includes(c.id); return <button key={c.id} type="button" style={{ '--c': c.hex } as React.CSSProperties} disabled={t} aria-label={c.nombre + (t ? ', en uso' : '')} aria-pressed={perfil.avatar.color === c.id} onClick={() => setPerfil({ avatar: { ...perfil.avatar, color: c.id } })} />; })}</div></fieldset>
      <footer className="pie"><Boton grande bloque tono="celeste" disabled={!limpiarNombre(perfil.nombre) || ocupado} onClick={entrar}>{limpiarNombre(perfil.nombre) ? 'Entrar' : 'Falta tu nombre'}</Boton></footer>
    </section>}
  </main>;
}

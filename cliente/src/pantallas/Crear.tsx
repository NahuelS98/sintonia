import { useState } from 'react';
import { CONFIG_BASE, FICHAS, MODOS, sanearConfig } from '../../../compartido/modos.ts';
import { limpiarNombre } from '../../../compartido/texto.ts';
import type { Config, ConjuntoPropio, ModoId } from '../../../compartido/tipos.ts';
import { crearSala, usar } from '../estado.ts';
import { Boton, Encabezado } from '../componentes/basicos.tsx';
import { Glifo } from '../componentes/Glifo.tsx';
import { Ajuste } from '../componentes/Ajuste.tsx';

export const jugadoresDe = (m: ModoId) => { const f = FICHAS[m]; return f.min === f.max ? `${f.min} jugadores` : `${f.min} a ${f.max} jugadores`; };
export function ListaModos({ elegir, actual, cantidad = 0 }: { elegir: (m: ModoId) => void; actual?: ModoId; cantidad?: number }) {
  return <ul className="modos">{MODOS.map((m) => <li key={m.id}><button type="button" className={m.id === actual ? 'si' : ''} disabled={cantidad > m.max} onClick={() => elegir(m.id)}><Glifo m={m.id} /><span><b>{m.nombre}</b><small>{m.lema}</small></span><em>{m.min === m.max ? m.min : `${m.min} a ${m.max}`}</em></button></li>)}</ul>;
}
export const configDe = (m: ModoId): Config => sanearConfig({ ...CONFIG_BASE, ...FICHAS[m].base, modo: m });

export function CampoNombre({ valor, cambiar, foco }: { valor: string; cambiar: (v: string) => void; foco?: boolean }) {
  return <label className="campo">Tu nombre<input type="text" value={valor} maxLength={16} autoFocus={foco} autoComplete="off" spellCheck={false} placeholder="Ej.: Sofía" onChange={(e) => cambiar(e.target.value)} /></label>;
}
export function Crear() {
  const { volver, perfil, setPerfil, conjuntos, modoInicial, conectado } = usar();
  const [c, setC] = useState<Config | null>(modoInicial ? configDe(modoInicial as ModoId) : null);
  const [conj, setConj] = useState<ConjuntoPropio | null>(conjuntos[0] ?? null);
  const [sala, setSala] = useState('');
  const [ocupado, setOcupado] = useState(false);
  if (!c) return <main className="pantalla"><Encabezado titulo="¿A qué jugamos?" volver={volver} /><ListaModos elegir={(m) => { setC(configDe(m)); scrollTo(0, 0); }} /></main>;
  const f = FICHAS[c.modo], ok = !!limpiarNombre(perfil.nombre) && (c.modo !== 'personalizado' || !!conj);
  return <main className="pantalla con-pie"><Encabezado titulo={f.nombre} volver={() => { usar.setState({ modoInicial: null }); setC(null); }} />
    <div className="ficha-modo"><Glifo m={c.modo} t={72} /><div><p>{f.lema}</p><small>{jugadoresDe(c.modo)}</small></div></div>
    <CampoNombre valor={perfil.nombre} cambiar={(nombre) => setPerfil({ nombre })} />
    <Ajuste c={c} cambiar={(p) => setC(sanearConfig({ ...c, ...p }))} conjunto={conj?.id} elegirConjunto={setConj} />
    <label className="campo">Nombre de la sala (opcional)<input type="text" value={sala} maxLength={24} autoComplete="off" placeholder={perfil.nombre ? `Sala de ${perfil.nombre}` : 'Juntada del viernes'} onChange={(e) => setSala(e.target.value)} /></label>
    <footer className="pie"><Boton grande bloque disabled={!ok || ocupado || !conectado} onClick={async () => { setOcupado(true); await crearSala(sala, c, c.modo === 'personalizado' ? conj : null); setOcupado(false); }}>{!limpiarNombre(perfil.nombre) ? 'Falta tu nombre' : !ok ? 'Falta elegir un conjunto' : ocupado ? 'Creando…' : 'Crear sala'}</Boton></footer>
  </main>;
}

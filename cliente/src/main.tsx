import '@fontsource-variable/fredoka';
import '@fontsource-variable/nunito';
import './estilos.css';
import { Component, useEffect, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { LOGROS } from '../../compartido/progreso.ts';
import { usar } from './estado.ts';
import { sonar } from './sonido.ts';
import { Boton, Icono } from './componentes/basicos.tsx';
import { Inicio } from './pantallas/Inicio.tsx';
import { Crear } from './pantallas/Crear.tsx';
import { Unirse } from './pantallas/Unirse.tsx';
import { SalaEspera } from './pantallas/Sala.tsx';
import { CuentaInicial, Juego } from './pantallas/Juego.tsx';
import { Resultados } from './pantallas/Resultados.tsx';
import { Diario, Editor, Estadisticas, Logros } from './pantallas/Perfil.tsx';
import { Ajustes, Ayuda, Conjuntos } from './pantallas/Varios.tsx';

const SECUNDARIAS = { editor: Editor, estadisticas: Estadisticas, logros: Logros, diario: Diario, ayuda: Ayuda, ajustes: Ajustes, conjuntos: Conjuntos };
function Sala() {
  const { sala: s, visto, recuperando } = usar();
  if (!s) return <main className="pantalla cuenta"><p>{recuperando ? 'Recuperando tu lugar…' : 'Entrando…'}</p></main>;
  if (s.fase === 'COUNTDOWN') return <CuentaInicial s={s} />;
  if (s.juego) return <Juego s={s} j={s.juego} />;
  if (s.resultado && ((s.fase === 'GAME_FINISHED' && visto !== s.resultado.id) || (s.fase === 'LOBBY' && visto === 'parcial'))) return <Resultados key={s.resultado.id} s={s} r={s.resultado} />;
  return <SalaEspera s={s} />;
}
function App() {
  const { pantalla, sala, conectado, aviso, logros, ajustes } = usar();
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const f = () => { document.documentElement.dataset.movimiento = ajustes.movimiento === 'reducido' || mq.matches ? 'reducido' : 'completo'; document.documentElement.dataset.contraste = ajustes.contraste || matchMedia('(prefers-contrast: more)').matches ? 'alto' : 'normal'; };
    f(); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f);
  }, [ajustes]);
  // El botón Atrás del celular navega dentro del juego en lugar de abandonarlo.
  useEffect(() => { history.pushState(null, ''); const f = () => { history.pushState(null, ''); const s = usar.getState(); if (s.pantalla !== 'inicio' && s.pantalla !== 'sala') s.volver(); }; addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, []);
  // Si empieza la partida mientras alguien está en otra pantalla, se la trae de vuelta.
  const jugando = !!sala && (!!sala.juego || sala.fase === 'COUNTDOWN');
  useEffect(() => { if (jugando && pantalla !== 'sala') usar.setState({ pantalla: 'sala', pila: [] }); }, [jugando]);
  // La pantalla no se apaga durante la partida, si el navegador lo permite.
  useEffect(() => { if (!jugando) return; let w: { release(): Promise<void> } | null = null, vivo = true; const p = () => { if (!document.hidden) navigator.wakeLock?.request('screen').then((x) => { if (vivo) w = x; else void x.release(); }).catch(() => {}); }; p(); document.addEventListener('visibilitychange', p); return () => { vivo = false; document.removeEventListener('visibilitychange', p); void w?.release().catch(() => {}); }; }, [jugando]);
  const logro = logros[0] && LOGROS.find((l) => l.id === logros[0]);
  useEffect(() => { if (!logro) return; sonar('coincidencia'); const t = setTimeout(() => usar.setState((s) => ({ logros: s.logros.slice(1) })), 3200); return () => clearTimeout(t); }, [logros]);
  const X = SECUNDARIAS[pantalla as keyof typeof SECUNDARIAS];
  return <><div className="cielo" aria-hidden="true" />{X ? <X /> : pantalla === 'crear' ? <Crear /> : pantalla === 'unirse' ? <Unirse /> : pantalla === 'sala' ? <Sala /> : <Inicio />}
    {pantalla === 'sala' && !conectado && <div className="franja" role="alert"><p><Icono n="wifi" t={20} /> Se cortó la conexión. Reconectando…</p></div>}
    {aviso && <div key={aviso.n} className={`aviso ${aviso.tono}`} role="status">{aviso.texto}</div>}
    {logro && <div key={logro.id} className="aviso logro-n" role="status"><Icono n="copa" /><span><b>{logro.nombre}</b>{logro.detalle}</span></div>}</>;
}
class Red extends Component<{ children: ReactNode }, { mal: boolean }> {
  state = { mal: false };
  static getDerivedStateFromError() { return { mal: true }; }
  componentDidCatch(e: unknown) { console.error(e); }
  render() { return this.state.mal ? <main className="pantalla cuenta"><h1>Se cruzaron las señales</h1><p>La pantalla falló, pero tu lugar en la sala sigue guardado.</p><Boton onClick={() => location.reload()}>Volver a cargar</Boton></main> : this.props.children; }
}
createRoot(document.getElementById('raiz')!).render(<Red><App /></Red>);

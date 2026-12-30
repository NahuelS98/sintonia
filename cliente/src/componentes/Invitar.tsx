import { useEffect, useState } from 'react';
import { toString as qrSvg } from 'qrcode';
import { usar } from '../estado.ts';
import { sufijoJugador } from '../local.ts';
import { Boton, Hoja, Icono } from './basicos.tsx';

let base: Promise<string> | null = null;
/** En localhost el enlace no serviría en un celular: se usa la dirección de la red local. */
export const direccion = () => (base ??= (async () => {
  if (!['localhost', '127.0.0.1'].includes(location.hostname)) return location.origin + location.pathname.replace(/\/(index\.html)?$/, '');
  try { const { ip } = await (await fetch('/api/red')).json(); return ip ? `${location.protocol}//${ip}${location.port ? ':' + location.port : ''}` : location.origin; } catch { return location.origin; }
})());
export async function copiar(t: string) {
  try { await navigator.clipboard.writeText(t); }
  catch { const a = document.createElement('textarea'); a.value = t; (document.querySelector('dialog[open]') ?? document.body).append(a); a.select(); document.execCommand('copy'); a.remove(); }
}
export function Invitar({ codigo, cerrar }: { codigo: string; cerrar: () => void }) {
  const [url, setUrl] = useState(''), [qr, setQr] = useState('');
  const avisar = usar((s) => s.avisar);
  const [dicho, setDicho] = useState('');
  useEffect(() => { void direccion().then(async (b) => { const u = `${b}/?sala=${codigo}`; setUrl(u); setQr(await qrSvg(u, { type: 'svg', margin: 1, color: { dark: '#15152B', light: '#F9F8FF' } })); }); }, [codigo]);
  const texto = `Jugá conmigo a SINTONÍA. Código ${codigo}`;
  return <Hoja titulo="Invitar" cerrar={cerrar}><div className="invitar">
    <div className="qr" role="img" aria-label="Código QR para entrar a la sala" dangerouslySetInnerHTML={{ __html: qr }} />
    <p className="cod-grande" aria-label={`Código ${[...codigo].join(' ')}`}>{codigo}</p>
    <Boton bloque tono="celeste" onClick={() => { void copiar(url); setDicho('Enlace copiado'); }}><Icono n="copiar" />{dicho || 'Copiar enlace'}</Boton>
    <Boton bloque tono="violeta" onClick={async () => { try { if (navigator.share) await navigator.share({ title: 'SINTONÍA', text: texto, url }); else { await copiar(`${texto}\n${url}`); setDicho('Invitación copiada'); } } catch (e) { if ((e as Error).name !== 'AbortError') avisar('No se pudo compartir. Copiá el enlace.'); } }}><Icono n="compartir" />Compartir</Boton>
    <small className="url">{url}{sufijoJugador && ' (en este navegador, sumá &jugador=3 para otro perfil)'}</small></div></Hoja>;
}

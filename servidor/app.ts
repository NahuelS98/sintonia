import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server, type Socket } from 'socket.io';
import { abrirAlmacen, type Almacen } from './almacen.ts';
import { Registro } from './estadisticas.ts';
import type { Tiempos } from './partida.ts';
import type { R, Sala } from './sala.ts';
import { codigoValido, Salas } from './salas.ts';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };

function estatico(req: IncomingMessage, res: ServerResponse) {
  let ruta: string;
  try { ruta = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])); } catch { res.writeHead(400).end(); return; }
  let f = join(DIST, ruta);
  if (!f.startsWith(DIST.endsWith(sep) ? DIST : DIST + sep) || !existsSync(f) || !statSync(f).isFile()) {
    if (extname(ruta)) { res.writeHead(404).end(); return; }
    f = join(DIST, 'index.html');
  }
  if (!existsSync(f)) { res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' }).end('Falta compilar el cliente: corré "npm run build", o usá "npm run dev".'); return; }
  res.writeHead(200, { 'content-type': MIME[extname(f)] ?? 'application/octet-stream', 'x-content-type-options': 'nosniff', 'cache-control': f.includes(`${sep}assets${sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache' });
  createReadStream(f).pipe(res);
}
const redLocal = () => Object.values(networkInterfaces()).flat().find((i) => i && i.family === 'IPv4' && !i.internal)?.address ?? null;

export interface Opciones { puerto?: number; base?: string; almacen?: Almacen; tiempos?: Tiempos }

export async function crearServidor(op: Opciones = {}) {
  const almacen = op.almacen ?? (await abrirAlmacen(op.base ?? ':memoria:'));
  const registro = new Registro(almacen);
  const http = createServer((req, res) => {
    if (req.url?.startsWith('/api/red')) { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ip: redLocal() })); return; }
    if (req.url?.startsWith('/api/salud')) { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: true, salas: salas.cantidad })); return; }
    estatico(req, res);
  });
  const io = new Server(http, { maxHttpBufferSize: 400_000, pingInterval: 10_000, pingTimeout: 8_000 });
  const enchufes = new Map<string, Socket>(); // jugador -> conexión
  const salas = new Salas({
    registro, tiempos: op.tiempos,
    emitir: (s: Sala) => { for (const m of s.miembros) if (m.conectado) enchufes.get(m.id)?.emit('sala', s.verComo(m.id)); },
    logros: (id, l) => enchufes.get(id)?.emit('logros', l),
  });

  io.on('connection', (socket) => {
    let sala: Sala | null = null, yo = '';
    // Cubo de fichas: 30 mensajes de golpe, 12 por segundo sostenidos.
    let fichas = 30, visto = Date.now();
    const permitido = () => { const t = Date.now(); fichas = Math.min(30, fichas + ((t - visto) / 1000) * 12); visto = t; return fichas-- >= 1; };

    const asociar = (s: Sala, id: string) => {
      soltar(false);
      const viejo = enchufes.get(id);
      sala = s; yo = id;
      enchufes.set(id, socket);
      if (viejo && viejo !== socket) { viejo.emit('reemplazada'); viejo.disconnect(true); }
    };
    const soltar = (definitivo: boolean) => {
      if (!sala || enchufes.get(yo) !== socket) { sala = null; return; }
      const s = sala, id = yo;
      enchufes.delete(id); sala = null;
      if (definitivo) s.sacar(id); else s.desconectar(id);
    };
    const buscar = (codigo: unknown) => {
      if (!codigoValido(codigo)) return { ok: false as const, error: 'El código tiene seis letras o números. Revisalo.', motivo: 'codigo' };
      const s = salas.buscar(codigo);
      return s ?? { ok: false as const, error: 'No hay ninguna sala con ese código.', motivo: 'inexistente' };
    };
    /** Registra un evento con respuesta: valida ritmo, atrapa errores y contesta siempre. */
    const al = (ev: string, fn: (d: Record<string, unknown>) => R<object> | void) =>
      socket.on(ev, (d: unknown, cb?: unknown) => {
        const responder = typeof cb === 'function' ? (cb as (x: unknown) => void) : () => {};
        if (!permitido()) return responder({ ok: false, error: 'Vas muy rápido. Esperá un segundo.' });
        try { responder(fn(d && typeof d === 'object' ? (d as Record<string, unknown>) : {}) ?? { ok: true }); }
        catch (e) { console.error(`Error en "${ev}"`, e); responder({ ok: false, error: 'Algo falló en el servidor. Probá de nuevo.' }); }
      });
    const enSala = (ev: string, fn: (s: Sala, d: Record<string, unknown>) => R<object> | void) =>
      al(ev, (d) => {
        if (!sala || enchufes.get(yo) !== socket || !sala.de(yo)) return { ok: false, error: 'Ya no estás en esa sala.', motivo: 'fuera' };
        sala.ultimoUso = Date.now();
        return fn(sala, d);
      });
    const enPartida = (ev: string, fn: (p: NonNullable<Sala['partida']>, d: Record<string, unknown>) => R<object> | void) =>
      enSala(ev, (s, d) => (s.partida ? fn(s.partida, d) : { ok: false, error: 'La partida ya terminó.' }));

    al('crear', (d) => {
      const s = salas.crear(d.nombre, d.config);
      if (!s) return { ok: false, error: 'El servidor está lleno. Probá en unos minutos.' };
      const r = s.entrar((d.perfil ?? {}) as object);
      if (!r.ok) { salas.borrar(s.codigo); return r; }
      if (!s.nombre) s.nombre = `Sala de ${s.miembros[0].nombre}`.slice(0, 24);
      if (d.conjunto) s.configurar(r.id, s.config, d.conjunto);
      asociar(s, r.id);
      return { ...r, codigo: s.codigo };
    });
    al('consultar', (d) => {
      const s = buscar(d.codigo);
      if ('error' in s) return s;
      const mio = s.miembros.find((m) => m.perfil && m.perfil === d.perfil && !m.conectado);
      if (!mio && s.enPartida) return { ok: false, error: 'La partida ya comenzó. Esperá a que termine para entrar.', motivo: 'comenzada' };
      if (!mio && s.miembros.length >= s.config.maxJugadores) return { ok: false, error: 'La sala está completa.', motivo: 'completa' };
      return { ok: true, nombre: s.nombre, modo: s.config.modo, jugadores: s.miembros.length, max: s.config.maxJugadores, colores: s.miembros.map((m) => m.avatar.color), vuelve: !!mio };
    });
    al('entrar', (d) => {
      const s = buscar(d.codigo);
      if ('error' in s) return s;
      const r = s.entrar((d.perfil ?? {}) as object);
      if (r.ok) { asociar(s, r.id); s.cambio(); return { ...r, codigo: s.codigo }; }
      return r;
    });
    al('reconectar', (d) => {
      const s = salas.buscar(d.codigo);
      const m = s?.miembros.find((x) => x.llave === d.llave);
      if (!s || !m) return { ok: false, error: 'Tu lugar en esa sala ya se liberó.', motivo: 'fuera' };
      asociar(s, m.id);
      s.volver(m.id);
      return { ok: true };
    });
    al('perfil', (d) => ({ ok: true, ...(typeof d.id === 'string' && /^[\w-]{16,64}$/.test(d.id) ? registro.vista(d.id) : {}) }));

    enSala('cambiarPerfil', (s, d) => s.perfil(yo, d));
    enSala('configurar', (s, d) => s.configurar(yo, d.config, d.conjunto, d.nombre));
    enSala('listo', (s, d) => s.listo(yo, d.si === true));
    enSala('iniciar', (s) => s.iniciar(yo));
    enSala('revancha', (s) => s.revancha(yo));
    enSala('aLobby', (s) => s.aLobby(yo));
    enSala('expulsar', (s, d) => {
      const x = enchufes.get(String(d.jugador));
      const r = s.expulsar(yo, d.jugador);
      if (r.ok && x) { enchufes.delete(String(d.jugador)); x.emit('expulsado'); }
      return r;
    });
    enSala('intercambiar', (s, d) => s.intercambiar(yo, d.a, d.b));
    enSala('continuarSin', (s, d) => s.continuarSin(yo, d.jugador));
    enSala('terminar', (s) => s.terminar(yo));
    enSala('salir', () => { soltar(true); });

    enPartida('responder', (p, d) => p.responder(yo, d.ronda, d.texto));
    enPartida('escribe', (p, d) => p.escribe(yo, d.si === true));
    enPartida('continuar', (p) => p.continuar(yo));
    enPartida('equivaler', (p, d) => p.equivaler(yo, d.acepta === true));
    enPartida('saltar', (p) => p.saltar(yo));

    socket.on('disconnect', () => soltar(false));
  });

  const barrido = setInterval(() => salas.barrer(), 10 * 60 * 1000);
  await new Promise<void>((ok, mal) => { http.once('error', mal); http.listen(op.puerto ?? 0, ok); });
  const puerto = (http.address() as { port: number }).port;
  return {
    puerto, salas, registro, ip: redLocal(),
    cerrar: async () => { clearInterval(barrido); salas.cerrar(); await io.close(); almacen.cerrar(); },
  };
}

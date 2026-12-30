import { manejar, type BaseDatos, type DocSala, type Entorno } from '../servidor/nube.ts';

declare const Deno: { env: { get(n: string): string | undefined }; serve(f: (r: Request) => Promise<Response>): void };
const URL_ = Deno.env.get('SUPABASE_URL')!;
const secretas = Deno.env.get('SUPABASE_SECRET_KEYS');
const CLAVE = (secretas && (JSON.parse(secretas) as Record<string, string>).default) || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const cab = { apikey: CLAVE, 'content-type': 'application/json', ...(CLAVE.startsWith('ey') ? { authorization: `Bearer ${CLAVE}` } : {}) };

async function rest(ruta: string, init: RequestInit = {}) {
  const r = await fetch(`${URL_}/rest/v1/${ruta}`, { ...init, headers: { ...cab, ...(init.headers as Record<string, string>) } });
  if (!r.ok && r.status !== 409) throw new Error(`Base de datos ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return r;
}
const e = encodeURIComponent;
const bd: BaseDatos = {
  async leer(c) { const l = await (await rest(`salas?codigo=eq.${e(c)}&select=version,doc`)).json(); return l[0] ? { version: l[0].version, doc: l[0].doc as DocSala } : null; },
  async crear(codigo, doc) {
    // Aprovecha para sacar las salas abandonadas hace más de un día.
    await rest(`salas?actualizada=lt.${e(new Date(Date.now() - 864e5).toISOString())}`, { method: 'DELETE' });
    return (await rest('salas', { method: 'POST', body: JSON.stringify({ codigo, doc }) })).status === 201;
  },
  async guardar(c, v, doc) { const l = await (await rest(`salas?codigo=eq.${e(c)}&version=eq.${v}&select=version`, { method: 'PATCH', headers: { prefer: 'return=representation' }, body: JSON.stringify({ doc, version: v + 1, actualizada: new Date().toISOString() }) })).json(); return l.length === 1; },
  async borrar(c, v) { const l = await (await rest(`salas?codigo=eq.${e(c)}&version=eq.${v}&select=version`, { method: 'DELETE', headers: { prefer: 'return=representation' } })).json(); return l.length === 1; },
  async leerDocs(claves) {
    const exactas = claves.filter((k) => !k.endsWith('*')), r: Record<string, unknown> = {};
    const pedidos = claves.filter((k) => k.endsWith('*')).map((k) => `clave=gte.${e(k.slice(0, -1))}&clave=lt.${e(k.slice(0, -1) + '\uffff')}`);
    for (let i = 0; i < exactas.length; i += 40) pedidos.push(`clave=in.(${exactas.slice(i, i + 40).map((k) => e(`"${k}"`)).join(',')})`);
    for (const l of await Promise.all(pedidos.map(async (q) => (await rest(`docs?${q}&select=clave,dato`)).json()))) for (const f of l) r[f.clave] = f.dato;
    return r;
  },
  async guardarDocs(docs) { const l = Object.entries(docs).map(([clave, dato]) => ({ clave, dato })); if (l.length) await rest('docs', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates' }, body: JSON.stringify(l) }); },
};
const LIMITE = 200_000;
const en: Entorno = {
  bd,
  async difundir(ms) {
    if (!ms.length) return;
    // Si un estado pesa demasiado para el canal, se avisa y cada uno lo pide.
    const messages = ms.map((m) => ({ topic: m.canal, event: 'v', payload: JSON.stringify(m.dato).length > LIMITE ? { pedir: true } : m.dato, private: false }));
    const r = await fetch(`${URL_}/realtime/v1/api/broadcast`, { method: 'POST', headers: cab, body: JSON.stringify({ messages }) });
    if (!r.ok) console.error('No se pudo difundir', r.status, (await r.text()).slice(0, 200));
  },
};
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, apikey, authorization, x-region', 'access-control-max-age': '86400' };
Deno.serve(async (q) => {
  if (q.method === 'OPTIONS') return new Response(null, { headers: CORS });
  const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...CORS, 'content-type': 'application/json' } });
  if (q.method !== 'POST') return json({ ok: true });
  try {
    const t = await q.text();
    if (t.length > 400_000) return json({ r: { ok: false, error: 'Es demasiada información junta.' } });
    let p: unknown; try { p = JSON.parse(t); } catch { return json({ r: { ok: false, error: 'Pedido inválido.' } }, 400); }
    return json(await manejar((p && typeof p === 'object' ? p : {}) as object, en));
  } catch (x) { console.error(x); return json({ r: { ok: false, error: 'Algo falló en el servidor. Probá de nuevo.' } }); }
});

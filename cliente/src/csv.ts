import { limpiar, normalizar } from '../../compartido/texto.ts';
import type { ConjuntoPropio } from '../../compartido/tipos.ts';

/** Lee CSV con comillas y separador coma o punto y coma. */
export function filas(texto: string): string[][] {
  const t = texto.replace(/^\ufeff/, ''), primera = t.split(/\r?\n/, 1)[0];
  const sep = (primera.match(/;/g)?.length ?? 0) > (primera.match(/,/g)?.length ?? 0) ? ';' : ',';
  const r: string[][] = []; let fila: string[] = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; }
    else if (x === '"') q = true;
    else if (x === sep) { fila.push(c); c = ''; }
    else if (x === '\n' || x === '\r') { if (x === '\r' && t[i + 1] === '\n') i++; fila.push(c); r.push(fila); fila = []; c = ''; }
    else c += x;
  }
  if (c || fila.length) { fila.push(c); r.push(fila); }
  return r.map((f) => f.map((x) => limpiar(x.replace(/\p{Cc}/gu, ' ')))).filter((f) => f.some(Boolean));
}
/** Columnas: tipo, texto_a, texto_b, categoria. Tipo: palabra, par, pregunta o prohibida. */
export function deCsv(texto: string) {
  const r = { palabras: [] as string[], pares: [] as ConjuntoPropio['pares'], preguntas: [] as ConjuntoPropio['preguntas'], prohibidas: [] as string[], total: 0, malas: 0 };
  const l = filas(texto); if (l[0] && normalizar(l[0][0]) === 'tipo') l.shift();
  for (const [tipo = '', a = '', b = '', cat = ''] of l) {
    const categoria = cat.slice(0, 24) || undefined, x = [...a].slice(0, 24).join(''), y = [...b].slice(0, 24).join('');
    let ok = !!a;
    switch (normalizar(tipo)) {
      case 'palabra': if (ok) r.palabras.push(x); break;
      case 'par': ok = !!x && !!y && normalizar(x) !== normalizar(y); if (ok) r.pares.push({ a: x, b: y, categoria }); break;
      case 'pregunta': if (ok) r.preguntas.push({ texto: [...a].slice(0, 120).join(''), categoria }); break;
      case 'prohibida': if (ok) r.prohibidas.push(x); break;
      default: ok = false;
    }
    if (ok) r.total++; else r.malas++;
  }
  return r;
}
export function aCsv(c: ConjuntoPropio) {
  const e = (t = '') => (/[",;\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t);
  return [['tipo', 'texto_a', 'texto_b', 'categoria'], ...c.pares.map((p) => ['par', p.a, p.b, p.categoria]), ...c.palabras.map((p) => ['palabra', p]), ...c.preguntas.map((p) => ['pregunta', p.texto, '', p.categoria]), ...c.prohibidas.map((p) => ['prohibida', p])].map((f) => [0, 1, 2, 3].map((i) => e(f[i])).join(',')).join('\r\n') + '\r\n';
}

// Compila datos/fuente/*.txt a los JSON que usa el servidor y valida el contenido.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('../datos/', import.meta.url));
const clave = (s) => s.normalize('NFC').toLowerCase().replace(/ñ/g, '\u0001').normalize('NFD').replace(/\p{M}/gu, '').replace(/\u0001/g, 'ñ').replace(/\s+/g, ' ').trim();
const slug = (s) => clave(s).replace(/ñ/g, 'nh').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const DIF = ['facil', 'media', 'dificil'];
const avisos = [], errores = [];
function* lineas(archivo) {
  let categoria = 'general';
  const filas = readFileSync(dir + 'fuente/' + archivo, 'utf8').split(/\r?\n/);
  for (let i = 0; i < filas.length; i++) {
    const l = filas[i].trim();
    if (!l || l.startsWith('#')) continue;
    const m = l.match(/^\[(.+)\]$/);
    if (m) { categoria = m[1]; continue; }
    yield { categoria, l, donde: `${archivo}:${i + 1}` };
  }
}
const base = (categoria, dificultad, etiquetas) => ({ categoria, dificultad, etiquetas, idioma: 'es', variante: 'rioplatense', activo: true });
function items(archivo) {
  const r = [];
  for (const { categoria, l, donde } of lineas(archivo)) {
    const m = l.match(/^(\w+):\s*(.+)$/);
    if (!m || !DIF.includes(m[1])) { errores.push(`${donde}: falta "facil:", "media:" o "dificil:"`); continue; }
    for (const t of m[2].split(',')) if (t.trim()) r.push({ categoria, dificultad: m[1], texto: t.trim(), donde });
  }
  return r;
}
const vistas = new Set(), palabras = [];
for (const { categoria, dificultad, texto, donde } of items('palabras.txt')) {
  const k = clave(texto);
  if (vistas.has(k)) { avisos.push(`${donde}: "${texto}" repetida, se ignora`); continue; }
  if (texto.length > 24) errores.push(`${donde}: "${texto}" supera 24 caracteres`);
  vistas.add(k);
  palabras.push({ id: `p-${slug(texto)}`, texto, ...base(categoria, dificultad, [categoria, ...(texto.includes(' ') ? ['compuesta'] : []), ...(/^\p{Lu}/u.test(texto) ? ['nombre-propio'] : [])]) });
}
const vistos = new Set(), pares = [];
for (const { categoria, dificultad, texto, donde } of items('pares.txt')) {
  const [a, b, x] = texto.split('+').map((s) => s.trim());
  if (!a || !b || x) { errores.push(`${donde}: par mal escrito "${texto}"`); continue; }
  if (clave(a) === clave(b)) { errores.push(`${donde}: par con palabras iguales "${texto}"`); continue; }
  const k = [clave(a), clave(b)].sort().join('|');
  if (vistos.has(k)) { avisos.push(`${donde}: par "${texto}" repetido (o invertido), se ignora`); continue; }
  vistos.add(k);
  pares.push({ id: `d-${slug(a)}--${slug(b)}`, a, b, ...base(categoria, dificultad, [categoria]) });
}
function preguntas(archivo, pref) {
  const r = [], v = new Set();
  for (const { categoria, l, donde } of lineas(archivo)) {
    const k = clave(l);
    if (v.has(k)) { avisos.push(`${donde}: pregunta repetida, se ignora`); continue; }
    v.add(k);
    r.push({ id: `${pref}-${slug(l).slice(0, 60)}`, texto: l, ...base(categoria, 'facil', [categoria]) });
  }
  return r;
}
const pareja = preguntas('preguntas_pareja.txt', 'q'), grupo = preguntas('preguntas_grupo.txt', 'g');
// Equivalencias singular/plural: se generan por las reglas regulares del español para
// los sustantivos simples del banco; los que figuran en la lista de excepciones no.
const sinPlural = new Set(readFileSync(dir + 'fuente/sin_plural.txt', 'utf8').split(/[\s,]+/).filter(Boolean).map(clave));
const plural = {};
for (const p of palabras) {
  const t = p.texto.toLowerCase();
  if (/\s/.test(t) || /^\p{Lu}/u.test(p.texto) || sinPlural.has(clave(t))) continue;
  const k = clave(t);
  let pl;
  if (/[áéíóú]?[aeiou]$/.test(k)) pl = k + 's';
  else if (/z$/.test(k)) pl = k.slice(0, -1) + 'ces';
  else if (/[dlrnj]$/.test(k)) pl = k + 'es';
  else if (/[áéíóú]s$/.test(t)) pl = k + 'es';
  else continue;
  if (!vistas.has(pl)) plural[pl] = k;
}
for (const [arr, n] of [[palabras, 'palabras'], [pares, 'pares'], [pareja, 'pareja'], [grupo, 'grupo']]) {
  const ids = new Set();
  for (const x of arr) { let id = x.id, i = 2; while (ids.has(id)) id = `${x.id}-${i++}`; x.id = id; ids.add(id); }
}
const guardar = (n, d) => writeFileSync(dir + n, '[\n' + d.map((x) => JSON.stringify(x)).join(',\n') + '\n]\n');
if (process.argv.includes('-v')) avisos.forEach((a) => console.log('aviso  ' + a));
if (errores.length) { errores.forEach((e) => console.error('ERROR  ' + e)); process.exit(1); }
guardar('palabras.json', palabras); guardar('pares.json', pares);
guardar('preguntas_pareja.json', pareja); guardar('preguntas_grupo.json', grupo);
writeFileSync(dir + 'plurales.json', JSON.stringify(plural, null, 1) + '\n');
console.log(`${palabras.length} palabras, ${pares.length} pares, ${pareja.length} preguntas de pareja, ${grupo.length} grupales, ${Object.keys(plural).length} plurales, ${avisos.length} repetidos ignorados (-v para verlos)`);

// Compila datos/fuente/*.txt a los JSON que usa el servidor y valida el contenido.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { compilar } from '../servidor/compilar.ts';
const dir = fileURLToPath(new URL('../datos/', import.meta.url));
const r = compilar(Object.fromEntries(readdirSync(dir + 'fuente').map((f) => [f, readFileSync(dir + 'fuente/' + f, 'utf8')])));
if (process.argv.includes('-v')) r.avisos.forEach((a) => console.log('aviso  ' + a));
if (r.errores.length) { r.errores.forEach((e) => console.error('ERROR  ' + e)); process.exit(1); }
const guardar = (n: string, d: unknown[]) => writeFileSync(dir + n, '[\n' + d.map((x) => JSON.stringify(x)).join(',\n') + '\n]\n');
guardar('palabras.json', r.palabras); guardar('pares.json', r.pares); guardar('preguntas_pareja.json', r.pareja); guardar('preguntas_grupo.json', r.grupo);
writeFileSync(dir + 'plurales.json', JSON.stringify(r.plurales, null, 1) + '\n');
console.log(`${r.palabras.length} palabras, ${r.pares.length} pares, ${r.pareja.length} preguntas de pareja, ${r.grupo.length} grupales, ${Object.keys(r.plurales).length} plurales, ${r.avisos.length} repetidos ignorados (-v para verlos)`);

// Arma el código de la función de Supabase en un solo archivo legible: supabase/juego.js
import { build } from 'esbuild';
import { readdirSync, readFileSync } from 'node:fs';
const f = 'datos/fuente/';
const textos = Object.fromEntries(readdirSync(f).map((n) => [n, readFileSync(f + n, 'utf8')]));
await build({ entryPoints: ['supabase/entrada.ts'], bundle: true, format: 'esm', target: 'es2022', platform: 'neutral', external: ['node:*'], charset: 'utf8', outfile: 'supabase/juego.js',
  banner: { js: '// Generado por "npm run nube" a partir de servidor/ y supabase/entrada.ts. No editar a mano.' }, define: { __textos: JSON.stringify(textos) },
  plugins: [{ name: 'datos', setup(b) { b.onResolve({ filter: /^\.\/datos\.ts$/ }, () => ({ path: process.cwd() + '/supabase/datos.ts' })); } }] });

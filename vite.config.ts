import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';

const servidor = process.env.PUERTO_SERVIDOR ?? '3000';
// "vite build --mode supabase" arma la versión para una página estática con Supabase detrás.
export default defineConfig(({ mode }) => ({
  root: 'cliente',
  envDir: '..',
  base: './',
  resolve: { alias: { '#conexion': fileURLToPath(new URL(`./cliente/src/conexion/${mode === 'supabase' ? 'supabase' : 'node'}.ts`, import.meta.url)) } },
  plugins: [react()],
  build: { outDir: mode === 'supabase' ? '../dist-web' : '../dist', emptyOutDir: true },
  server: { port: 5173, proxy: { '/socket.io': { target: `http://localhost:${servidor}`, ws: true }, '/api': `http://localhost:${servidor}` } },
  test: { root: '.', include: ['pruebas/**/*.test.ts'], testTimeout: 30000 },
}));

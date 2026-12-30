import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const servidor = process.env.PUERTO_SERVIDOR ?? '3000';
export default defineConfig({
  root: 'cliente',
  plugins: [react()],
  build: { outDir: '../dist', emptyOutDir: true },
  server: { port: 5173, proxy: { '/socket.io': { target: `http://localhost:${servidor}`, ws: true }, '/api': `http://localhost:${servidor}` } },
  test: { root: '.', include: ['pruebas/**/*.test.ts'], testTimeout: 30000 },
});

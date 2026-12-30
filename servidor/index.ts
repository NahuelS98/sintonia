import { fileURLToPath } from 'node:url';
import { crearServidor } from './app.ts';

const puerto = Number(process.env.PORT ?? process.env.PUERTO ?? 3000);
const base = process.env.BASE_DATOS ?? fileURLToPath(new URL('../datos/sintonia.db', import.meta.url));
const s = await crearServidor({ puerto, base });
console.log(`SINTONÍA escuchando en http://localhost:${s.puerto}${s.ip ? `  (red local: http://${s.ip}:${s.puerto})` : ''}`);
for (const senal of ['SIGINT', 'SIGTERM'] as const) process.on(senal, async () => { await s.cerrar(); process.exit(0); });

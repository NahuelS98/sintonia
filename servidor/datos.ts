import { readFileSync } from 'node:fs';
import type { Datos } from './compilar.ts';
const leer = (n: string) => JSON.parse(readFileSync(new URL(`../datos/${n}.json`, import.meta.url), 'utf8'));
export const DATOS: Datos = { palabras: leer('palabras'), pares: leer('pares'), pareja: leer('preguntas_pareja'), grupo: leer('preguntas_grupo'), plurales: leer('plurales') };

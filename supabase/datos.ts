import { compilar, type Datos } from '../servidor/compilar.ts';
declare const __textos: Record<string, string>;
export const DATOS: Datos = compilar(__textos);

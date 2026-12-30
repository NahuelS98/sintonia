import type { ModoId } from '../../compartido/tipos.ts';
import type { Reglas } from './reglas.ts';
import { clasico } from './clasico.ts';
import { fiesta } from './fiesta.ts';
import { todos } from './todos.ts';
import { parejas } from './parejas.ts';
import { contrarreloj } from './contrarreloj.ts';
import { presion } from './presion.ts';
import { pareja } from './pareja.ts';
import { categorias } from './categorias.ts';
import { visual } from './visual.ts';
import { supervivencia } from './supervivencia.ts';
import { diario } from './diario.ts';
import { personalizado } from './personalizado.ts';

/** Para sumar una modalidad: creá su archivo, agregala acá y su ficha en compartido/modos.ts. */
export const REGLAS: Record<ModoId, Reglas> = { clasico, fiesta, todos, parejas, contrarreloj, presion, pareja, categorias, visual, supervivencia, diario, personalizado };

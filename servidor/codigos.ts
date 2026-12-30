/** Sin letras ni números que se confundan (0/O, 1/I/L). */
export const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const LARGO = 6;
export const codigoValido = (c: unknown) => typeof c === 'string' && new RegExp(`^[${ALFABETO}]{${LARGO}}$`).test(c.trim().toUpperCase());

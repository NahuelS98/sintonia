export type Azar = () => number;

/** Generador determinista: misma semilla, misma secuencia. */
export function azarDe(semilla: string): Azar {
  let h = 2166136261;
  for (const c of semilla) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const elegir = <T>(l: readonly T[], r: Azar): T => l[Math.floor(r() * l.length)];
export function mezclar<T>(l: readonly T[], r: Azar): T[] {
  const a = [...l];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

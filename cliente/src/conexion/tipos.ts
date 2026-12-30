export type Evento = 'connect' | 'disconnect' | 'sala' | 'logros' | 'expulsado' | 'reemplazada';
/** Lo que la interfaz necesita del servidor, sea Node con Socket.IO o Supabase. */
export interface Conexion {
  readonly activa: boolean;
  conectar(): void;
  pedir(accion: string, datos: object): Promise<unknown>;
  on(ev: Evento, fn: (x: any) => void): void;
}

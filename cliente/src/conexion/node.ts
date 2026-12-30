import { io } from 'socket.io-client';
import type { Conexion } from './tipos.ts';
const socket = io({ transports: ['websocket', 'polling'], reconnectionDelay: 400, reconnectionDelayMax: 3000 });
export const conexion: Conexion = {
  get activa() { return socket.connected; },
  conectar: () => void socket.connect(),
  pedir: (a, d) => socket.timeout(7000).emitWithAck(a, d),
  on: (e, f) => void socket.on(e as string, f),
};

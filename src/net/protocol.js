/**
 * Multiplayer seam. The game talks to a Transport; today only LocalTransport exists.
 * A WebRTC/WebSocket transport needs the same four members and nothing else changes.
 *
 *  - lobby  : { t:'join', id, name, look, levels }   (JSON)
 *  - start  : { t:'start', trackId, seed, laps, entrants, at }  (JSON) - same seed => same coins, rivals, AI
 *  - input  : packInput()  5 bytes, sent every INPUT_EVERY ticks
 *  - state  : Race.snapshot() Float32Array, from the host every SNAP_EVERY ticks
 */
export const PROTOCOL = 1, INPUT_EVERY = 2, SNAP_EVERY = 8;

export function packInput(tick, i) {
  const b = new DataView(new ArrayBuffer(5));
  b.setUint16(0, tick & 0xffff); b.setInt8(2, Math.round(i.steer * 127)); b.setUint8(3, Math.round(i.throttle * 15) << 4 | Math.round(i.brake * 15));
  b.setUint8(4, (i.drift ? 1 : 0) | (i.boost ? 2 : 0));
  return b.buffer;
}
export function unpackInput(buf) {
  const b = new DataView(buf), p = b.getUint8(3), k = b.getUint8(4);
  return { tick: b.getUint16(0), steer: b.getInt8(2) / 127, throttle: (p >> 4) / 15, brake: (p & 15) / 15, drift: !!(k & 1), boost: !!(k & 2) };
}

/** Loopback: whatever the local player sends is applied at once. */
export class LocalTransport {
  constructor() { this.onmessage = null; this.id = 'local'; this.isHost = true; }
  send(msg) { this.onmessage?.(this.id, msg); }
  close() {}
}

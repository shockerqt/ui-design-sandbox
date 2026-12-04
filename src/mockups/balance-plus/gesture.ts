/*
 * Gesto del botón + de Balance, portado literal de docs/balance-quick-add-radial/boton-gestual.html.
 * Funciones puras: sin window ni navigator a nivel de módulo (el test de CI hace SSR de App).
 * Ángulos en grados, 0° a la derecha y 90° hacia arriba (vy positivo hacia arriba).
 */

export type PlusAction = 'now' | 'weight' | 'time';

/** Radio de las opciones y del dial, desde el centro del +. */
export const R = 112;
export const HOLD_MS = 220;
export const MOVE_PX = 10;
export const DEAD_ZONE = 42;
export const TOLERANCE_DEG = 32;
export const DIAL_DISTANCE = R - 14;
export const CANCEL_RADIUS = 46;
export const EDGE_DEG = 14;
export const AUTO_SCROLL_MS = 170;
export const STEP_MIN = 15;

/** Orden de iteración del prototipo: decide los empates exactos. */
export const OPTS: readonly { id: PlusAction; label: string; ang: number }[] = [
  { id: 'now', label: 'Comida ahora', ang: 150 },
  { id: 'weight', label: 'Peso', ang: 90 },
  { id: 'time', label: 'Comida a otra hora', ang: 30 },
];

/** Duración de vibración en ms para cada evento del gesto. */
export const HAPTICS = { radial: 10, option: 8, dial: 14, step: 5, hour: 12, cancel: 22 } as const;

export const isHold = (elapsedMs: number, distance: number) => distance <= MOVE_PX && elapsedMs >= HOLD_MS;
export const movedBeyond = (distance: number) => distance > MOVE_PX;

/** Opción bajo el dedo: la más cercana con diferencia estricta menor a 32°, fuera de la zona muerta. */
export function pickOption(angleDeg: number, distance: number): PlusAction | null {
  if (!(distance > DEAD_ZONE)) return null;
  let best = 99;
  let picked: PlusAction | null = null;
  for (const o of OPTS) {
    const diff = Math.abs(angleDeg - o.ang);
    if (diff < TOLERANCE_DEG && diff < best) {
      best = diff;
      picked = o.id;
    }
  }
  return picked;
}

export const shouldOpenDial = (selected: PlusAction | null, distance: number) => selected === 'time' && distance > DIAL_DISTANCE;
export const shouldCancel = (distance: number) => distance < CANCEL_RADIUS;

export const angleOf = (vx: number, vy: number) => (Math.atan2(vy, vx) * 180) / Math.PI;

/** Ángulo dentro del semicírculo: bajo el + se pega al borde de su lado. */
export function dialAngle(vx: number, vy: number) {
  const ang = vy < 0 ? (vx < 0 ? 180 : 0) : angleOf(vx, vy);
  return Math.max(0, Math.min(180, ang));
}

/** Girar a la izquierda (ángulo mayor) es más temprano; 1° = 1 min, en pasos de 15. */
export const dialMinutes = (entry: number, anchor: number, ang: number) => anchor + Math.round(-(ang - entry) / STEP_MIN) * STEP_MIN;

/** −1 retrocede (borde izquierdo), +1 avanza (borde derecho), 0 quieto. */
export const edgeDirection = (ang: number) => (ang > 180 - EDGE_DEG ? -1 : ang < EDGE_DEG ? 1 : 0);

export const anchorFor = (nowMin: number) => Math.floor(nowMin / STEP_MIN) * STEP_MIN;

/* Formato */
export const mod = (a: number, n: number) => ((a % n) + n) % n;
const pad = (n: number) => String(n).padStart(2, '0');
export const fmtTime = (m: number) => {
  const x = mod(m, 1440);
  return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`;
};
export const dayOf = (m: number) => Math.floor(m / 1440);
export const dayName = (m: number) => {
  const d = dayOf(m);
  return d === 0 ? 'hoy' : d === -1 ? 'ayer' : d === 1 ? 'mañana' : d < 0 ? `hace ${-d} días` : `en ${d} días`;
};
export const duration = (n: number) => {
  const a = Math.abs(n);
  const h = Math.floor(a / 60);
  const m = a % 60;
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
};
export const relativeLabel = (value: number, now: number) => {
  const d = value - now;
  if (Math.abs(d) < 8) return 'ahora';
  return d < 0 ? `hace ${duration(d)}` : `en ${duration(d)}`;
};

/** Acción más probable para el modo mágico, según la hora y si ya hay peso hoy. */
export function predict(hour: number, hasWeightToday: boolean): PlusAction {
  if (!hasWeightToday && hour < 12) return 'weight';
  if ([[7, 10], [12, 15], [19, 22]].some(([a, b]) => hour >= a && hour < b)) return 'now';
  return 'time';
}

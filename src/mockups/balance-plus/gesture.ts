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
/** Dos opciones a 90° entre sí: cada una cubre su mitad del arco superior. */
export const TOLERANCE_DEG = 45;
export const DIAL_DISTANCE = R - 14;
export const CANCEL_RADIUS = 46;
export const EDGE_DEG = 14;
export const AUTO_SCROLL_MS = 170;
export const STEP_MIN = 15;

/** Etiquetas de cada acción; 'now' es la del toque y no aparece en el radial. */
export const ACTION_LABEL: Record<PlusAction, string> = { now: 'Comida ahora', weight: 'Peso', time: 'Comida a otra hora' };

/** Opciones del radial (UDS-035): el toque ya registra comida ahora, así que no se repite. */
export const OPTS: readonly { id: PlusAction; label: string; ang: number }[] = [
  { id: 'weight', label: ACTION_LABEL.weight, ang: 135 },
  { id: 'time', label: ACTION_LABEL.time, ang: 45 },
];

/** Duración de vibración en ms para cada evento del gesto. */
export const HAPTICS = { radial: 10, option: 8, dial: 14, step: 5, hour: 12, cancel: 22 } as const;

export const isHold = (elapsedMs: number, distance: number) => distance <= MOVE_PX && elapsedMs >= HOLD_MS;
export const movedBeyond = (distance: number) => distance > MOVE_PX;

/** Opción bajo el dedo: la más cercana con diferencia estricta menor a TOLERANCE_DEG, fuera de la zona muerta. */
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

/**
 * Resultado de soltar en el radial. maxDistance es la mayor distancia al centro del + durante el gesto:
 * si nunca salió de la zona muerta (mantener y soltar), el menú queda abierto para elegir con un toque.
 */
export function releaseOutcome(hot: PlusAction | null, maxDistance: number): PlusAction | 'menu' | null {
  if (hot) return hot;
  return maxDistance <= DEAD_ZONE ? 'menu' : null;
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

/*
 * Velocidad del dial (UDS-035). La hora se acumula con cada movimiento:
 * minutos += −Δángulo · minutos por grado, y se redondea al paso vigente.
 * m15: 1 min/°, paso 15 (UDS-034). m30: 2 min/°, paso 30.
 * accel: alejar el dedo del + acelera de 1 a 4 min/° entre 140 y 260 px, con paso 15/30/60,
 * y el autoavance en los bordes sube de 15 a 30 y 60 min por tick mientras se mantiene.
 */
export type DialMode = 'm15' | 'm30' | 'accel';
export const DIAL_MODES: readonly [DialMode, string][] = [['m15', '15 min'], ['m30', '30 min'], ['accel', 'Acelera']];
export const ACCEL_NEAR = 140;
export const ACCEL_FAR = 260;
export const ACCEL_MAX_RATE = 4;

export function dialRate(mode: DialMode, distance: number) {
  if (mode === 'm15') return 1;
  if (mode === 'm30') return 2;
  const t = Math.max(0, Math.min(1, (distance - ACCEL_NEAR) / (ACCEL_FAR - ACCEL_NEAR)));
  return 1 + t * (ACCEL_MAX_RATE - 1);
}

export function dialStep(mode: DialMode, rate: number) {
  if (mode === 'm15') return 15;
  if (mode === 'm30') return 30;
  return rate < 2 ? 15 : rate < 3.5 ? 30 : 60;
}

/** Minutos por tick de autoavance según cuánto lleva el dedo en el borde. */
export function edgeStep(mode: DialMode, heldMs: number) {
  if (mode === 'm15') return 15;
  if (mode === 'm30') return 30;
  return heldMs < 600 ? 15 : heldMs < 1500 ? 30 : 60;
}

export const snapMinutes = (exact: number, step: number) => Math.round(exact / step) * step;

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

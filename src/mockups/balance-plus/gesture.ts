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
 * Velocidad del dial (UDS-035). El dial es una escala: la hora t está en el ángulo
 * originAng + (originMin − t) / rate. El dedo marca la hora exacta en esa escala y se redondea al paso.
 * Alejar el dedo del + cambia de zona (1, 2 o 4 min/°; paso 15, 30 o 60) con histéresis, y al cambiar
 * de zona la escala se re-ancla en la perilla para que la hora no salte.
 * El rango se acota al día de hoy: de 00:00 a 23:45.
 */
export const SPEED_ZONES = [
  { rate: 1, step: 15, until: 150 },
  { rate: 2, step: 30, until: 230 },
  { rate: 4, step: 60, until: Infinity },
] as const;
export const ZONE_HYSTERESIS = 12;
export const DAY_START = 0;
export const DAY_END = 1440 - 15;

/** Zona de velocidad según la distancia al centro del +; sube a until + 12 px y baja a until − 12 px. */
export function speedZone(prev: number, distance: number) {
  let z = prev;
  while (z < SPEED_ZONES.length - 1 && distance >= SPEED_ZONES[z].until + ZONE_HYSTERESIS) z++;
  while (z > 0 && distance < SPEED_ZONES[z - 1].until - ZONE_HYSTERESIS) z--;
  return z;
}

export const clampToday = (m: number) => Math.max(DAY_START, Math.min(DAY_END, m));

/** Minutos en bruto bajo el dedo (sin acotar), y −1/0/+1 si quedó antes, dentro o después de hoy. */
export function dialRaw(originAng: number, originMin: number, rate: number, ang: number) {
  const raw = originMin + (originAng - ang) * rate;
  return { raw, limit: raw < DAY_START ? -1 : raw > DAY_END ? 1 : 0 };
}

/** Ángulo de la hora t en la escala, sin acotar. */
export const angleForTime = (originAng: number, originMin: number, rate: number, t: number) => originAng + (originMin - t) / rate;
export const clampAngle = (a: number) => Math.max(0, Math.min(180, a));

/** Minutos por tick de autoavance según cuánto lleva el dedo en el borde. */
export const edgeStep = (heldMs: number) => (heldMs < 600 ? 15 : heldMs < 1500 ? 30 : 60);

export const snapMinutes = (exact: number, step: number) => Math.round(exact / step) * step;
/** Hora redondeada al paso y acotada a hoy. */
export const dialValue = (exact: number, step: number) => clampToday(snapMinutes(clampToday(exact), step));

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

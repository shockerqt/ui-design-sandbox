/*
 * UDS-037 · Gesto v2 del botón +: toque = comida ahora, mantener y soltar = menú, dial acotado al día
 * con dos anillos (fino y de horas), imanes y avance de borde que acelera. Funciones puras, sin DOM.
 * Ángulos como en gesture.ts: 0° a la derecha, 90° arriba; girar a la izquierda es más temprano.
 */
import { STEP_MIN } from './gesture';

export type V2Action = 'weight' | 'time';
export type DialMode = 'rings' | 'absolute';
export type Ring = 'fine' | 'coarse';

/** Abanico de dos opciones: «comida ahora» pasa al toque. */
export const OPTS_V2: readonly { id: V2Action; label: string; ang: number }[] = [
  { id: 'weight', label: 'Peso', ang: 90 },
  { id: 'time', label: 'Comida a otra hora', ang: 30 },
];

export const DAY_MIN = 0;
export const DAY_MAX = 1440 - STEP_MIN; // 23:45
export const R_FINE = 112;
export const R_COARSE = 178;
/** Frontera entre anillos, con histéresis para que no parpadee justo en el borde. */
export const RING_SPLIT = 145;
export const RING_HYSTERESIS = 8;
/** Minutos por grado: fino 1 (15 min por 15°), horas 4 (1 h por 15°). */
export const RATE = { fine: 1, coarse: 4 } as const;
export const MAGNET_MIN = 12;
export const HAPTICS_V2 = { bound: 30, magnet: 12, ring: 14 } as const;

export const clampDay = (m: number) => Math.max(DAY_MIN, Math.min(DAY_MAX, m));

/** Opción bajo el dedo entre las dos del v2; mismas zona muerta (42) y tolerancia (<32°) que UDS-034. */
export function pickOptionV2(angleDeg: number, distance: number): V2Action | null {
  if (!(distance > 42)) return null;
  let best = 99;
  let picked: V2Action | null = null;
  for (const o of OPTS_V2) {
    const diff = Math.abs(angleDeg - o.ang);
    if (diff < 32 && diff < best) { best = diff; picked = o.id; }
  }
  return picked;
}

/** Anillo activo según la distancia; dentro de la histéresis conserva el anterior. */
export function ringOf(distance: number, prev: Ring): Ring {
  if (distance > RING_SPLIT + RING_HYSTERESIS) return 'coarse';
  if (distance < RING_SPLIT - RING_HYSTERESIS) return 'fine';
  return prev;
}

/** Absoluto: 180° = 00:00 y 0° = 23:45, en pasos de 15 min. */
export const absoluteMinutes = (ang: number) => clampDay(Math.round(((180 - ang) / 180) * DAY_MAX / STEP_MIN) * STEP_MIN);
/** Inversa de absoluteMinutes, para dibujar marcas fijas del día. */
export const absoluteAngle = (min: number) => 180 - (min / DAY_MAX) * 180;

/** Avanza el valor crudo por un giro de dAng grados (girar a la izquierda = más temprano). */
export const turn = (raw: number, dAng: number, ring: Ring) => clampDay(raw - dAng * RATE[ring]);

/**
 * Valor mostrado. Fino: múltiplos de 15. Horas (relativo): saltos de 1 h desde `base`, conservando sus minutos.
 * El resultado siempre queda en el día.
 */
export function snapValue(raw: number, ring: Ring, base: number) {
  if (ring === 'coarse') {
    const v = base + Math.round((raw - base) / 60) * 60;
    return v > DAY_MAX ? v - 60 : v < DAY_MIN ? v + 60 : v;
  }
  return clampDay(Math.round(raw / STEP_MIN) * STEP_MIN);
}

/**
 * Valor según anillo y modo. En Absoluto el anillo exterior ya entrega una hora de la grilla de 15
 * (absoluteMinutes): no se le aplica el snap relativo, que conservaría los minutos de `base`.
 */
export const displayValue = (raw: number, ring: Ring, base: number, mode: DialMode) =>
  ring === 'coarse' && mode === 'absolute' ? clampDay(raw) : snapValue(raw, ring, base);

/** Imán: en el anillo fino, a ±12 min de una hora marcada el valor se pega a ella. */
export function applyMagnet(raw: number, value: number, magnets: readonly number[]) {
  let best: number | null = null;
  for (const m of magnets) {
    const d = Math.abs(raw - m);
    if (d <= MAGNET_MIN && (best === null || d < Math.abs(raw - best))) best = m;
  }
  return best ?? value;
}

/** Paso del avance automático en el borde según cuánto lleva el dedo ahí. */
export function edgeStep(heldMs: number, ring: Ring) {
  if (ring === 'coarse') return 60;
  return heldMs < 1000 ? 15 : heldMs < 2000 ? 30 : 60;
}

/** −1 en 00:00, +1 en 23:45, 0 dentro del día. */
export const boundOf = (value: number) => (value <= DAY_MIN ? -1 : value >= DAY_MAX ? 1 : 0);

/** Comidas de hoy más horarios habituales, en la grilla de 15 min, sin repetir y ordenados. */
export const magnetsFrom = (logged: readonly number[], habitual: readonly number[]) =>
  [...new Set([...logged, ...habitual].map((m) => clampDay(Math.round(m / STEP_MIN) * STEP_MIN)))].sort((a, b) => a - b);

export const parseHour = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

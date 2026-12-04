import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent, RefObject } from 'react';
import { AUTO_SCROLL_MS, CANCEL_RADIUS, HAPTICS, HOLD_MS, MOVE_PX, angleOf, dialAngle, edgeDirection, mod } from './gesture';
import {
  HAPTICS_V2, R_FINE, absoluteMinutes, applyMagnet, boundOf, clampDay, displayValue, edgeStep, pickOptionV2, ringOf, turn,
} from './dial2';
import type { DialMode, Ring, V2Action } from './dial2';
import type { PlusVisual } from './navbar';

/*
 * UDS-037 · Gesto v2. No reemplaza usePlusGesture (UDS-034); comparte constantes y medición.
 * pressing → (suelta antes de 220 ms) onTap = comida ahora
 *          → (220 ms quieto) radial; si suelta sin haberse movido, queda como menú
 *          → (se mueve > 10 px) radial; soltar sobre una opción la ejecuta
 * radial sobre «otra hora» más allá de 98 px → dial de dos anillos acotado al día.
 */

export type V2Mode = 'idle' | 'pressing' | 'menu' | 'radial' | 'dial';
export type V2Dial = {
  ring: Ring; raw: number; value: number; base: number; ang: number; lastAng: number;
  cancel: boolean; now: number; scrollDir: number; bound: number; magnet: number | null;
};
export type Point = { x: number; y: number };

type Options = {
  containerRef: RefObject<HTMLElement | null>;
  fabRef: RefObject<HTMLButtonElement | null>;
  dialMode: DialMode;
  nowMin: () => number;
  magnets: () => readonly number[];
  onTap: () => void;
  onAction: (id: V2Action) => void;
  onDialRelease: (minutes: number) => void;
};

const buzz = (ms: number) => {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(ms);
  } catch { /* sin gesto del usuario puede lanzar */ }
};

export function usePlusGestureV2(opts: Options) {
  const { containerRef, fabRef } = opts;
  const [mode, setModeState] = useState<V2Mode>('idle');
  const [hot, setHotState] = useState<V2Action | null>(null);
  const [dial, setDialState] = useState<V2Dial | null>(null);
  const [center, setCenter] = useState<Point>({ x: 0, y: 0 });
  const [pressed, setPressed] = useState(false);

  const modeRef = useRef<V2Mode>('idle');
  const hotRef = useRef<V2Action | null>(null);
  const dialRef = useRef<V2Dial | null>(null);
  const startRef = useRef<Point>({ x: 0, y: 0 });
  const movedRef = useRef(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const scrollSince = useRef(0);
  const live = useRef(opts);
  live.current = opts;

  const setMode = (m: V2Mode) => { modeRef.current = m; setModeState(m); };
  const setHot = (h: V2Action | null) => { hotRef.current = h; setHotState(h); };
  const publish = (d: V2Dial | null) => { dialRef.current = d; setDialState(d ? { ...d } : null); };

  const measure = useCallback(() => {
    const f = fabRef.current?.getBoundingClientRect();
    const p = containerRef.current?.getBoundingClientRect();
    if (!f || !p) return null;
    const cx = f.left + f.width / 2;
    const cy = f.top + f.height / 2;
    return { client: { x: cx, y: cy }, local: { x: cx - p.left, y: cy - p.top } };
  }, [containerRef, fabRef]);

  const stopScroll = () => {
    if (scrollTimer.current !== null) clearInterval(scrollTimer.current);
    scrollTimer.current = null;
  };
  const clearHold = () => {
    if (holdTimer.current !== null) clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };

  const close = useCallback(() => {
    if (modeRef.current === 'menu' && fabRef.current?.closest('.bpx')?.contains(document.activeElement)) fabRef.current.focus({ preventScroll: true });
    clearHold();
    stopScroll();
    setPressed(false);
    setHot(null);
    publish(null);
    setMode('idle');
  }, [fabRef]);

  const openOverlay = (kind: 'menu' | 'radial') => {
    const m = measure();
    if (m) setCenter(m.local);
    setMode(kind);
  };
  const openMenu = useCallback(() => openOverlay('menu'), [measure]);

  /** Recalcula valor, imán y topes; vibra en cada cambio (fuerte en horas en punto, topes e imanes). */
  const settle = (st: V2Dial) => {
    let value = displayValue(st.raw, st.ring, st.base, live.current.dialMode);
    let magnet: number | null = null;
    if (st.ring === 'fine') {
      const m = applyMagnet(st.raw, value, live.current.magnets());
      if (m !== value) magnet = m;
      value = m;
    }
    const bound = boundOf(st.raw);
    if (bound !== 0 && bound !== st.bound) buzz(HAPTICS_V2.bound);
    else if (magnet !== null && magnet !== st.magnet) buzz(HAPTICS_V2.magnet);
    else if (value !== st.value) buzz(mod(value, 60) === 0 ? HAPTICS.hour : HAPTICS.step);
    st.value = value;
    st.magnet = magnet;
    st.bound = bound;
  };

  const setScroll = (dir: number) => {
    const st = dialRef.current;
    if (!st || dir === st.scrollDir) return;
    stopScroll();
    st.scrollDir = dir;
    if (!dir) return;
    scrollSince.current = Date.now();
    scrollTimer.current = setInterval(() => {
      const cur = dialRef.current;
      if (!cur) return;
      const step = edgeStep(Date.now() - scrollSince.current, cur.ring);
      cur.raw = clampDay(cur.raw + step * dir);
      settle(cur);
      publish(cur);
      if (boundOf(cur.raw) === dir) stopScroll();
    }, AUTO_SCROLL_MS);
  };

  const enterDial = (ang: number) => {
    const now = live.current.nowMin();
    const start = clampDay(Math.floor(now / 15) * 15);
    const st: V2Dial = { ring: 'fine', raw: start, value: start, base: start, ang, lastAng: ang, cancel: false, now, scrollDir: 0, bound: 0, magnet: null };
    setMode('dial');
    buzz(HAPTICS.dial);
    publish(st);
  };

  const vector = (e: PointerEvent) => {
    const m = measure();
    if (!m) return null;
    const vx = e.clientX - m.client.x;
    const vy = m.client.y - e.clientY;
    return { vx, vy, d: Math.hypot(vx, vy) };
  };

  const updateRadial = (e: PointerEvent) => {
    const v = vector(e);
    if (!v) return;
    const ang = angleOf(v.vx, v.vy);
    const next = pickOptionV2(ang, v.d);
    if (next !== hotRef.current) {
      setHot(next);
      if (next) buzz(HAPTICS.option);
    }
    if (next === 'time' && v.d > R_FINE - 14) enterDial(ang);
  };

  const updateDial = (e: PointerEvent) => {
    const st = dialRef.current;
    const v = vector(e);
    if (!st || !v) return;
    const ang = dialAngle(v.vx, v.vy);
    const cancel = v.d < CANCEL_RADIUS;
    if (cancel !== st.cancel) {
      st.cancel = cancel;
      buzz(cancel ? HAPTICS.cancel : HAPTICS.option);
    }
    if (!cancel) {
      const ring = ringOf(v.d, st.ring);
      if (ring !== st.ring) {
        buzz(HAPTICS_V2.ring);
        st.ring = ring;
        if (ring === 'coarse' && live.current.dialMode === 'absolute') st.raw = absoluteMinutes(ang);
        else { st.raw = st.value; st.base = st.value; }
      } else if (ring === 'coarse' && live.current.dialMode === 'absolute') {
        st.raw = absoluteMinutes(ang);
      } else {
        st.raw = turn(st.raw, ang - st.lastAng, ring);
      }
      settle(st);
    }
    st.ang = ang;
    st.lastAng = ang;
    /* El avance del borde no aplica al anillo absoluto: ahí el borde ya es 00:00 o 23:45. */
    const absCoarse = st.ring === 'coarse' && live.current.dialMode === 'absolute';
    const dir = cancel || absCoarse ? 0 : edgeDirection(ang);
    setScroll(dir !== 0 && boundOf(st.raw) === dir ? 0 : dir);
    publish(st);
  };

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (modeRef.current === 'menu') { close(); return; }
    if (modeRef.current !== 'idle') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* SSR */ }
    setMode('pressing');
    setPressed(true);
    movedRef.current = false;
    startRef.current = { x: e.clientX, y: e.clientY };
    holdTimer.current = setTimeout(() => {
      if (modeRef.current !== 'pressing') return;
      openOverlay('radial');
      buzz(HAPTICS.radial);
    }, HOLD_MS);
  };

  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const moved = Math.hypot(e.clientX - startRef.current.x, e.clientY - startRef.current.y) > MOVE_PX;
    if (moved) movedRef.current = true;
    if (modeRef.current === 'pressing') {
      if (!moved) return;
      clearHold();
      openOverlay('radial');
      buzz(HAPTICS.radial);
    }
    if (modeRef.current === 'radial') updateRadial(e);
    else if (modeRef.current === 'dial') updateDial(e);
  };

  const onPointerUp = () => {
    clearHold();
    setPressed(false);
    const m = modeRef.current;
    if (m === 'pressing') {
      setMode('idle');
      live.current.onTap();
    } else if (m === 'radial') {
      const s = hotRef.current;
      if (s) { close(); live.current.onAction(s); }
      else if (!movedRef.current) setMode('menu'); // mantener y soltar sin mover: menú
      else close();
    } else if (m === 'dial') {
      const st = dialRef.current;
      close();
      if (st && !st.cancel) live.current.onDialRelease(st.value);
    }
  };

  /* Teclado: Enter/Espacio = comida ahora; flecha arriba = menú (la vía sin gesto). */
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (modeRef.current === 'menu') close();
      else if (modeRef.current === 'idle') live.current.onTap();
    } else if (e.key === 'ArrowUp' && modeRef.current === 'idle') {
      e.preventDefault();
      openMenu();
    }
  };

  useEffect(() => {
    if (mode === 'idle') return;
    const onEsc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [mode, close]);

  useEffect(() => () => { clearHold(); stopScroll(); }, []);

  const visual: PlusVisual = dial?.cancel ? 'cancel' : mode === 'menu' || mode === 'radial' || mode === 'dial' ? 'x' : 'idle';

  return {
    mode, hot, dial, center, pressed, visual, openMenu, close,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: close, onKeyDown, onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault() },
  };
}

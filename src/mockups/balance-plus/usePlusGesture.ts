import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent, RefObject } from 'react';
import {
  AUTO_SCROLL_MS, DAY_END, DAY_START, HAPTICS, HOLD_MS, SPEED_ZONES, anchorFor, angleForTime, angleOf, clampAngle, clampToday,
  dialAngle, dialRaw, dialValue, edgeDirection, edgeStep, mod, movedBeyond, pickOption, releaseOutcome, shouldCancel,
  shouldOpenDial, speedZone,
} from './gesture';
import type { PlusAction } from './gesture';
import type { PlusVisual } from './navbar';

export type GestureMode = 'idle' | 'pressing' | 'menu' | 'radial' | 'dial';
/**
 * Escala del dial: la hora t está en originAng + (originMin − t) / rate. ang es el dedo; knob, la perilla
 * (igual al dedo salvo en el límite del día, donde se detiene); exact, la hora acotada bajo la perilla.
 */
export type DialState = {
  ang: number; knob: number; originAng: number; originMin: number; zone: number; rate: number; step: number;
  exact: number; value: number; limit: number; cancel: boolean; now: number; scrollDir: number; edgeSince: number;
};
export type Point = { x: number; y: number };

type Options = {
  /** Contenedor posicionado (el teléfono): las capas se ubican en sus coordenadas. */
  containerRef: RefObject<HTMLElement | null>;
  fabRef: RefObject<HTMLButtonElement | null>;
  nowMin: () => number;
  onTap: () => void;
  onAction: (id: PlusAction) => void;
  onDialRelease: (minutes: number) => void;
  onGestureStart?: () => void;
};

const buzz = (ms: number) => {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(ms);
  } catch {
    /* vibrate puede lanzar sin gesto del usuario; no es crítico */
  }
};

/** Toque, mantener/arrastrar, dial de hora y cancelación sobre un único pointer capturado por el +. */
export function usePlusGesture({ containerRef, fabRef, nowMin, onTap, onAction, onDialRelease, onGestureStart }: Options) {
  const [mode, setModeState] = useState<GestureMode>('idle');
  const [hot, setHotState] = useState<PlusAction | null>(null);
  const [dial, setDialState] = useState<DialState | null>(null);
  const [center, setCenter] = useState<Point>({ x: 0, y: 0 });
  const [pressed, setPressed] = useState(false);

  const modeRef = useRef<GestureMode>('idle');
  const hotRef = useRef<PlusAction | null>(null);
  const dialRef = useRef<DialState | null>(null);
  const startRef = useRef<Point>({ x: 0, y: 0 });
  const maxDistRef = useRef(0);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const live = useRef({ nowMin, onTap, onAction, onDialRelease, onGestureStart });
  live.current = { nowMin, onTap, onAction, onDialRelease, onGestureStart };

  const setMode = (m: GestureMode) => { modeRef.current = m; setModeState(m); };
  const setHot = (h: PlusAction | null) => { hotRef.current = h; setHotState(h); };
  const publishDial = (d: DialState | null) => { dialRef.current = d; setDialState(d ? { ...d } : null); };

  /** Centro del + en coordenadas del viewport y del contenedor. */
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
    /* Al cerrar el menú sin acción, el foco vuelve al + en vez de quedar en una opción oculta. */
    if (modeRef.current === 'menu' && fabRef.current?.closest('.bpx')?.contains(document.activeElement)) fabRef.current.focus({ preventScroll: true });
    clearHold();
    stopScroll();
    setPressed(false);
    setHot(null);
    publishDial(null);
    setMode('idle');
  }, [fabRef]);

  const openOverlay = (kind: 'menu' | 'radial') => {
    const m = measure();
    if (m) setCenter(m.local);
    setMode(kind);
  };

  const openMenu = useCallback(() => openOverlay('menu'), [measure]);

  const enterRadial = () => {
    maxDistRef.current = 0;
    openOverlay('radial');
    buzz(HAPTICS.radial);
    live.current.onGestureStart?.();
  };

  /** Recalcula hora y perilla desde la escala; vibra en cada paso, más fuerte en horas en punto y al tocar el límite. */
  const refresh = (st: DialState) => {
    const { raw, limit } = dialRaw(st.originAng, st.originMin, st.rate, st.ang);
    st.exact = clampToday(raw);
    st.knob = clampAngle(limit ? angleForTime(st.originAng, st.originMin, st.rate, st.exact) : st.ang);
    const value = dialValue(st.exact, st.step);
    if (limit && limit !== st.limit) buzz(HAPTICS.hour);
    else if (value !== st.value) buzz(mod(value, 60) === 0 ? HAPTICS.hour : HAPTICS.step);
    st.limit = limit;
    st.value = value;
  };

  const setScroll = (dir: number) => {
    const st = dialRef.current;
    if (!st || dir === st.scrollDir) return;
    stopScroll();
    st.scrollDir = dir;
    if (dir) {
      st.edgeSince = Date.now();
      scrollTimer.current = setInterval(() => {
        const cur = dialRef.current;
        if (!cur) return;
        /* La escala se desliza bajo el dedo; se detiene en el límite del día sin pasarse. */
        const room = dir > 0 ? DAY_END - cur.exact : cur.exact - DAY_START;
        const inc = Math.min(edgeStep(Date.now() - cur.edgeSince), Math.max(0, room));
        if (inc <= 0) { stopScroll(); cur.scrollDir = 0; publishDial(cur); return; }
        cur.originMin += inc * dir;
        refresh(cur);
        publishDial(cur);
      }, AUTO_SCROLL_MS);
    }
  };

  const enterDial = (ang: number) => {
    const now = live.current.nowMin();
    const anchor = clampToday(anchorFor(now));
    const z = SPEED_ZONES[0];
    const st: DialState = {
      ang, knob: ang, originAng: ang, originMin: anchor, zone: 0, rate: z.rate, step: z.step,
      exact: anchor, value: anchor, limit: 0, cancel: false, now, scrollDir: 0, edgeSince: 0,
    };
    setMode('dial');
    buzz(HAPTICS.dial);
    publishDial(st);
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
    maxDistRef.current = Math.max(maxDistRef.current, v.d);
    const ang = angleOf(v.vx, v.vy);
    const next = pickOption(ang, v.d);
    if (next !== hotRef.current) {
      setHot(next);
      if (next) buzz(HAPTICS.option);
    }
    if (shouldOpenDial(next, v.d)) enterDial(ang);
  };

  const updateDial = (e: PointerEvent) => {
    const st = dialRef.current;
    const v = vector(e);
    if (!st || !v) return;
    const ang = dialAngle(v.vx, v.vy);
    const cancel = shouldCancel(v.d);
    if (!cancel) {
      const z = speedZone(st.zone, v.d);
      if (z !== st.zone) {
        /* Re-anclar la escala en la perilla: la hora no salta al cambiar de velocidad. */
        st.originAng = st.knob;
        st.originMin = st.exact;
        st.zone = z;
        st.rate = SPEED_ZONES[z].rate;
        st.step = SPEED_ZONES[z].step;
      }
      st.ang = ang;
    }
    if (cancel !== st.cancel) {
      st.cancel = cancel;
      buzz(cancel ? HAPTICS.cancel : HAPTICS.option);
    }
    refresh(st);
    const dir = cancel ? 0 : edgeDirection(st.ang);
    const atBound = (dir < 0 && st.exact <= DAY_START) || (dir > 0 && st.exact >= DAY_END);
    setScroll(atBound ? 0 : dir);
    publishDial(st);
  };

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (modeRef.current === 'menu') { close(); return; }
    if (modeRef.current !== 'idle') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* jsdom/SSR */ }
    setMode('pressing');
    setPressed(true);
    startRef.current = { x: e.clientX, y: e.clientY };
    holdTimer.current = setTimeout(() => { if (modeRef.current === 'pressing') enterRadial(); }, HOLD_MS);
  };

  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (modeRef.current === 'pressing') {
      if (movedBeyond(Math.hypot(e.clientX - startRef.current.x, e.clientY - startRef.current.y))) {
        clearHold();
        enterRadial();
      } else return;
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
      const out = releaseOutcome(hotRef.current, maxDistRef.current);
      if (out === 'menu') {
        setHot(null);
        setMode('menu');
      } else {
        close();
        if (out) live.current.onAction(out);
      }
    } else if (m === 'dial') {
      const st = dialRef.current;
      close();
      if (st && !st.cancel) live.current.onDialRelease(st.value);
    }
  };

  const onPointerCancel = () => close();

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (modeRef.current === 'menu') close();
      else if (modeRef.current === 'idle') live.current.onTap();
    } else if (e.key === 'ArrowUp' && modeRef.current === 'idle') {
      e.preventDefault();
      openOverlay('menu');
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
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onKeyDown, onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault() },
  };
}

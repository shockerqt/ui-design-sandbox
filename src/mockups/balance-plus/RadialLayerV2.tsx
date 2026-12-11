import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { fmtTime, relativeLabel } from './gesture';
import { DAY_MAX, DAY_MIN, OPTS_V2, RATE, R_COARSE, R_FINE, absoluteAngle } from './dial2';
import type { DialMode, V2Action } from './dial2';
import { ActionIcon } from './navbar';
import type { Point, V2Dial, V2Mode } from './usePlusGestureV2';

/* UDS-037 · Capa del gesto v2: dos opciones, dial de dos anillos acotado al día, imanes y lectura. */

const COLOR: Record<V2Action, string> = { weight: 'var(--x-weight)', time: 'var(--x-time)' };

const pt = (c: Point, a: number, r: number) => {
  const rad = (a * Math.PI) / 180;
  return [c.x + r * Math.cos(rad), c.y - r * Math.sin(rad)] as const;
};
const arc = (c: Point, r: number, a0: number, a1: number) => {
  const [x0, y0] = pt(c, a0, r);
  const [x1, y1] = pt(c, a1, r);
  return `M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1}`;
};
const inArc = (a: number) => a >= 0 && a <= 180;

type Props = { mode: V2Mode; hot: V2Action | null; dial: V2Dial | null; center: Point; dialMode: DialMode; magnets: readonly number[]; dayLabel?: string; onPick: (id: V2Action) => void; onDismiss: () => void };

export function RadialLayerV2({ mode, hot, dial, center, dialMode, magnets, dayLabel, onPick, onDismiss }: Props) {
  const open = mode === 'menu' || mode === 'radial' || mode === 'dial';
  const firstRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (mode !== 'menu') return;
    const t = setTimeout(() => firstRef.current?.focus({ preventScroll: true }), 60);
    return () => clearTimeout(t);
  }, [mode]);
  const state = [open ? 'is-open' : '', mode === 'menu' ? 'is-menu' : '', mode === 'dial' ? 'is-dialing' : '', dial?.cancel ? 'is-cancelling' : ''].filter(Boolean).join(' ');
  return (
    <div className={`bpx-radial ${state}`}>
      <div className="bpx-scrim" onClick={() => { if (mode === 'menu') onDismiss(); }} />
      {mode === 'dial' && dial && <DialV2 dial={dial} c={center} dialMode={dialMode} magnets={magnets} />}
      {OPTS_V2.map((o, i) => {
        const [x, y] = pt(center, o.ang, R_FINE);
        return (
          <button
            key={o.id} ref={i === 0 ? firstRef : undefined} type="button" className={`bpx-opt${hot === o.id ? ' is-hot' : ''}`}
            data-action={o.id} tabIndex={mode === 'menu' ? 0 : -1} aria-hidden={open ? undefined : true} aria-label={o.label}
            style={{ left: x, top: y, ['--c' as string]: COLOR[o.id] }}
            onClick={() => { if (mode === 'menu') onPick(o.id); }}
          >
            <ActionIcon id={o.id} />
            <span className="bpx-opt-label">{o.label}</span>
          </button>
        );
      })}
      {mode === 'dial' && dial && <ReadoutV2 dial={dial} c={center} dialMode={dialMode} dayLabel={dayLabel} />}
    </div>
  );
}

/** Marcas de un anillo relativo: el valor crudo queda bajo el dedo y cada `step` minutos es una marca. */
function relativeTicks(c: Point, d: V2Dial, r: number, rate: number, step: number, from: number, labelEvery: number) {
  const out: ReactNode[] = [];
  const angOf = (t: number) => d.ang - (t - d.raw) / rate;
  /* Menor t con angOf(t) ≤ 180°, alineado a la grilla que parte en `from`. */
  const first = from + Math.ceil((d.raw - (180 - d.ang) * rate - from) / step) * step;
  for (let t = first; angOf(t) >= 0; t += step) {
    const a = angOf(t);
    if (a > 180 || t < DAY_MIN || t > DAY_MAX) continue;
    const major = (t - from) % labelEvery === 0;
    const coarse = r === R_COARSE;
    /* Anillo de horas: marcas cortas en el borde exterior y la hora dentro de la banda, sin cruzarse. */
    const [x1, y1] = pt(c, a, coarse ? r + 9 : r - (major ? 13 : 8));
    const [x2, y2] = pt(c, a, coarse ? r + 16 : r + (major ? 13 : 8));
    out.push(<line key={`t${t}`} className={`bpx-tick${major ? ' is-major' : ''}`} x1={x1} y1={y1} x2={x2} y2={y2} />);
    if (major && a > 14 && a < 166) {
      const [lx, ly] = pt(c, a, coarse ? r : r + 30);
      out.push(<text key={`l${t}`} className={`bpx-dial-lab${coarse ? ' v2-on-ring' : ''}`} x={lx} y={ly}>{fmtTime(t)}</text>);
    }
  }
  /* Topes del día: muro sólido y zona fuera del día oscurecida. */
  for (const [t, side] of [[DAY_MIN, -1], [DAY_MAX, 1]] as const) {
    const a = angOf(t);
    if (!inArc(a)) continue;
    const [x1, y1] = pt(c, a, r - 18);
    const [x2, y2] = pt(c, a, r + 18);
    out.push(<path key={`v${t}`} className="v2-void" d={side < 0 ? arc(c, r, 180, a) : arc(c, r, a, 0)} />);
    out.push(<line key={`w${t}`} className="v2-wall" x1={x1} y1={y1} x2={x2} y2={y2} />);
  }
  return out;
}

function absoluteTicks(c: Point, r: number) {
  const out: ReactNode[] = [];
  for (let h = 0; h <= 23; h++) {
    const a = absoluteAngle(h * 60);
    const major = h % 3 === 0;
    const [x1, y1] = pt(c, a, r + 9);
    const [x2, y2] = pt(c, a, r + (major ? 19 : 15));
    out.push(<line key={`h${h}`} className={`bpx-tick${major ? ' is-major' : ''}`} x1={x1} y1={y1} x2={x2} y2={y2} />);
    if (major && a > 14 && a < 166) {
      const [lx, ly] = pt(c, a, r);
      out.push(<text key={`hl${h}`} className="bpx-dial-lab v2-on-ring" x={lx} y={ly}>{String(h).padStart(2, '0')}</text>);
    }
  }
  return out;
}

function DialV2({ dial: d, c, dialMode, magnets }: { dial: V2Dial; c: Point; dialMode: DialMode; magnets: readonly number[] }) {
  const fine = d.ring === 'fine';
  const abs = dialMode === 'absolute';
  const knobAng = fine
    ? d.ang - (d.value - d.raw) / RATE.fine
    : abs ? absoluteAngle(d.value) : d.ang - (d.value - d.raw) / RATE.coarse;
  const knob = pt(c, Math.max(0, Math.min(180, knobAng)), fine ? R_FINE : R_COARSE);
  const magnetDots = magnets.flatMap((m) => {
    const a = fine ? d.ang - (m - d.raw) / RATE.fine : abs ? absoluteAngle(m) : NaN;
    if (!inArc(a)) return [];
    const [x, y] = pt(c, a, fine ? R_FINE : R_COARSE);
    return [<circle key={`m${m}`} className={`v2-magnet${d.magnet === m ? ' is-on' : ''}`} cx={x} cy={y} r={4} />];
  });
  const caption = (r: number, text: string) => {
    const [x, y] = pt(c, 90, r);
    return <text className="v2-caption" x={x} y={y}>{text}</text>;
  };
  return (
    <svg className="bpx-dial v2-dial" aria-hidden="true">
      <path className={`bpx-ring v2-ring${fine ? ' is-active' : ''}`} d={arc(c, R_FINE, 180, 0)} />
      <path className={`bpx-ring v2-ring${fine ? '' : ' is-active'}`} d={arc(c, R_COARSE, 180, 0)} />
      {fine ? relativeTicks(c, d, R_FINE, RATE.fine, 15, 0, 60) : caption(R_FINE, '15 min')}
      {abs ? absoluteTicks(c, R_COARSE) : fine ? caption(R_COARSE, 'horas') : relativeTicks(c, d, R_COARSE, RATE.coarse, 60, d.base, 120)}
      {magnetDots}
      <circle className={`bpx-knob${d.bound ? ' v2-at-bound' : ''}`} cx={knob[0]} cy={knob[1]} r={13} />
      {d.scrollDir !== 0 && (() => {
        const [ex, ey] = pt(c, d.scrollDir < 0 ? 180 : 0, R_FINE + 30);
        return <text className="bpx-dial-edge" x={ex} y={ey - 22}>{d.scrollDir < 0 ? '«' : '»'}</text>;
      })()}
    </svg>
  );
}

function ReadoutV2({ dial: d, c, dialMode, dayLabel }: { dial: V2Dial; c: Point; dialMode: DialMode; dayLabel?: string }) {
  const hint = d.cancel
    ? 'Suelta para cancelar'
    : d.bound < 0 ? 'Inicio del día'
    : d.bound > 0 ? 'Fin del día'
    : d.magnet !== null ? 'Hora frecuente · el dial se pega aquí'
    : d.ring === 'fine' ? (dialMode === 'absolute' ? 'Aleja el dedo para elegir la hora del día' : 'Aleja el dedo para saltar de a 1 h')
    : 'Vuelve al anillo interior para afinar';
  const rel = relativeLabel(d.value, d.now);
  return (
    <div className="bpx-readout" aria-live="polite" style={{ top: Math.max(16, c.y - R_COARSE - 172) }}>
      <span key={d.value} className="bpx-readout-t">{fmtTime(d.value)}</span>
      <span className="bpx-readout-r">{dayLabel ? `${dayLabel} · ${rel}` : rel}</span>
      <span className="bpx-readout-a">{hint}</span>
    </div>
  );
}

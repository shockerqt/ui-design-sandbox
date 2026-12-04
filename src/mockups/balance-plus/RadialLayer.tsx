import { useEffect, useRef } from 'react';
import { OPTS, R, dayOf, dayName, fmtTime, mod, relativeLabel } from './gesture';
import type { PlusAction } from './gesture';
import { ActionIcon } from './navbar';
import type { DialState, GestureMode, Point } from './usePlusGesture';

const COLOR: Record<PlusAction, string> = { now: 'var(--x-now)', weight: 'var(--x-weight)', time: 'var(--x-time)' };
export const actionColor = (id: PlusAction) => COLOR[id];

type Props = {
  mode: GestureMode;
  hot: PlusAction | null;
  dial: DialState | null;
  center: Point;
  onPick: (id: PlusAction) => void;
  onDismiss: () => void;
};

const pt = (c: Point, a: number, r: number) => {
  const rad = (a * Math.PI) / 180;
  return [c.x + r * Math.cos(rad), c.y - r * Math.sin(rad)] as const;
};

/** Scrim, tres opciones a r=112 del +, dial semicircular y lectura de hora. Se ubica en coordenadas del contenedor. */
export function RadialLayer({ mode, hot, dial, center, onPick, onDismiss }: Props) {
  const open = mode === 'menu' || mode === 'radial' || mode === 'dial';
  const weightRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (mode !== 'menu') return;
    const t = setTimeout(() => weightRef.current?.focus({ preventScroll: true }), 60);
    return () => clearTimeout(t);
  }, [mode]);

  const state = [open ? 'is-open' : '', mode === 'menu' ? 'is-menu' : '', mode === 'dial' ? 'is-dialing' : '', dial?.cancel ? 'is-cancelling' : '']
    .filter(Boolean)
    .join(' ');

  return (
    <div className={`bpx-radial ${state}`}>
      <div className="bpx-scrim" onClick={() => { if (mode === 'menu') onDismiss(); }} />
      {mode === 'dial' && dial && <Dial dial={dial} center={center} />}
      {OPTS.map((o) => {
        const [x, y] = pt(center, o.ang, R);
        return (
          <button
            key={o.id}
            ref={o.id === 'weight' ? weightRef : undefined}
            type="button"
            className={`bpx-opt${hot === o.id ? ' is-hot' : ''}`}
            data-action={o.id}
            tabIndex={mode === 'menu' ? 0 : -1}
            aria-hidden={open ? undefined : true}
            aria-label={o.label}
            style={{ left: x, top: y, ['--c' as string]: COLOR[o.id] }}
            onClick={() => { if (mode === 'menu') onPick(o.id); }}
          >
            <ActionIcon id={o.id} />
            <span className="bpx-opt-label">{o.label}</span>
          </button>
        );
      })}
      {mode === 'dial' && dial && <Readout dial={dial} center={center} />}
    </div>
  );
}

function Dial({ dial, center: c }: { dial: DialState; center: Point }) {
  const kMin = Math.ceil((0 - dial.entry) / 15);
  const kMax = Math.floor((180 - dial.entry) / 15);
  const ticks = [];
  for (let k = kMin; k <= kMax; k++) {
    const a = dial.entry + k * 15;
    const t = dial.anchor - k * 15;
    const major = mod(t, 60) === 0;
    const [x1, y1] = pt(c, a, R - (major ? 13 : 8));
    const [x2, y2] = pt(c, a, R + (major ? 13 : 8));
    ticks.push(<line key={`t${k}`} className={`bpx-tick${major ? ' is-major' : ''}`} x1={x1} y1={y1} x2={x2} y2={y2} />);
    if (major) {
      const [lx, ly] = pt(c, a, R + 32);
      ticks.push(<text key={`l${k}`} className="bpx-dial-lab" x={lx} y={ly}>{fmtTime(t)}</text>);
    }
  }
  const [kx, ky] = pt(c, dial.entry - (dial.value - dial.anchor), R);
  const edge = dial.scrollDir ? pt(c, dial.scrollDir < 0 ? 180 : 0, R + 34) : null;
  return (
    <svg className="bpx-dial" aria-hidden="true">
      <path className="bpx-ring" d={`M ${c.x - R} ${c.y} A ${R} ${R} 0 0 1 ${c.x + R} ${c.y}`} />
      {ticks}
      <circle className="bpx-knob" cx={kx} cy={ky} r={13} />
      {edge && <text className="bpx-dial-edge" x={edge[0]} y={edge[1] - 18}>{dial.scrollDir < 0 ? '«' : '»'}</text>}
    </svg>
  );
}

function Readout({ dial, center }: { dial: DialState; center: Point }) {
  const day = dayOf(dial.value);
  return (
    <div className="bpx-readout" aria-live="polite" style={{ top: Math.max(20, center.y - R - 190) }}>
      <span key={dial.value} className="bpx-readout-t">{fmtTime(dial.value)}</span>
      <span className="bpx-readout-r">{relativeLabel(dial.value, dial.now)}{day !== 0 ? ` · ${dayName(dial.value)}` : ''}</span>
      <span className="bpx-readout-a">{dial.cancel ? 'Suelta para cancelar' : 'Suelta para registrar · vuelve al + para cancelar'}</span>
    </div>
  );
}

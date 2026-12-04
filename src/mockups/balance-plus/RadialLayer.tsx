import { useEffect, useRef } from 'react';
import { DAY_END, DAY_START, OPTS, R, angleForTime, fmtTime, mod, relativeLabel } from './gesture';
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
  const firstRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (mode !== 'menu') return;
    const t = setTimeout(() => firstRef.current?.focus({ preventScroll: true }), 60);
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
            ref={o.id === OPTS[0].id ? firstRef : undefined}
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
  const at = (t: number) => angleForTime(dial.originAng, dial.originMin, dial.rate, t);
  const tick = dial.step;
  /* Horas visibles en el semicírculo (0..180°), acotadas a hoy. */
  const lo = Math.max(DAY_START, dial.originMin + (dial.originAng - 180) * dial.rate);
  const hi = Math.min(DAY_END, dial.originMin + dial.originAng * dial.rate);
  const labelEvery = dial.step >= 60 ? 180 : 60;
  const ticks = [];
  for (let t = Math.ceil(lo / tick) * tick; t <= hi; t += tick) {
    const a = at(t);
    const major = mod(t, labelEvery) === 0;
    const current = t === dial.value;
    const len = major || current ? 13 : 8;
    const [x1, y1] = pt(c, a, R - len);
    const [x2, y2] = pt(c, a, R + len);
    ticks.push(<line key={`t${t}`} className={`bpx-tick${major ? ' is-major' : ''}${current ? ' is-current' : ''}`} x1={x1} y1={y1} x2={x2} y2={y2} />);
    if (major) {
      const [lx, ly] = pt(c, a, R + 32);
      ticks.push(<text key={`l${t}`} className="bpx-dial-lab" x={lx} y={ly}>{fmtTime(t)}</text>);
    }
  }
  /* Topes del día: una marca fija donde la escala termina. */
  for (const [t, label] of [[DAY_START, 'Inicio del día'], [DAY_END, 'Fin del día']] as const) {
    const a = at(t);
    if (a < 0 || a > 180) continue;
    const [x1, y1] = pt(c, a, R - 18);
    const [x2, y2] = pt(c, a, R + 18);
    const [lx, ly] = pt(c, a, R + 50);
    ticks.push(<line key={`s${t}`} className="bpx-tick is-stop" x1={x1} y1={y1} x2={x2} y2={y2} />);
    ticks.push(<text key={`sl${t}`} className="bpx-dial-lab is-stop" x={lx} y={ly}>{label}</text>);
  }
  const [kx, ky] = pt(c, dial.knob, R);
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

const stepLabel = (step: number) => (step >= 60 ? '1 h' : `${step} min`);

function Readout({ dial, center }: { dial: DialState; center: Point }) {
  const help = dial.cancel
    ? 'Suelta para cancelar'
    : dial.limit || dial.exact <= DAY_START || dial.exact >= DAY_END
      ? 'Solo hoy · vuelve al + para cancelar'
      : `Paso ${stepLabel(dial.step)} · ${dial.zone < 2 ? 'aleja el dedo para ir más rápido' : 'acerca el dedo para afinar'}`;
  return (
    <div className="bpx-readout" aria-live="polite" style={{ top: Math.max(20, center.y - R - 190) }}>
      <span key={dial.value} className="bpx-readout-t">{fmtTime(dial.value)}</span>
      <span className="bpx-readout-r">{relativeLabel(dial.value, dial.now)}</span>
      <span className="bpx-readout-a">{help}</span>
      <span className="bpx-speed" aria-hidden="true">{[0, 1, 2].map((z) => <i key={z} className={z <= dial.zone ? 'is-on' : undefined} />)}</span>
    </div>
  );
}

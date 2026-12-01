import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { Switch } from '@base-ui/react/switch';
import { Tabs } from '@base-ui/react/tabs';
import './BalanceWebAnalytics.css';

/* -------------------------------------------------------------------------- */
/* Tipos y catálogo de muestra                                                */
/* -------------------------------------------------------------------------- */

type Section = 'analisis' | 'diario' | 'alimentos' | 'mediciones' | 'importar';
type RangeKey = '7' | '30' | '90' | '180';

type FoodItem = {
  id: string;
  name: string;
  portion: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  source: 'personal' | 'oficial';
};

type DiaryEntry = {
  id: string;
  hour: string;
  foodId: string;
  name: string;
  portion: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
};

type DayPoint = {
  dateId: string; // YYYY-MM-DD
  dayOfMonth: number;
  monthIndex: number; // 0..11
  weekday: number; // 0=Lun .. 6=Dom
  labelShort: string;
  labelLong: string;
  kcal: number | null; // null = día sin registro
  p: number;
  c: number;
  f: number;
  weightKg: number | null;
  trendKg: number | null;
  ma7Kcal: number | null;
};

const GOAL = { kcal: 2200, p: 150, c: 220, f: 65 };
const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const WEEKDAY_FULL = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTHS_FULL = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

const INITIAL_FOODS: FoodItem[] = [
  { id: 'avena', name: 'Avena con leche descremada', portion: '1 taza', kcal: 310, p: 14, c: 48, f: 7, source: 'personal' },
  { id: 'platano', name: 'Plátano', portion: '1 unidad', kcal: 105, p: 1, c: 27, f: 0, source: 'oficial' },
  { id: 'pollo', name: 'Pechuga de pollo con arroz', portion: '1 plato', kcal: 620, p: 55, c: 52, f: 16, source: 'personal' },
  { id: 'ensalada', name: 'Ensalada chilena', portion: '1 porción', kcal: 85, p: 2, c: 10, f: 4, source: 'oficial' },
  { id: 'marraqueta', name: 'Marraqueta con palta', portion: '1 unidad', kcal: 245, p: 9, c: 31, f: 9, source: 'personal' },
  { id: 'yogur', name: 'Yogur griego natural', portion: '1 pote (170 g)', kcal: 120, p: 15, c: 9, f: 2, source: 'oficial' },
  { id: 'huevos', name: 'Huevos revueltos', portion: '3 unidades', kcal: 240, p: 19, c: 2, f: 17, source: 'oficial' },
  { id: 'salmon', name: 'Salmón a la plancha con papas', portion: '1 plato', kcal: 590, p: 44, c: 42, f: 24, source: 'personal' },
  { id: 'porotos', name: 'Porotos con riendas', portion: '1 plato', kcal: 540, p: 24, c: 82, f: 9, source: 'oficial' },
  { id: 'whey', name: 'Batido proteína whey', portion: '1 scoop', kcal: 125, p: 25, c: 3, f: 1, source: 'personal' },
];

/* Generador determinístico de 180 días terminando el 12 de noviembre de 2026 */
function buildSyntheticDataset(): {
  days: DayPoint[];
  diaryByDate: Record<string, DiaryEntry[]>;
} {
  let seed = 42071;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const end = new Date(Date.UTC(2026, 10, 12)); // Jueves 12 nov 2026
  const totalDays = 180;
  const rawDays: Omit<DayPoint, 'trendKg' | 'ma7Kcal'>[] = [];
  const diaryByDate: Record<string, DiaryEntry[]> = {};

  for (let i = totalDays - 1; i >= 0; i--) {
    const dt = new Date(end.getTime() - i * 86400000);
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth();
    const d = dt.getUTCDate();
    const dateId = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const weekday = (dt.getUTCDay() + 6) % 7; // 0=Lun..6=Dom
    const progress = (totalDays - 1 - i) / (totalDays - 1); // 0 -> 1

    // Tendencia realista: 82.1 kg -> 78.4 kg con leve meseta en medio y ruido diario de agua
    const baseWeight = 82.1 - 3.7 * progress + Math.sin(progress * Math.PI * 3) * 0.28;
    const hasWeight = i === 0 || rand() > 0.16;
    const weightKg = hasWeight ? Math.round((baseWeight + (rand() - 0.5) * 0.72) * 10) / 10 : null;

    // Calorías: leve superávit sáb/dom, déficit controlado lun-vie, algunos días sin registro
    const isWeekend = weekday >= 5;
    const hasLog = i <= 3 || rand() > 0.08;
    let kcal: number | null = null;
    let p = 0;
    let c = 0;
    let f = 0;

    if (hasLog) {
      const targetBias = isWeekend ? 2360 : 2040;
      const noise = (rand() - 0.5) * 340;
      kcal = i === 0 ? 1890 : Math.round((targetBias + noise) / 5) * 5;
      p = Math.round((kcal * (0.27 + (rand() - 0.5) * 0.04)) / 4);
      f = Math.round((kcal * (0.26 + (rand() - 0.5) * 0.04)) / 9);
      c = Math.max(40, Math.round((kcal - p * 4 - f * 9) / 4));
    }

    rawDays.push({
      dateId,
      dayOfMonth: d,
      monthIndex: m,
      weekday,
      labelShort: `${d} ${MONTHS_SHORT[m]}`,
      labelLong: `${WEEKDAY_FULL[weekday]} ${d} de ${MONTHS_FULL[m]}`,
      kcal,
      p,
      c,
      f,
      weightKg,
    });

    // Generar entradas detalladas de diario para los últimos 45 días
    if (i < 45 && hasLog) {
      const entries: DiaryEntry[] =
        i === 0
          ? [
              { id: `${dateId}-1`, hour: '08:00', foodId: 'avena', name: 'Avena con leche descremada', portion: '1 taza', kcal: 310, p: 14, c: 48, f: 7 },
              { id: `${dateId}-2`, hour: '08:00', foodId: 'platano', name: 'Plátano', portion: '1 unidad', kcal: 105, p: 1, c: 27, f: 0 },
              { id: `${dateId}-3`, hour: '13:15', foodId: 'pollo', name: 'Pechuga de pollo con arroz', portion: '1 plato', kcal: 620, p: 55, c: 52, f: 16 },
              { id: `${dateId}-4`, hour: '13:15', foodId: 'ensalada', name: 'Ensalada chilena', portion: '1 porción', kcal: 85, p: 2, c: 10, f: 4 },
              { id: `${dateId}-5`, hour: '17:30', foodId: 'marraqueta', name: 'Marraqueta con palta', portion: '1 unidad', kcal: 245, p: 9, c: 31, f: 9 },
              { id: `${dateId}-6`, hour: '20:30', foodId: 'salmon', name: 'Salmón a la plancha con papas', portion: '0,9 plato', kcal: 525, p: 40, c: 38, f: 21 },
            ]
          : [
              { id: `${dateId}-1`, hour: '08:15', foodId: 'huevos', name: 'Huevos revueltos', portion: '3 unidades', kcal: 240, p: 19, c: 2, f: 17 },
              { id: `${dateId}-2`, hour: '08:15', foodId: 'marraqueta', name: 'Marraqueta con palta', portion: '1 unidad', kcal: 245, p: 9, c: 31, f: 9 },
              { id: `${dateId}-3`, hour: '13:30', foodId: isWeekend ? 'salmon' : 'pollo', name: isWeekend ? 'Salmón a la plancha con papas' : 'Pechuga de pollo con arroz', portion: '1 plato', kcal: isWeekend ? 590 : 620, p: isWeekend ? 44 : 55, c: isWeekend ? 42 : 52, f: isWeekend ? 24 : 16 },
              { id: `${dateId}-4`, hour: '17:00', foodId: 'yogur', name: 'Yogur griego natural', portion: '1 pote', kcal: 120, p: 15, c: 9, f: 2 },
              { id: `${dateId}-5`, hour: '20:45', foodId: 'porotos', name: 'Porotos con riendas', portion: '1 plato', kcal: 540, p: 24, c: 82, f: 9 },
            ];
      diaryByDate[dateId] = entries;
    }
  }

  return { days: computeDerivedSeries(rawDays), diaryByDate };
}

function computeDerivedSeries(raw: Omit<DayPoint, 'trendKg' | 'ma7Kcal'>[]): DayPoint[] {
  let ewma: number | null = null;
  const alpha = 0.22;

  return raw.map((day, idx) => {
    if (day.weightKg !== null) {
      ewma = ewma === null ? day.weightKg : ewma + alpha * (day.weightKg - ewma);
    }

    // Promedio móvil de 7 días solo sobre días con registro calórico
    let sum = 0;
    let count = 0;
    for (let j = Math.max(0, idx - 6); j <= idx; j++) {
      const k = raw[j].kcal;
      if (k !== null) {
        sum += k;
        count++;
      }
    }

    return {
      ...day,
      trendKg: ewma !== null ? Math.round(ewma * 100) / 100 : null,
      ma7Kcal: count > 0 ? Math.round(sum / count) : null,
    };
  });
}

const fmtInt = (n: number) => Math.round(n).toLocaleString('es-CL');
const fmtKg = (n: number) => n.toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pct = (v: number, max: number) => `${Math.min(100, Math.round((v / Math.max(1, max)) * 100))}%`;

/* -------------------------------------------------------------------------- */
/* Iconos mínimos (trazo limpio)                                              */
/* -------------------------------------------------------------------------- */

const Icon = ({ d, size = 18 }: { d: string; size?: number }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const ICONS = {
  analisis: 'M4 18l5-6 4 3 7-9M4 20h16',
  diario: 'M6 4h12a1 1 0 0 1 1 1v15l-3-2-2 2-2-2-2 2-2-2-3 2V5a1 1 0 0 1 1-1zM9 9h6M9 13h6',
  alimentos: 'M4 6h16M4 12h16M4 18h10',
  mediciones: 'M12 3a9 9 0 1 0 9 9M12 7v5l3 2',
  importar: 'M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2',
  plus: 'M12 5v14M5 12h14',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3',
  search: 'M11 4.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM16 16l4 4',
  upload: 'M12 16V4m0 0l-4 4m4-4l4 4M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
};

/* -------------------------------------------------------------------------- */
/* Gráficos sincronizados (Firma visual: Calorías ↔ Peso en mismo eje X)      */
/* -------------------------------------------------------------------------- */

function SynchronizedTimeline({
  slice,
  showRawDots,
  canPan,
  onPanDays,
  onOpenDay,
  totalDays,
  windowStartIdx,
  windowCount,
  onJumpWindow,
}: {
  slice: DayPoint[];
  showRawDots: boolean;
  canPan: boolean;
  onPanDays: (deltaDays: number) => void;
  onOpenDay: (dateId: string) => void;
  totalDays: number;
  windowStartIdx: number;
  windowCount: number;
  onJumpWindow: (startIdx: number) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [measuredW, setMeasuredW] = useState(920);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ startX: number; moved: boolean; accumPx: number } | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const w = Math.floor(el.getBoundingClientRect().width);
      if (w > 120) setMeasuredW(w);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const activeIdx = hoverIdx !== null && hoverIdx < slice.length ? hoverIdx : slice.length - 1;
  const active = slice[activeIdx];

  const W = measuredW;
  const PAD_L = 48;
  const PAD_R = 16;
  const plotW = Math.max(80, W - PAD_L - PAD_R);
  const xFor = (i: number) => PAD_L + (slice.length <= 1 ? plotW / 2 : (i / (slice.length - 1)) * plotW);
  const stepW = plotW / Math.max(1, slice.length - 1);

  // Escala de Calorías
  const CAL_H = 172;
  const CAL_TOP = 14;
  const CAL_BOT = 152;
  const calMax = Math.max(GOAL.kcal * 1.25, ...slice.map((d) => d.kcal ?? 0));
  const calY = (v: number) => CAL_BOT - (v / calMax) * (CAL_BOT - CAL_TOP);
  const goalY = calY(GOAL.kcal);

  const ma7Path = useMemo(() => {
    let path = '';
    slice.forEach((d, i) => {
      if (d.ma7Kcal === null) return;
      path += `${path ? 'L' : 'M'}${xFor(i).toFixed(1)} ${calY(d.ma7Kcal).toFixed(1)} `;
    });
    return path.trim();
  }, [slice, calMax, W]);

  // Escala de Peso
  const WT_H = 166;
  const WT_TOP = 16;
  const WT_BOT = 136;
  const weights = slice.flatMap((d) => [d.weightKg, d.trendKg].filter((v): v is number => v !== null));
  const minW = weights.length ? Math.floor((Math.min(...weights) - 0.5) * 2) / 2 : 75;
  const maxW = weights.length ? Math.ceil((Math.max(...weights) + 0.5) * 2) / 2 : 83;
  const wtSpan = Math.max(1, maxW - minW);
  const wtY = (v: number) => WT_BOT - ((v - minW) / wtSpan) * (WT_BOT - WT_TOP);

  const trendPath = useMemo(() => {
    let path = '';
    slice.forEach((d, i) => {
      if (d.trendKg === null) return;
      path += `${path ? 'L' : 'M'}${xFor(i).toFixed(1)} ${wtY(d.trendKg).toFixed(1)} `;
    });
    return path.trim();
  }, [slice, minW, maxW, W]);

  const xTicks = useMemo(() => {
    const count = slice.length <= 7 ? slice.length : 6;
    const indices: number[] = [];
    for (let k = 0; k < count; k++) {
      const idx = Math.round((k / Math.max(1, count - 1)) * (slice.length - 1));
      if (!indices.includes(idx)) indices.push(idx);
    }
    return indices;
  }, [slice]);

  const indexFromPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const ratio = (relX - PAD_L) / plotW;
    return Math.max(0, Math.min(slice.length - 1, Math.round(ratio * (slice.length - 1))));
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, moved: false, accumPx: 0 };
    if (canPan) setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (d && canPan) {
      const dx = e.clientX - d.startX;
      if (Math.abs(dx) > 4) d.moved = true;
      d.accumPx += dx;
      d.startX = e.clientX;
      const pxPerDay = Math.max(6, plotW / Math.max(1, slice.length - 1));
      const wholeDays = Math.trunc(d.accumPx / pxPerDay);
      if (wholeDays !== 0) {
        d.accumPx -= wholeDays * pxPerDay;
        // Arrastrar hacia la derecha muestra días más antiguos (desplaza ventana hacia atrás)
        onPanDays(wholeDays);
      }
      return;
    }
    setHoverIdx(indexFromPointer(e));
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    dragRef.current = null;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (d && !d.moved) {
      const idx = indexFromPointer(e);
      onOpenDay(slice[idx].dateId);
    }
  };

  const kcalDelta = active?.kcal !== null ? active.kcal - GOAL.kcal : null;
  const barW = Math.max(2, Math.min(28, (plotW / Math.max(1, slice.length)) * 0.62));
  const svgCursor = canPan ? (dragging ? 'grabbing' : 'grab') : 'crosshair';
  const maxStart = Math.max(0, totalDays - windowCount);

  return (
    <section className="bw-card bw-timeline-card" aria-label="Calorías y tendencia de peso sincronizadas">
      {/* Barra inspectora unificada */}
      <div className="bw-inspector" aria-live="polite">
        <div className="bw-inspector-date">{active.labelLong}</div>
        <div className="bw-inspector-metrics">
          <span className="bw-inspector-item">
            <span className="bw-quiet">Calorías</span>
            <strong>{active.kcal !== null ? `${fmtInt(active.kcal)} kcal` : 'Sin registro'}</strong>
            {kcalDelta !== null && (
              <span className="bw-quiet" style={{ fontSize: 13 }}>
                ({kcalDelta > 0 ? '+' : '−'}{fmtInt(Math.abs(kcalDelta))})
              </span>
            )}
          </span>
          <span className="bw-inspector-item">
            <span className="bw-quiet">Tendencia</span>
            <strong style={{ color: 'var(--b-protein)' }}>
              {active.trendKg !== null ? `${fmtKg(active.trendKg)} kg` : '—'}
            </strong>
          </span>
          <span className="bw-inspector-item">
            <span className="bw-quiet">Báscula</span>
            <strong>{active.weightKg !== null ? `${fmtKg(active.weightKg)} kg` : '—'}</strong>
          </span>
          {active.kcal !== null && (
            <span className="bw-inspector-item bw-quiet" style={{ fontSize: 13 }}>
              {active.p}P · {active.c}C · {active.f}G
            </span>
          )}
        </div>
        <button type="button" className="bw-inspector-cta" onClick={() => onOpenDay(active.dateId)}>
          Abrir día en Diario →
        </button>
      </div>

      {/* Gráfico superior: Calorías en el tiempo */}
      <div className="bw-chart-block">
        <div className="bw-chart-head">
          <div className="bw-chart-title">Calorías en el tiempo</div>
          <div className="bw-chart-legend">
            <span className="bw-legend-item"><span className="bw-legend-line" /> Promedio móvil 7d</span>
            <span className="bw-legend-item"><span className="bw-legend-line is-dashed" /> Meta {fmtInt(GOAL.kcal)} kcal</span>
          </div>
        </div>
        <div ref={wrapRef} className="bw-svg-wrap">
          <svg
            width={W}
            height={CAL_H}
            viewBox={`0 0 ${W} ${CAL_H}`}
            className="bw-svg"
            style={{ width: W, height: CAL_H, cursor: svgCursor, touchAction: 'none' }}
            role="img"
            aria-label="Calorías diarias y promedio móvil de 7 días"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={() => { if (!dragRef.current) setHoverIdx(null); }}
          >
            {/* Guías horizontales */}
            {[0, Math.round(GOAL.kcal / 2), GOAL.kcal].map((tick) => (
              <g key={tick}>
                <line
                  x1={PAD_L}
                  x2={W - PAD_R}
                  y1={calY(tick)}
                  y2={calY(tick)}
                  stroke={tick === GOAL.kcal ? 'var(--b-goal)' : 'var(--b-track)'}
                  strokeWidth={tick === GOAL.kcal ? 1.5 : 1}
                  strokeDasharray={tick === GOAL.kcal ? '5 4' : undefined}
                />
                <text x={PAD_L - 8} y={calY(tick) + 4} textAnchor="end" fontSize={11} fill="var(--b-ink-2)">
                  {tick === 0 ? '0' : fmtInt(tick)}
                </text>
              </g>
            ))}

            {/* Línea guía de meta */}
            <line x1={PAD_L} x2={W - PAD_R} y1={goalY} y2={goalY} stroke="var(--b-goal)" strokeWidth={1.5} strokeDasharray="5 4" />

            {/* Crosshair vertical */}
            <line x1={xFor(activeIdx)} x2={xFor(activeIdx)} y1={CAL_TOP} y2={CAL_BOT} stroke="var(--b-line-strong)" strokeWidth={1} />

            {/* Barras diarias */}
            {slice.map((d, i) => {
              const cx = xFor(i);
              const isSelected = i === activeIdx;
              const h = d.kcal !== null ? Math.max(3, CAL_BOT - calY(d.kcal)) : 3;
              const y = CAL_BOT - h;
              const fill =
                d.kcal === null
                  ? 'var(--b-bar-empty)'
                  : isSelected
                    ? 'var(--b-ink)'
                    : d.kcal > GOAL.kcal * 1.08
                      ? 'var(--b-carbs)'
                      : 'var(--b-bar)';
              return (
                <rect
                  key={d.dateId}
                  x={cx - barW / 2}
                  y={y}
                  width={barW}
                  height={h}
                  rx={Math.min(4, barW / 2)}
                  fill={fill}
                  opacity={d.kcal === null ? 0.55 : isSelected ? 1 : 0.72}
                />
              );
            })}

            {/* Promedio móvil 7d */}
            {ma7Path && (
              <path d={ma7Path} fill="none" stroke="var(--b-ink)" strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
            )}

            {/* Punto activo sobre MA7 */}
            {active.ma7Kcal !== null && (
              <circle cx={xFor(activeIdx)} cy={calY(active.ma7Kcal)} r={4.5} fill="var(--b-surface)" stroke="var(--b-ink)" strokeWidth={2.4} />
            )}
          </svg>
        </div>
      </div>

      <div className="bw-chart-divider" />

      {/* Gráfico inferior: Tendencia de peso en el mismo eje X */}
      <div className="bw-chart-block">
        <div className="bw-chart-head">
          <div className="bw-chart-title">Tendencia de peso</div>
          <div className="bw-chart-legend">
            <span className="bw-legend-item"><span className="bw-legend-line is-weight" /> Tendencia suavizada (EWMA)</span>
            {showRawDots && <span className="bw-legend-item"><span className="bw-legend-dot" /> Registro diario</span>}
          </div>
        </div>
        <div className="bw-svg-wrap">
          <svg
            width={W}
            height={WT_H}
            viewBox={`0 0 ${W} ${WT_H}`}
            className="bw-svg"
            style={{ width: W, height: WT_H, cursor: svgCursor, touchAction: 'none' }}
            role="img"
            aria-label="Tendencia de peso suavizada y registros diarios"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={() => { if (!dragRef.current) setHoverIdx(null); }}
          >
            {/* Guías de peso */}
            {[minW, (minW + maxW) / 2, maxW].map((tick) => (
              <g key={tick}>
                <line x1={PAD_L} x2={W - PAD_R} y1={wtY(tick)} y2={wtY(tick)} stroke="var(--b-track)" strokeWidth={1} />
                <text x={PAD_L - 8} y={wtY(tick) + 4} textAnchor="end" fontSize={11} fill="var(--b-ink-2)">
                  {fmtKg(tick)}
                </text>
              </g>
            ))}

            {/* Crosshair sincronizado */}
            <line x1={xFor(activeIdx)} x2={xFor(activeIdx)} y1={WT_TOP} y2={WT_BOT} stroke="var(--b-line-strong)" strokeWidth={1} />

            {/* Puntos diarios crudos */}
            {showRawDots &&
              slice.map((d, i) =>
                d.weightKg === null ? null : (
                  <circle
                    key={d.dateId}
                    cx={xFor(i)}
                    cy={wtY(d.weightKg)}
                    r={i === activeIdx ? 4.5 : slice.length > 90 ? 2.2 : 3.2}
                    fill="var(--b-protein)"
                    opacity={i === activeIdx ? 0.95 : 0.35}
                  />
                ),
              )}

            {/* Curva EWMA */}
            {trendPath && (
              <path d={trendPath} fill="none" stroke="var(--b-protein)" strokeWidth={2.8} strokeLinejoin="round" strokeLinecap="round" />
            )}

            {/* Punto activo sobre curva tendencia */}
            {active.trendKg !== null && (
              <circle cx={xFor(activeIdx)} cy={wtY(active.trendKg)} r={5} fill="var(--b-surface)" stroke="var(--b-protein)" strokeWidth={2.8} />
            )}

            {/* Eje X compartido */}
            {xTicks.map((idx) => (
              <text key={idx} x={xFor(idx)} y={WT_H - 6} textAnchor="middle" fontSize={11} fill="var(--b-ink-2)">
                {slice[idx].labelShort}
              </text>
            ))}
          </svg>
        </div>
      </div>

      {/* Deslizador de ventana sobre el historial */}
      {maxStart > 0 && (
        <div className="bw-scrubber">
          <span className="bw-quiet" style={{ fontSize: 12 }}>
            Arrastra los gráficos o usa el deslizador para mover la ventana
          </span>
          <input
            type="range"
            className="bw-range-input"
            aria-label="Posición de la ventana de tiempo en el historial"
            min={0}
            max={maxStart}
            value={windowStartIdx}
            onChange={(e) => onJumpWindow(Number(e.target.value))}
          />
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Vista: Análisis                                                            */
/* -------------------------------------------------------------------------- */

function AnalyticsView({
  days,
  onOpenDay,
}: {
  days: DayPoint[];
  onOpenDay: (dateId: string) => void;
}) {
  const [range, setRange] = useState<RangeKey>('30');
  const [endOffset, setEndOffset] = useState(0);
  const [showRawDots, setShowRawDots] = useState(true);

  const count = Number(range);
  const maxOffset = Math.max(0, days.length - count);
  const clampedOffset = Math.min(maxOffset, Math.max(0, endOffset));
  const endIdx = days.length - clampedOffset;
  const startIdx = Math.max(0, endIdx - count);
  const slice = useMemo(() => days.slice(startIdx, endIdx), [days, startIdx, endIdx]);

  const stepDays = count <= 7 ? 7 : count <= 30 ? 15 : 30;
  const shiftWindow = (deltaOffset: number) => {
    setEndOffset((cur) => Math.min(maxOffset, Math.max(0, cur + deltaOffset)));
  };

  const stats = useMemo(() => {
    const logged = slice.filter((d) => d.kcal !== null);
    const avgKcal = logged.length ? logged.reduce((s, d) => s + (d.kcal ?? 0), 0) / logged.length : 0;
    const avgP = logged.length ? logged.reduce((s, d) => s + d.p, 0) / logged.length : 0;
    const avgC = logged.length ? logged.reduce((s, d) => s + d.c, 0) / logged.length : 0;
    const avgF = logged.length ? logged.reduce((s, d) => s + d.f, 0) / logged.length : 0;
    const withinTarget = logged.filter((d) => Math.abs((d.kcal ?? 0) - GOAL.kcal) <= GOAL.kcal * 0.1).length;

    const firstTrend = slice.find((d) => d.trendKg !== null)?.trendKg ?? null;
    const lastTrend = [...slice].reverse().find((d) => d.trendKg !== null)?.trendKg ?? null;
    const deltaKg = firstTrend !== null && lastTrend !== null ? lastTrend - firstTrend : null;
    const weeklyRate = deltaKg !== null ? deltaKg / Math.max(1, count / 7) : null;

    // Promedio por día de la semana
    const dowBuckets = Array.from({ length: 7 }, () => ({ sum: 0, n: 0 }));
    logged.forEach((d) => {
      dowBuckets[d.weekday].sum += d.kcal ?? 0;
      dowBuckets[d.weekday].n += 1;
    });
    const dowAvg = dowBuckets.map((b) => (b.n ? Math.round(b.sum / b.n) : 0));

    const macroKcal = Math.max(1, avgP * 4 + avgC * 4 + avgF * 9);
    return {
      loggedCount: logged.length,
      avgKcal,
      avgP,
      avgC,
      avgF,
      adherencePct: logged.length ? Math.round((withinTarget / logged.length) * 100) : 0,
      lastTrend,
      deltaKg,
      weeklyRate,
      dowAvg,
      pPct: Math.round(((avgP * 4) / macroKcal) * 100),
      cPct: Math.round(((avgC * 4) / macroKcal) * 100),
      fPct: Math.round(((avgF * 9) / macroKcal) * 100),
    };
  }, [slice, count]);

  const dowMax = Math.max(GOAL.kcal * 1.2, ...stats.dowAvg);
  const dowGoalBottom = Math.round((GOAL.kcal / dowMax) * 116);

  return (
    <>
      <header className="bw-page-head">
        <div>
          <h1 className="bw-h1">Análisis</h1>
          <div className="bw-sub">
            {slice[0].labelShort} — {slice[slice.length - 1].labelShort} · 2026
          </div>
        </div>
        <div className="bw-controls-row">
          <div className="bw-window-nav" role="group" aria-label="Mover ventana de tiempo">
            <button
              type="button"
              className="bw-icon-btn"
              aria-label={`Retroceder ${stepDays} días`}
              disabled={clampedOffset >= maxOffset}
              onClick={() => shiftWindow(stepDays)}
            >
              <Icon d={ICONS.back} size={16} />
            </button>
            <button
              type="button"
              className="bw-btn"
              style={{ minHeight: 40, padding: '0 12px' }}
              disabled={clampedOffset === 0}
              onClick={() => setEndOffset(0)}
            >
              Hoy
            </button>
            <button
              type="button"
              className="bw-icon-btn"
              aria-label={`Avanzar ${stepDays} días`}
              disabled={clampedOffset <= 0}
              onClick={() => shiftWindow(-stepDays)}
            >
              <Icon d={ICONS.next} size={16} />
            </button>
          </div>
          <label className="bw-switch">
            <Switch.Root className="bw-switch-root" checked={showRawDots} onCheckedChange={setShowRawDots}>
              <Switch.Thumb className="bw-switch-thumb" />
            </Switch.Root>
            Puntos diarios
          </label>
          <Tabs.Root value={range} onValueChange={(v) => setRange(String(v) as RangeKey)}>
            <Tabs.List className="bw-seg" aria-label="Periodo de análisis">
              <Tabs.Tab value="7" className="bw-seg-tab">7 días</Tabs.Tab>
              <Tabs.Tab value="30" className="bw-seg-tab">30 días</Tabs.Tab>
              <Tabs.Tab value="90" className="bw-seg-tab">90 días</Tabs.Tab>
              <Tabs.Tab value="180" className="bw-seg-tab">6 meses</Tabs.Tab>
            </Tabs.List>
          </Tabs.Root>
        </div>
      </header>

      {/* Tira editorial de 4 métricas clave */}
      <section className="bw-card bw-kpi-strip" aria-label="Indicadores del periodo">
        <div className="bw-kpi">
          <span className="bw-kpi-label">Peso tendencia</span>
          <div className="bw-kpi-val">
            {stats.lastTrend !== null ? fmtKg(stats.lastTrend) : '—'}
            <span className="bw-kpi-unit">kg</span>
          </div>
          <span className="bw-kpi-meta">
            {stats.deltaKg !== null
              ? `${stats.deltaKg > 0 ? '+' : '−'}${fmtKg(Math.abs(stats.deltaKg))} kg (${stats.weeklyRate !== null ? `${stats.weeklyRate > 0 ? '+' : '−'}${Math.abs(stats.weeklyRate).toFixed(2).replace('.', ',')} kg/sem` : ''})`
              : 'Sin suficientes datos'}
          </span>
        </div>

        <div className="bw-kpi">
          <span className="bw-kpi-label">Promedio calórico</span>
          <div className="bw-kpi-val">
            {fmtInt(stats.avgKcal)}
            <span className="bw-kpi-unit">kcal</span>
          </div>
          <span className="bw-kpi-meta">
            {stats.avgKcal <= GOAL.kcal
              ? `−${fmtInt(GOAL.kcal - stats.avgKcal)} bajo meta de ${fmtInt(GOAL.kcal)}`
              : `+${fmtInt(stats.avgKcal - GOAL.kcal)} sobre meta de ${fmtInt(GOAL.kcal)}`}
          </span>
        </div>

        <div className="bw-kpi">
          <span className="bw-kpi-label">Consistencia</span>
          <div className="bw-kpi-val">
            {stats.loggedCount}
            <span className="bw-kpi-unit">/ {count} días</span>
          </div>
          <span className="bw-kpi-meta">{stats.adherencePct}% dentro de ±10% de la meta</span>
        </div>

        <div className="bw-kpi">
          <span className="bw-kpi-label">Proteína promedio</span>
          <div className="bw-kpi-val">
            {Math.round(stats.avgP)}
            <span className="bw-kpi-unit">g/día</span>
          </div>
          <span className="bw-kpi-meta">{Math.round((stats.avgP / GOAL.p) * 100)}% de tu meta ({GOAL.p} g)</span>
        </div>
      </section>

      {/* Firma visual: Timeline sincronizado Calorías ↔ Peso */}
      <SynchronizedTimeline
        slice={slice}
        showRawDots={showRawDots}
        canPan={maxOffset > 0}
        onPanDays={shiftWindow}
        onOpenDay={onOpenDay}
        totalDays={days.length}
        windowStartIdx={startIdx}
        windowCount={count}
        onJumpWindow={(nextStart) => setEndOffset(Math.max(0, days.length - count - nextStart))}
      />

      {/* Segunda fila analítica: Macros/Micros + Ritmo semanal */}
      <div className="bw-grid-2">
        <section className="bw-card bw-panel">
          <div className="bw-panel-head">
            <div className="bw-panel-title">Macros y micronutrientes</div>
            <span className="bw-quiet" style={{ fontSize: 13 }}>Promedio por día registrado</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[
              { name: 'Proteína', val: Math.round(stats.avgP), target: GOAL.p, color: 'var(--b-protein)' },
              { name: 'Carbohidratos', val: Math.round(stats.avgC), target: GOAL.c, color: 'var(--b-carbs)' },
              { name: 'Grasa', val: Math.round(stats.avgF), target: GOAL.f, color: 'var(--b-fat)' },
            ].map((m) => (
              <div key={m.name} className="bw-macro-row">
                <div className="name">{m.name}</div>
                <div className="bw-meter" aria-hidden="true">
                  <span style={{ width: pct(m.val, m.target), background: m.color }} />
                </div>
                <div className="value">
                  <strong>{m.val}</strong>
                  <span className="bw-quiet"> / {m.target} g</span>
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="bw-split-bar" role="img" aria-label={`Distribución calórica: ${stats.pPct}% proteína, ${stats.cPct}% carbohidratos, ${stats.fPct}% grasa`}>
              <span style={{ width: `${stats.pPct}%`, background: 'var(--b-protein)' }} />
              <span style={{ width: `${stats.cPct}%`, background: 'var(--b-carbs)' }} />
              <span style={{ width: `${stats.fPct}%`, background: 'var(--b-fat)' }} />
            </div>
            <div className="bw-split-legend">
              <span><i className="bw-split-dot" style={{ background: 'var(--b-protein)' }} />Proteína {stats.pPct}%</span>
              <span><i className="bw-split-dot" style={{ background: 'var(--b-carbs)' }} />Carbs {stats.cPct}%</span>
              <span><i className="bw-split-dot" style={{ background: 'var(--b-fat)' }} />Grasa {stats.fPct}%</span>
            </div>
          </div>

          <div className="bw-micro-list">
            {[
              { name: 'Fibra', val: '29 g', note: null },
              { name: 'Sodio', val: '2.180 mg', note: 'parcial' },
              { name: 'Azúcares', val: '38 g', note: 'parcial' },
              { name: 'Vitamina D', val: 'Sin datos', note: null },
            ].map((micro) => (
              <div key={micro.name} className="bw-micro-row">
                <span>{micro.name}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  {micro.note && <span className="bw-pill">{micro.note}</span>}
                  <strong className={micro.val === 'Sin datos' ? 'bw-quiet' : ''} style={{ fontWeight: micro.val === 'Sin datos' ? 400 : 600 }}>
                    {micro.val}
                  </strong>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="bw-card bw-panel">
          <div className="bw-panel-head">
            <div className="bw-panel-title">Ritmo por día de semana</div>
            <span className="bw-quiet" style={{ fontSize: 13 }}>Meta {fmtInt(GOAL.kcal)}</span>
          </div>

          <div className="bw-dow-chart" role="img" aria-label="Promedio calórico por día de la semana">
            <div className="bw-dow-goal" style={{ bottom: dowGoalBottom }} />
            {stats.dowAvg.map((val, i) => {
              const h = Math.max(6, Math.round((val / dowMax) * 116));
              return (
                <div key={WEEKDAYS[i]} className="bw-dow-col">
                  <span className="bw-dow-val">{val ? fmtInt(val) : '—'}</span>
                  <div className={`bw-dow-bar ${val > GOAL.kcal ? 'is-over' : ''}`} style={{ height: h }} />
                </div>
              );
            })}
          </div>
          <div className="bw-dow-axis" aria-hidden="true">
            {WEEKDAYS.map((w) => <span key={w}>{w}</span>)}
          </div>

          <div className="bw-quiet" style={{ fontSize: 13, borderTop: '1px solid var(--b-line)', paddingTop: 12 }}>
            Sábado y domingo promedian{' '}
            <strong style={{ color: 'var(--b-ink)' }}>
              +{fmtInt(Math.max(0, Math.round((stats.dowAvg[5] + stats.dowAvg[6]) / 2 - (stats.dowAvg[0] + stats.dowAvg[1] + stats.dowAvg[2] + stats.dowAvg[3] + stats.dowAvg[4]) / 5)))} kcal
            </strong>{' '}
            respecto a lunes–viernes en este periodo.
          </div>
        </section>
      </div>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Vista: Diario                                                              */
/* -------------------------------------------------------------------------- */

function DiaryView({
  day,
  days,
  entries,
  foods,
  onStepDay,
  onAddFood,
  onDeleteEntry,
  onOpenMeasurements,
}: {
  day: DayPoint;
  days: DayPoint[];
  entries: DiaryEntry[];
  foods: FoodItem[];
  onStepDay: (delta: number) => void;
  onAddFood: (food: FoodItem) => void;
  onDeleteEntry: (entryId: string) => void;
  onOpenMeasurements: () => void;
}) {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? foods.filter((f) => f.name.toLowerCase().includes(q)).slice(0, 6) : foods.slice(0, 5);
  }, [foods, query]);

  const totals = useMemo(
    () => entries.reduce((acc, r) => ({ kcal: acc.kcal + r.kcal, p: acc.p + r.p, c: acc.c + r.c, f: acc.f + r.f }), { kcal: 0, p: 0, c: 0, f: 0 }),
    [entries],
  );

  const left = GOAL.kcal - totals.kcal;
  const weekSlice = days.slice(-7);

  return (
    <>
      <div className="bw-cmd-wrap">
        <div className="bw-cmd">
          <span className="bw-quiet" style={{ display: 'inline-flex' }}><Icon d={ICONS.plus} /></span>
          <label htmlFor={inputId} className="sr-only">Agregar alimento al día</label>
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            placeholder="Buscar y agregar alimento al diario (ej. pollo, avena, yogur)…"
            value={query}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 160)}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && matches[0]) {
                e.preventDefault();
                onAddFood(matches[0]);
                setQuery('');
              }
            }}
          />
          <span className="bw-kbd">/</span>
        </div>

        {focused && (
          <div className="bw-cmd-menu" role="listbox" aria-label="Sugerencias de alimentos">
            {matches.length === 0 ? (
              <div className="bw-quiet" style={{ padding: '10px 12px', fontSize: 14 }}>Sin coincidencias para «{query}»</div>
            ) : (
              matches.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className="bw-cmd-option"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onAddFood(f);
                    setQuery('');
                    setFocused(false);
                  }}
                >
                  <span>
                    <strong>{f.name}</strong>{' '}
                    <span className="bw-quiet">· {f.portion}</span>
                  </span>
                  <span className="bw-quiet">{f.kcal} kcal · {f.p}P</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      <header className="bw-page-head">
        <div>
          <h1 className="bw-h1">{day.dateId === '2026-11-12' ? 'Hoy' : day.labelShort}</h1>
          <div className="bw-sub">{day.labelLong}</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="bw-icon-btn" aria-label="Día anterior" onClick={() => onStepDay(-1)}>
            <Icon d={ICONS.back} />
          </button>
          <button type="button" className="bw-icon-btn" aria-label="Día siguiente" onClick={() => onStepDay(1)}>
            <Icon d={ICONS.next} />
          </button>
        </div>
      </header>

      <div className="bw-diary-layout">
        <div className="bw-card bw-table-wrap">
          {entries.length === 0 ? (
            <div style={{ padding: '44px 24px', textAlign: 'center' }}>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>Sin registros este día</div>
              <div className="bw-quiet" style={{ fontSize: 14 }}>Usa la barra superior o presiona / para agregar un alimento.</div>
            </div>
          ) : (
            <table className="bw-table">
              <thead>
                <tr>
                  <th scope="col">Hora</th>
                  <th scope="col">Alimento</th>
                  <th scope="col">Porción</th>
                  <th scope="col" className="num">kcal</th>
                  <th scope="col" className="num">Prot.</th>
                  <th scope="col" className="num">Carb.</th>
                  <th scope="col" className="num">Grasa</th>
                  <th scope="col" className="sr-only">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((r) => (
                  <tr key={r.id}>
                    <td className="bw-display" style={{ fontWeight: 600 }}>{r.hour}</td>
                    <td style={{ fontWeight: 500 }}>{r.name}</td>
                    <td className="bw-quiet">{r.portion}</td>
                    <td className="num" style={{ fontWeight: 600 }}>{r.kcal}</td>
                    <td className="num">{r.p}</td>
                    <td className="num">{r.c}</td>
                    <td className="num">{r.f}</td>
                    <td className="num">
                      <button type="button" className="bw-row-del" aria-label={`Eliminar ${r.name}`} onClick={() => onDeleteEntry(r.id)}>
                        <Icon d={ICONS.trash} size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3}>Total del día</td>
                  <td className="num">{fmtInt(totals.kcal)}</td>
                  <td className="num">{totals.p}</td>
                  <td className="num">{totals.c}</td>
                  <td className="num">{totals.f}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          )}
        </div>

        <aside className="bw-diary-side">
          <section className="bw-card bw-panel">
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <div className="bw-kcal-hero">{fmtInt(totals.kcal)}</div>
                <div className="bw-quiet" style={{ fontSize: 13, marginTop: 4 }}>de {fmtInt(GOAL.kcal)} kcal</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 600, fontSize: 17 }}>{fmtInt(Math.abs(left))}</div>
                <div className="bw-quiet" style={{ fontSize: 13 }}>{left >= 0 ? 'te quedan' : 'sobre la meta'}</div>
              </div>
            </div>
            <div className="bw-meter is-tall" role="img" aria-label={`${Math.round((totals.kcal / GOAL.kcal) * 100)}% de la meta`}>
              <span style={{ width: pct(totals.kcal, GOAL.kcal) }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                { name: 'Proteína', v: totals.p, t: GOAL.p, c: 'var(--b-protein)' },
                { name: 'Carbohidratos', v: totals.c, t: GOAL.c, c: 'var(--b-carbs)' },
                { name: 'Grasa', v: totals.f, t: GOAL.f, c: 'var(--b-fat)' },
              ].map((m) => (
                <div key={m.name} className="bw-macro-row">
                  <div className="name">{m.name}</div>
                  <div className="bw-meter"><span style={{ width: pct(m.v, m.t), background: m.c }} /></div>
                  <div className="value"><strong>{m.v}</strong><span className="bw-quiet"> / {m.t} g</span></div>
                </div>
              ))}
            </div>
          </section>

          <section className="bw-card bw-panel" style={{ gap: 10 }}>
            <div className="bw-panel-head">
              <div className="bw-panel-title">Peso del día</div>
              <button type="button" className="bw-inspector-cta" onClick={onOpenMeasurements}>
                {day.weightKg !== null ? 'Editar' : 'Registrar'}
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <div className="bw-display" style={{ fontSize: 28, fontWeight: 700 }}>
                {day.weightKg !== null ? `${fmtKg(day.weightKg)} kg` : 'Sin registro'}
              </div>
              {day.trendKg !== null && (
                <span className="bw-quiet" style={{ fontSize: 13 }}>Tendencia {fmtKg(day.trendKg)} kg</span>
              )}
            </div>
          </section>

          <section className="bw-card bw-panel" style={{ gap: 12 }}>
            <div className="bw-panel-head">
              <div className="bw-panel-title">Últimos 7 días</div>
              <span className="bw-quiet" style={{ fontSize: 13 }}>meta {fmtInt(GOAL.kcal)}</span>
            </div>
            <div style={{ position: 'relative', height: 96, display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 8, alignItems: 'end' }}>
              <div style={{ position: 'absolute', left: 0, right: 0, bottom: 72, borderTop: '2px dashed var(--b-goal)' }} />
              {weekSlice.map((d) => {
                const h = d.kcal ? Math.max(4, Math.min(92, Math.round((d.kcal / GOAL.kcal) * 72))) : 4;
                return (
                  <div
                    key={d.dateId}
                    title={`${d.labelShort}: ${d.kcal ? `${fmtInt(d.kcal)} kcal` : 'Sin registro'}`}
                    style={{
                      height: h,
                      borderRadius: '6px 6px 2px 2px',
                      background: !d.kcal ? 'var(--b-bar-empty)' : d.dateId === day.dateId ? 'var(--b-ink)' : 'var(--b-bar)',
                    }}
                  />
                );
              })}
            </div>
            <div className="bw-dow-axis" aria-hidden="true">
              {weekSlice.map((d) => <span key={d.dateId}>{WEEKDAYS[d.weekday]}</span>)}
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Vista: Alimentos                                                           */
/* -------------------------------------------------------------------------- */

function FoodsView({
  foods,
  onCreateFood,
}: {
  foods: FoodItem[];
  onCreateFood: (food: FoodItem) => void;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'personal' | 'oficial'>('all');
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [portion, setPortion] = useState('100 g');
  const [kcal, setKcal] = useState('250');
  const [p, setP] = useState('20');
  const [c, setC] = useState('25');
  const [f, setF] = useState('8');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return foods.filter((item) => {
      if (filter !== 'all' && item.source !== filter) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [foods, query, filter]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreateFood({
      id: `custom-${Date.now()}`,
      name: name.trim(),
      portion: portion.trim() || '100 g',
      kcal: Number(kcal) || 0,
      p: Number(p) || 0,
      c: Number(c) || 0,
      f: Number(f) || 0,
      source: 'personal',
    });
    setName('');
    setOpen(false);
  };

  return (
    <>
      <header className="bw-page-head">
        <div>
          <h1 className="bw-h1">Alimentos</h1>
          <div className="bw-sub">Biblioteca personal y catálogo oficial verificado</div>
        </div>
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger className="bw-btn is-primary">
            <Icon d={ICONS.plus} size={16} /> Crear alimento
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Backdrop className="bw-dialog-backdrop" />
            <Dialog.Popup className="bw-dialog-popup">
              <Dialog.Title className="bw-display" style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>
                Nuevo alimento personal
              </Dialog.Title>
              <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="bw-field">
                  <label htmlFor="f-name">Nombre</label>
                  <input id="f-name" className="bw-input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Pan pita integral" />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="bw-field">
                    <label htmlFor="f-portion">Porción base</label>
                    <input id="f-portion" className="bw-input" value={portion} onChange={(e) => setPortion(e.target.value)} />
                  </div>
                  <div className="bw-field">
                    <label htmlFor="f-kcal">Calorías (kcal)</label>
                    <input id="f-kcal" type="number" className="bw-input" value={kcal} onChange={(e) => setKcal(e.target.value)} />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                  <div className="bw-field">
                    <label htmlFor="f-p">Prot. (g)</label>
                    <input id="f-p" type="number" className="bw-input" value={p} onChange={(e) => setP(e.target.value)} />
                  </div>
                  <div className="bw-field">
                    <label htmlFor="f-c">Carb. (g)</label>
                    <input id="f-c" type="number" className="bw-input" value={c} onChange={(e) => setC(e.target.value)} />
                  </div>
                  <div className="bw-field">
                    <label htmlFor="f-f">Grasa (g)</label>
                    <input id="f-f" type="number" className="bw-input" value={f} onChange={(e) => setF(e.target.value)} />
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
                  <Dialog.Close className="bw-btn">Cancelar</Dialog.Close>
                  <button type="submit" className="bw-btn is-primary">Guardar alimento</button>
                </div>
              </form>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </header>

      <div className="bw-controls-row">
        <div className="bw-cmd" style={{ flex: '1 1 280px', minHeight: 44, borderColor: 'var(--b-line-strong)' }}>
          <span className="bw-quiet" style={{ display: 'inline-flex' }}><Icon d={ICONS.search} size={16} /></span>
          <input type="search" placeholder="Buscar en tu biblioteca…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <Tabs.Root value={filter} onValueChange={(v) => setFilter(String(v) as 'all' | 'personal' | 'oficial')}>
          <Tabs.List className="bw-seg" aria-label="Filtrar catálogo">
            <Tabs.Tab value="all" className="bw-seg-tab">Todos ({foods.length})</Tabs.Tab>
            <Tabs.Tab value="personal" className="bw-seg-tab">Personal</Tabs.Tab>
            <Tabs.Tab value="oficial" className="bw-seg-tab">Oficial</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      </div>

      <div className="bw-card bw-table-wrap">
        <table className="bw-table">
          <thead>
            <tr>
              <th scope="col">Alimento</th>
              <th scope="col">Origen</th>
              <th scope="col">Porción</th>
              <th scope="col" className="num">kcal</th>
              <th scope="col" className="num">Prot.</th>
              <th scope="col" className="num">Carb.</th>
              <th scope="col" className="num">Grasa</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => (
              <tr key={item.id}>
                <td style={{ fontWeight: 500 }}>{item.name}</td>
                <td><span className="bw-pill">{item.source === 'personal' ? 'Personal' : 'Oficial'}</span></td>
                <td className="bw-quiet">{item.portion}</td>
                <td className="num" style={{ fontWeight: 600 }}>{item.kcal}</td>
                <td className="num">{item.p}</td>
                <td className="num">{item.c}</td>
                <td className="num">{item.f}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Vista: Mediciones                                                          */
/* -------------------------------------------------------------------------- */

function MeasurementsView({
  days,
  selectedDateId,
  onSaveWeight,
}: {
  days: DayPoint[];
  selectedDateId: string;
  onSaveWeight: (dateId: string, weightKg: number) => void;
}) {
  const current = days.find((d) => d.dateId === selectedDateId) ?? days[days.length - 1];
  const [draft, setDraft] = useState(current.weightKg ? String(current.weightKg) : '78.4');

  useEffect(() => {
    setDraft(current.weightKg ? String(current.weightKg) : '78.4');
  }, [current.dateId, current.weightKg]);

  const recent = useMemo(() => [...days].reverse().filter((d) => d.weightKg !== null).slice(0, 14), [days]);

  return (
    <>
      <header className="bw-page-head">
        <div>
          <h1 className="bw-h1">Mediciones</h1>
          <div className="bw-sub">Historial de peso diario y tendencia suavizada (EWMA)</div>
        </div>
      </header>

      <div className="bw-grid-2">
        <section className="bw-card bw-panel">
          <div className="bw-panel-head">
            <div className="bw-panel-title">Registrar peso · {current.labelShort}</div>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const v = Number(draft.replace(',', '.'));
              if (Number.isFinite(v) && v >= 20 && v <= 300) {
                onSaveWeight(current.dateId, Math.round(v * 10) / 10);
              }
            }}
            style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 12 }}
          >
            <div className="bw-field" style={{ flex: '1 1 160px' }}>
              <label htmlFor="w-input">Peso (kg)</label>
              <input id="w-input" className="bw-input" value={draft} onChange={(e) => setDraft(e.target.value)} />
            </div>
            <button type="submit" className="bw-btn is-primary">Guardar peso</button>
          </form>
          <div className="bw-quiet" style={{ fontSize: 13 }}>
            Al guardar, la tendencia suavizada en <strong>Análisis</strong> se recalcula al instante.
          </div>
        </section>

        <section className="bw-card bw-table-wrap">
          <table className="bw-table" style={{ minWidth: 380 }}>
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col" className="num">Báscula</th>
                <th scope="col" className="num">Tendencia</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((d) => (
                <tr key={d.dateId}>
                  <td>{d.labelLong}</td>
                  <td className="num" style={{ fontWeight: 600 }}>{d.weightKg !== null ? `${fmtKg(d.weightKg)} kg` : '—'}</td>
                  <td className="num" style={{ color: 'var(--b-protein)' }}>{d.trendKg !== null ? `${fmtKg(d.trendKg)} kg` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Vista: Importar (MacroFactor)                                              */
/* -------------------------------------------------------------------------- */

function ImportView() {
  const [loaded, setLoaded] = useState(false);

  return (
    <>
      <header className="bw-page-head">
        <div>
          <h1 className="bw-h1">Importar MacroFactor</h1>
          <div className="bw-sub">Ingesta idempotente (SHA-256) de exportaciones XLSX o CSV desde escritorio</div>
        </div>
      </header>

      <section className="bw-card bw-panel">
        <div className="bw-dropzone">
          <Icon d={ICONS.upload} size={28} />
          <div style={{ fontWeight: 600 }}>Arrastra tu archivo MacroFactor (.xlsx o .csv)</div>
          <div className="bw-quiet" style={{ fontSize: 14, maxWidth: 440 }}>
            Deduplicamos alimentos en tu biblioteca personal conservando su hora típica e importamos el historial exacto sin duplicar registros.
          </div>
          <button type="button" className="bw-btn is-primary" style={{ marginTop: 6 }} onClick={() => setLoaded(true)}>
            Simular archivo de exportación
          </button>
        </div>

        {loaded && (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16, paddingTop: 6 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <strong>MacroFactor-Export-2026-11.xlsx</strong>
              <span className="bw-quiet" style={{ fontSize: 13 }}>
                Huella SHA-256 verificada · 42 alimentos nuevos · 1.284 registros de comidas · 0 duplicados
              </span>
            </div>
            <button type="button" className="bw-btn" onClick={() => setLoaded(false)}>Limpiar vista previa</button>
          </div>
        )}
      </section>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Componente principal exportado                                             */
/* -------------------------------------------------------------------------- */

export function BalanceWebAnalytics() {
  const initial = useMemo(() => buildSyntheticDataset(), []);
  const [dark, setDark] = useState(false);
  const [section, setSection] = useState<Section>('analisis');
  const [days, setDays] = useState<DayPoint[]>(initial.days);
  const [diaryByDate, setDiaryByDate] = useState<Record<string, DiaryEntry[]>>(initial.diaryByDate);
  const [foods, setFoods] = useState<FoodItem[]>(INITIAL_FOODS);
  const [selectedDateId, setSelectedDateId] = useState('2026-11-12');

  const selectedIndex = useMemo(() => {
    const idx = days.findIndex((d) => d.dateId === selectedDateId);
    return idx >= 0 ? idx : days.length - 1;
  }, [days, selectedDateId]);

  const selectedDay = days[selectedIndex];

  // Calendario de Noviembre 2026 (1 nov = domingo -> 6 espacios antes de lunes)
  const novCells = useMemo(() => {
    const cells: (number | null)[] = Array.from({ length: 6 }, () => null);
    for (let d = 1; d <= 30; d++) cells.push(d);
    return cells;
  }, []);

  const novByDay = useMemo(() => {
    const map = new Map<number, DayPoint>();
    days.forEach((d) => {
      if (d.dateId.startsWith('2026-11-')) map.set(d.dayOfMonth, d);
    });
    return map;
  }, [days]);

  const handleOpenDayFromAnalytics = (dateId: string) => {
    setSelectedDateId(dateId);
    setSection('diario');
  };

  const handleStepDay = (delta: number) => {
    const nextIdx = Math.max(0, Math.min(days.length - 1, selectedIndex + delta));
    setSelectedDateId(days[nextIdx].dateId);
  };

  const handleAddFood = (food: FoodItem) => {
    const entry: DiaryEntry = {
      id: `${selectedDateId}-${Date.now()}`,
      hour: '13:00',
      foodId: food.id,
      name: food.name,
      portion: food.portion,
      kcal: food.kcal,
      p: food.p,
      c: food.c,
      f: food.f,
    };
    const nextEntries = [...(diaryByDate[selectedDateId] ?? []), entry];
    setDiaryByDate((prev) => ({ ...prev, [selectedDateId]: nextEntries }));

    const totals = nextEntries.reduce((a, r) => ({ kcal: a.kcal + r.kcal, p: a.p + r.p, c: a.c + r.c, f: a.f + r.f }), { kcal: 0, p: 0, c: 0, f: 0 });
    setDays((prev) =>
      computeDerivedSeries(
        prev.map((d) => (d.dateId === selectedDateId ? { ...d, kcal: totals.kcal, p: totals.p, c: totals.c, f: totals.f } : d)),
      ),
    );
  };

  const handleDeleteEntry = (entryId: string) => {
    const nextEntries = (diaryByDate[selectedDateId] ?? []).filter((e) => e.id !== entryId);
    setDiaryByDate((prev) => ({ ...prev, [selectedDateId]: nextEntries }));
    const totals = nextEntries.reduce((a, r) => ({ kcal: a.kcal + r.kcal, p: a.p + r.p, c: a.c + r.c, f: a.f + r.f }), { kcal: 0, p: 0, c: 0, f: 0 });
    setDays((prev) =>
      computeDerivedSeries(
        prev.map((d) =>
          d.dateId === selectedDateId
            ? { ...d, kcal: nextEntries.length ? totals.kcal : null, p: totals.p, c: totals.c, f: totals.f }
            : d,
        ),
      ),
    );
  };

  const handleSaveWeight = (dateId: string, weightKg: number) => {
    setDays((prev) => computeDerivedSeries(prev.map((d) => (d.dateId === dateId ? { ...d, weightKg } : d))));
  };

  const navItems: { id: Section; label: string; icon: string }[] = [
    { id: 'analisis', label: 'Análisis', icon: ICONS.analisis },
    { id: 'diario', label: 'Diario', icon: ICONS.diario },
    { id: 'alimentos', label: 'Alimentos', icon: ICONS.alimentos },
    { id: 'mediciones', label: 'Mediciones', icon: ICONS.mediciones },
    { id: 'importar', label: 'Importar', icon: ICONS.importar },
  ];

  return (
    <div className="bw" data-theme={dark ? 'dark' : 'light'}>
      <div className="bw-shell">
        <aside className="bw-aside">
          <div className="bw-brand">
            <span className="bw-brand-name">Balance</span>
            <span className="bw-brand-sync" title="Sincronizado en tiempo real">
              <span className="bw-brand-dot" /> Sincronizado
            </span>
          </div>

          <nav aria-label="Secciones" className="bw-nav">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className="bw-nav-btn"
                aria-current={section === item.id ? 'page' : undefined}
                onClick={() => setSection(item.id)}
              >
                <Icon d={item.icon} />
                {item.label}
              </button>
            ))}
          </nav>

          {/* Calendario mensual en sidebar */}
          <div className="bw-card bw-month">
            <div className="bw-month-head">
              <strong style={{ fontSize: 14 }}>Noviembre 2026</strong>
              <span className="bw-quiet" style={{ fontSize: 12 }}>
                {[...novByDay.values()].filter((d) => d.kcal !== null).length} días
              </span>
            </div>
            <div aria-hidden="true" className="bw-month-grid bw-quiet" style={{ textAlign: 'center', fontSize: 11 }}>
              {WEEKDAYS.map((w) => <span key={w} style={{ height: 'auto', color: 'var(--b-ink-2)' }}>{w}</span>)}
            </div>
            <div className="bw-month-grid">
              {novCells.map((d, i) => {
                if (d === null) return <span key={`e-${i}`} />;
                const dateId = `2026-11-${String(d).padStart(2, '0')}`;
                const info = novByDay.get(d);
                const isFuture = d > 12;
                const cls = [info?.kcal !== null && info ? 'is-logged' : '', isFuture ? 'is-future' : ''].filter(Boolean).join(' ');
                return (
                  <button
                    key={d}
                    type="button"
                    className={cls}
                    disabled={isFuture}
                    aria-pressed={selectedDateId === dateId}
                    aria-label={`${d} de noviembre${info?.kcal ? ', con comidas' : ''}${info?.weightKg ? ', con peso' : ''}`}
                    onClick={() => {
                      setSelectedDateId(dateId);
                      if (section === 'analisis') setSection('diario');
                    }}
                  >
                    {d}
                    {info?.weightKg !== null && info && <span aria-hidden="true" className="bw-month-weight-dot" />}
                  </button>
                );
              })}
            </div>
            <div className="bw-month-legend">
              <span><i className="bw-swatch-box" /> Comidas</span>
              <span><i className="bw-swatch-dot" /> Peso</span>
            </div>
          </div>

          <div className="bw-card bw-aside-foot">
            <label className="bw-switch">
              <Switch.Root className="bw-switch-root" checked={dark} onCheckedChange={setDark}>
                <Switch.Thumb className="bw-switch-thumb" />
              </Switch.Root>
              Tema oscuro
            </label>
          </div>
        </aside>

        <main className="bw-main">
          {section === 'analisis' && <AnalyticsView days={days} onOpenDay={handleOpenDayFromAnalytics} />}
          {section === 'diario' && (
            <DiaryView
              day={selectedDay}
              days={days}
              entries={diaryByDate[selectedDay.dateId] ?? []}
              foods={foods}
              onStepDay={handleStepDay}
              onAddFood={handleAddFood}
              onDeleteEntry={handleDeleteEntry}
              onOpenMeasurements={() => setSection('mediciones')}
            />
          )}
          {section === 'alimentos' && (
            <FoodsView foods={foods} onCreateFood={(food) => setFoods((prev) => [food, ...prev])} />
          )}
          {section === 'mediciones' && (
            <MeasurementsView days={days} selectedDateId={selectedDay.dateId} onSaveWeight={handleSaveWeight} />
          )}
          {section === 'importar' && <ImportView />}
        </main>
      </div>
    </div>
  );
}

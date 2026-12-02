import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Accordion } from '@base-ui/react/accordion';
import { Dialog } from '@base-ui/react/dialog';
import { Switch } from '@base-ui/react/switch';
import { Tabs } from '@base-ui/react/tabs';
import './BalanceWebAnalytics.css';

/* -------------------------------------------------------------------------- */
/* Tipos y catálogo de muestra                                                */
/* -------------------------------------------------------------------------- */

type Section = 'analisis' | 'diario' | 'alimentos' | 'mediciones' | 'importar';
type RangeKey = '7' | '30' | '90' | '180';
type AnalyticsLens = 'tendencia' | 'gasto' | 'corporal';
type NutrientMetric = 'kcal' | 'p' | 'c' | 'f';

type BodyMetricId = 'cintura' | 'muslo_der' | 'muslo_izq' | 'cadera' | 'pecho' | 'brazo_der' | 'cuello';

type BodyMetricDef = {
  id: BodyMetricId;
  name: string;
  group: 'Tronco' | 'Piernas' | 'Brazos';
  unit: 'cm';
};

type BodyMeasurementPoint = {
  dateId: string;
  value: number;
};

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
  tdeeKcal: number | null;
  tdeeUncertainty: number;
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

const BODY_METRICS: BodyMetricDef[] = [
  { id: 'cintura', name: 'Cintura', group: 'Tronco', unit: 'cm' },
  { id: 'muslo_der', name: 'Muslo derecho', group: 'Piernas', unit: 'cm' },
  { id: 'muslo_izq', name: 'Muslo izquierdo', group: 'Piernas', unit: 'cm' },
  { id: 'cadera', name: 'Cadera', group: 'Tronco', unit: 'cm' },
  { id: 'pecho', name: 'Pecho', group: 'Tronco', unit: 'cm' },
  { id: 'brazo_der', name: 'Brazo derecho', group: 'Brazos', unit: 'cm' },
  { id: 'cuello', name: 'Cuello', group: 'Tronco', unit: 'cm' },
];

const NUTRIENT_META: Record<NutrientMetric, { label: string; short: string; unit: string; goal: number; color: string }> = {
  kcal: { label: 'Calorías', short: 'kcal', unit: 'kcal', goal: GOAL.kcal, color: 'var(--b-bar)' },
  p: { label: 'Proteína', short: 'Prot.', unit: 'g', goal: GOAL.p, color: 'var(--b-protein)' },
  c: { label: 'Carbohidratos', short: 'Carb.', unit: 'g', goal: GOAL.c, color: 'var(--b-carbs)' },
  f: { label: 'Grasa', short: 'Grasa', unit: 'g', goal: GOAL.f, color: 'var(--b-fat)' },
};

/* Generador determinístico de 180 días terminando el 12 de noviembre de 2026 */
function buildSyntheticDataset(): {
  days: DayPoint[];
  diaryByDate: Record<string, DiaryEntry[]>;
  bodyByMetric: Record<BodyMetricId, BodyMeasurementPoint[]>;
} {
  let seed = 42071;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const end = new Date(Date.UTC(2026, 10, 12)); // Jueves 12 nov 2026
  const totalDays = 180;
  const rawDays: Omit<DayPoint, 'trendKg' | 'ma7Kcal' | 'tdeeKcal' | 'tdeeUncertainty'>[] = [];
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

  const days = computeDerivedSeries(rawDays);

  // Mediciones corporales sintéticas (1–2 veces por semana, coherentes con baja de peso)
  const metricConfigs: Record<BodyMetricId, { start: number; delta: number; noise: number }> = {
    cintura: { start: 89.2, delta: -5.4, noise: 0.45 },
    muslo_der: { start: 58.6, delta: -1.8, noise: 0.35 },
    muslo_izq: { start: 58.3, delta: -1.7, noise: 0.35 },
    cadera: { start: 98.4, delta: -3.1, noise: 0.4 },
    pecho: { start: 101.5, delta: -1.6, noise: 0.45 },
    brazo_der: { start: 35.8, delta: -0.5, noise: 0.25 },
    cuello: { start: 38.4, delta: -0.7, noise: 0.2 },
  };
  const bodyByMetric = {} as Record<BodyMetricId, BodyMeasurementPoint[]>;
  (Object.keys(metricConfigs) as BodyMetricId[]).forEach((id) => {
    const cfg = metricConfigs[id];
    const pts: BodyMeasurementPoint[] = [];
    days.forEach((d, idx) => {
      if (idx % 5 === 0 || idx === days.length - 1) {
        const p = idx / Math.max(1, days.length - 1);
        const val = cfg.start + cfg.delta * p + (rand() - 0.5) * cfg.noise;
        pts.push({ dateId: d.dateId, value: Math.round(val * 10) / 10 });
      }
    });
    bodyByMetric[id] = pts;
  });

  return { days, diaryByDate, bodyByMetric };
}

function computeDerivedSeries(raw: Omit<DayPoint, 'trendKg' | 'ma7Kcal' | 'tdeeKcal' | 'tdeeUncertainty'>[]): DayPoint[] {
  let ewma: number | null = null;
  const alpha = 0.22;

  const base = raw.map((day, idx) => {
    if (day.weightKg !== null) {
      ewma = ewma === null ? day.weightKg : ewma + alpha * (day.weightKg - ewma);
    }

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

  // Serie adaptativa de Expenditure (TDEE) usando ventana deslizante de 14 días + suavizado exponencial
  let smoothTdee = 2480;
  let uncertainty = 135;

  return base.map((day, idx) => {
    const winStart = Math.max(0, idx - 13);
    const win = base.slice(winStart, idx + 1);
    const logged = win.filter((d) => d.kcal !== null);
    const firstT = win.find((d) => d.trendKg !== null)?.trendKg ?? null;
    const lastT = [...win].reverse().find((d) => d.trendKg !== null)?.trendKg ?? null;

    if (logged.length >= 8 && firstT !== null && lastT !== null && win.length >= 7) {
      const avgIn = logged.reduce((s, d) => s + (d.kcal ?? 0), 0) / logged.length;
      const dailySlope = (lastT - firstT) / Math.max(1, win.length - 1);
      const observedTdee = Math.max(1500, Math.min(3600, avgIn - dailySlope * 7700));
      smoothTdee = smoothTdee + 0.14 * (observedTdee - smoothTdee);
      uncertainty = Math.max(48, uncertainty - 5);
    } else {
      // Días con poca data ensanchan suavemente la incertidumbre sin desplomar el gasto
      uncertainty = Math.min(180, uncertainty + 8);
    }

    return {
      ...day,
      tdeeKcal: Math.round(smoothTdee / 5) * 5,
      tdeeUncertainty: Math.round(uncertainty),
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
/* Análisis · utilidades de cálculo                                           */
/* -------------------------------------------------------------------------- */

const KCAL_PER_KG = 7700;
const GOAL_BAND = 0.1; // ±10% de tolerancia alrededor de la meta calórica

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const fmtDec = (n: number, digits = 2) =>
  n.toLocaleString('es-CL', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const signed = (n: number, fmt: (v: number) => string) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${fmt(Math.abs(n))}`;

type WindowStats = {
  days: number;
  loggedCount: number;
  weighedCount: number;
  avgKcal: number | null;
  avgP: number;
  avgC: number;
  avgF: number;
  inBandPct: number;
  proteinHitDays: number;
  lastTrend: number | null;
  weeklyRate: number | null;
  tdee: number | null;
  dowAvg: number[];
  weekendDelta: number | null;
  longestGap: number;
};

function computeWindowStats(slice: DayPoint[]): WindowStats {
  const logged = slice.filter((d) => d.kcal !== null);
  const mean = (xs: number[]) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : 0);
  const avgKcal = logged.length ? mean(logged.map((d) => d.kcal ?? 0)) : null;

  // Pendiente de la tendencia EWMA por mínimos cuadrados (kg/día)
  const pts = slice
    .map((d, i) => (d.trendKg !== null ? { x: i, y: d.trendKg } : null))
    .filter((p): p is { x: number; y: number } => p !== null);
  let slopeKgPerDay: number | null = null;
  if (pts.length >= 3) {
    const mx = mean(pts.map((p) => p.x));
    const my = mean(pts.map((p) => p.y));
    const num = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0);
    const den = pts.reduce((s, p) => s + (p.x - mx) ** 2, 0);
    slopeKgPerDay = den > 0 ? num / den : null;
  }
  // Balance energético: gasto = ingesta − (Δpeso diario × 7.700 kcal/kg)
  const tdee = avgKcal !== null && slopeKgPerDay !== null ? avgKcal - slopeKgPerDay * KCAL_PER_KG : null;

  const dowBuckets = Array.from({ length: 7 }, () => ({ sum: 0, n: 0 }));
  logged.forEach((d) => {
    dowBuckets[d.weekday].sum += d.kcal ?? 0;
    dowBuckets[d.weekday].n += 1;
  });
  const weekdayVals = logged.filter((d) => d.weekday < 5).map((d) => d.kcal ?? 0);
  const weekendVals = logged.filter((d) => d.weekday >= 5).map((d) => d.kcal ?? 0);

  let longestGap = 0;
  let run = 0;
  slice.forEach((d) => {
    run = d.kcal === null ? run + 1 : 0;
    longestGap = Math.max(longestGap, run);
  });

  return {
    days: slice.length,
    loggedCount: logged.length,
    weighedCount: slice.filter((d) => d.weightKg !== null).length,
    avgKcal,
    avgP: mean(logged.map((d) => d.p)),
    avgC: mean(logged.map((d) => d.c)),
    avgF: mean(logged.map((d) => d.f)),
    inBandPct: logged.length
      ? Math.round((logged.filter((d) => Math.abs((d.kcal ?? 0) - GOAL.kcal) <= GOAL.kcal * GOAL_BAND).length / logged.length) * 100)
      : 0,
    proteinHitDays: logged.filter((d) => d.p >= GOAL.p * 0.9).length,
    lastTrend: [...slice].reverse().find((d) => d.trendKg !== null)?.trendKg ?? null,
    weeklyRate: slopeKgPerDay !== null ? slopeKgPerDay * 7 : null,
    tdee,
    dowAvg: dowBuckets.map((b) => (b.n ? Math.round(b.sum / b.n) : 0)),
    weekendDelta: weekdayVals.length && weekendVals.length ? mean(weekendVals) - mean(weekdayVals) : null,
    longestGap,
  };
}

/* -------------------------------------------------------------------------- */
/* Lienzo compuesto: Peso (+ meta/proyección) + Nutriente elegido en mismo X  */
/* -------------------------------------------------------------------------- */

function nutrientValue(d: DayPoint, metric: NutrientMetric): number | null {
  if (d.kcal === null) return null;
  if (metric === 'kcal') return d.kcal;
  if (metric === 'p') return d.p;
  if (metric === 'c') return d.c;
  return d.f;
}

function CompositeTimeline({
  slice,
  nutrient,
  goalWeightKg,
  weeklyRate,
  showProjection,
  canPanBack,
  canPanForward,
  onPanDays,
  onOpenDay,
}: {
  slice: DayPoint[];
  nutrient: NutrientMetric;
  goalWeightKg: number;
  weeklyRate: number | null;
  showProjection: boolean;
  canPanBack: boolean;
  canPanForward: boolean;
  onPanDays: (deltaDays: number) => void;
  onOpenDay: (dateId: string) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(920);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ lastX: number; totalPx: number; accumPx: number; panning: boolean } | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.floor(entries[0].contentRect.width);
      if (w > 120) setW(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = slice.length;
  const PAD_L = 46;
  const PAD_R = 16;
  const totalPlotW = Math.max(80, W - PAD_L - PAD_R);

  // Si hay proyección hacia adelante (ventana terminando hoy y ritmo definido), reservamos 14% a la derecha
  const lastTrendVal = [...slice].reverse().find((d) => d.trendKg !== null)?.trendKg ?? null;
  const projDays = showProjection && lastTrendVal !== null && weeklyRate !== null && Math.abs(weeklyRate) >= 0.04 ? 21 : 0;
  const projW = projDays > 0 ? Math.round(totalPlotW * 0.14) : 0;
  const plotW = Math.max(60, totalPlotW - projW);
  const xFor = (i: number) => PAD_L + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const pxPerDay = plotW / Math.max(1, n - 1);

  const WT_TOP = 18;
  const WT_BOT = 214;
  const CAL_TOP = 248;
  const CAL_BOT = 328;
  const H = 354;

  const projEndWeight =
    projDays > 0 && lastTrendVal !== null && weeklyRate !== null
      ? Math.round((lastTrendVal + (weeklyRate / 7) * projDays) * 100) / 100
      : null;

  const weights = slice.flatMap((d) => [d.weightKg, d.trendKg].filter((v): v is number => v !== null));
  if (projEndWeight !== null) weights.push(projEndWeight);
  const rawMinW = weights.length ? Math.min(...weights) : 75;
  const rawMaxW = weights.length ? Math.max(...weights) : 83;
  // Incluir línea de meta en el eje si está a menos de 4 kg del rango visible
  const showGoalLine = goalWeightKg >= rawMinW - 4 && goalWeightKg <= rawMaxW + 4;
  const minW = Math.floor((Math.min(rawMinW, showGoalLine ? goalWeightKg : rawMinW) - 0.35) * 2) / 2;
  const maxW = Math.ceil((Math.max(rawMaxW, showGoalLine ? goalWeightKg : rawMaxW) + 0.35) * 2) / 2;
  const wtSpan = Math.max(1, maxW - minW);
  const wtY = (v: number) => WT_BOT - ((v - minW) / wtSpan) * (WT_BOT - WT_TOP);
  const wtTicks = [minW, (minW + maxW) / 2, maxW];

  const meta = NUTRIENT_META[nutrient];
  const nutValues = slice.map((d) => nutrientValue(d, nutrient));
  const ma7Nut = useMemo(() => {
    return nutValues.map((_, idx) => {
      let sum = 0;
      let cnt = 0;
      for (let j = Math.max(0, idx - 6); j <= idx; j++) {
        const v = nutValues[j];
        if (v !== null) {
          sum += v;
          cnt++;
        }
      }
      return cnt > 0 ? sum / cnt : null;
    });
  }, [slice, nutrient]);

  const nutMax = Math.max(meta.goal * (1 + GOAL_BAND) * 1.15, ...nutValues.map((v) => v ?? 0));
  const nutY = (v: number) => CAL_BOT - (v / nutMax) * (CAL_BOT - CAL_TOP);
  const bandTop = nutY(meta.goal * (1 + GOAL_BAND));
  const bandBot = nutY(meta.goal * (1 - GOAL_BAND));

  const linePath = (vals: (number | null)[], y: (v: number) => number) => {
    let path = '';
    vals.forEach((v, i) => {
      if (v === null) return;
      path += `${path ? 'L' : 'M'}${xFor(i).toFixed(1)} ${y(v).toFixed(1)} `;
    });
    return path.trim();
  };
  const trendPath = linePath(slice.map((d) => d.trendKg), wtY);
  const ma7Path = linePath(ma7Nut, nutY);

  const xTicks = useMemo(() => {
    const count = n <= 7 ? n : Math.max(3, Math.min(7, Math.floor(plotW / 120)));
    const out: number[] = [];
    for (let k = 0; k < count; k++) {
      const idx = Math.round((k / Math.max(1, count - 1)) * (n - 1));
      if (!out.includes(idx)) out.push(idx);
    }
    return out;
  }, [n, plotW]);

  const indexFromClientX = (clientX: number) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    const ratio = (clientX - rect.left - PAD_L) / plotW;
    return Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1))));
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { lastX: e.clientX, totalPx: 0, accumPx: 0, panning: false };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d) {
      setHoverIdx(indexFromClientX(e.clientX));
      return;
    }
    const dx = e.clientX - d.lastX;
    d.lastX = e.clientX;
    d.totalPx += Math.abs(dx);
    if (!d.panning && d.totalPx >= 5 && (canPanBack || canPanForward)) {
      d.panning = true;
      setDragging(true);
    }
    if (!d.panning) return;
    d.accumPx += dx;
    const step = Math.max(4, pxPerDay);
    const wholeDays = Math.trunc(d.accumPx / step);
    if (wholeDays !== 0) {
      d.accumPx -= wholeDays * step;
      onPanDays(wholeDays);
    }
  };

  const endDrag = (e: React.PointerEvent<SVGSVGElement>, commit: boolean) => {
    const d = dragRef.current;
    dragRef.current = null;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (commit && d && d.totalPx < 5) onOpenDay(slice[indexFromClientX(e.clientX)].dateId);
    else setHoverIdx(indexFromClientX(e.clientX));
  };

  const handleKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    const cur = hoverIdx ?? n - 1;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const next = cur + (e.key === 'ArrowLeft' ? -1 : 1);
      if (next < 0 && canPanBack) onPanDays(1);
      else if (next > n - 1 && canPanForward) onPanDays(-1);
      else setHoverIdx(Math.max(0, Math.min(n - 1, next)));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      onOpenDay(slice[cur].dateId);
    } else if (e.key === 'Escape') {
      setHoverIdx(null);
    }
  };

  const active = hoverIdx !== null && hoverIdx < n ? slice[hoverIdx] : null;
  const activeNutVal = hoverIdx !== null && hoverIdx < n ? nutValues[hoverIdx] : null;
  const ax = hoverIdx !== null ? xFor(hoverIdx) : 0;
  const flip = ax + 250 > W;
  const nutDelta = activeNutVal !== null ? activeNutVal - meta.goal : null;
  const barW = Math.max(1.5, Math.min(9, pxPerDay * 0.48));
  const rawR = n > 90 ? 2 : n > 30 ? 2.6 : 3.4;

  const projStartX = xFor(n - 1);
  const projEndX = PAD_L + totalPlotW;

  return (
    <div ref={wrapRef} className={`bw-canvas ${dragging ? 'is-dragging' : ''} ${canPanBack || canPanForward ? 'is-pannable' : ''}`}>
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        className="bw-svg"
        style={{ width: W, height: H, touchAction: 'pan-y' }}
        tabIndex={0}
        role="img"
        aria-label={`Tendencia de peso y ${meta.label} del ${slice[0].labelShort} al ${slice[n - 1].labelShort}.`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => endDrag(e, true)}
        onPointerCancel={(e) => endDrag(e, false)}
        onPointerLeave={() => { if (!dragRef.current) setHoverIdx(null); }}
        onKeyDown={handleKeyDown}
        onBlur={() => setHoverIdx(null)}
      >
        {/* Guías de peso */}
        {wtTicks.map((t) => (
          <g key={t}>
            <line x1={PAD_L} x2={W - PAD_R} y1={wtY(t)} y2={wtY(t)} stroke="var(--b-track)" strokeWidth={1} />
            <text x={PAD_L - 10} y={wtY(t) + 4} textAnchor="end" className="bw-axis-text">{fmtKg(t)}</text>
          </g>
        ))}

        {/* Línea horizontal de Meta de peso */}
        {showGoalLine && (
          <g>
            <line
              x1={PAD_L}
              x2={W - PAD_R}
              y1={wtY(goalWeightKg)}
              y2={wtY(goalWeightKg)}
              stroke="var(--b-ink-2)"
              strokeOpacity={0.5}
              strokeWidth={1.25}
              strokeDasharray="4 4"
            />
            <text x={W - PAD_R} y={wtY(goalWeightKg) - 5} textAnchor="end" className="bw-axis-text">
              Meta {fmtKg(goalWeightKg)} kg
            </text>
          </g>
        )}

        {/* Proyección punteada + cono de incertidumbre (solo cuando termina en hoy) */}
        {projDays > 0 && lastTrendVal !== null && projEndWeight !== null && (
          <g>
            <polygon
              points={`${projStartX},${wtY(lastTrendVal)} ${projEndX},${wtY(projEndWeight + 0.35)} ${projEndX},${wtY(projEndWeight - 0.35)}`}
              fill="var(--b-protein)"
              opacity={0.09}
            />
            <line
              x1={projStartX}
              y1={wtY(lastTrendVal)}
              x2={projEndX}
              y2={wtY(projEndWeight)}
              stroke="var(--b-protein)"
              strokeWidth={2}
              strokeDasharray="5 4"
              opacity={0.85}
            />
            <circle cx={projEndX} cy={wtY(projEndWeight)} r={3.5} fill="var(--b-protein)" opacity={0.85} />
            <text x={projEndX} y={H - 6} textAnchor="end" className="bw-axis-text">
              +{projDays}d
            </text>
          </g>
        )}

        {/* Banda de tolerancia de meta del nutriente (±10%) */}
        <rect x={PAD_L} y={bandTop} width={plotW} height={Math.max(1, bandBot - bandTop)} fill={meta.color} opacity={0.14} rx={3} />
        <text x={PAD_L - 10} y={(bandTop + bandBot) / 2 + 4} textAnchor="end" className="bw-axis-text">
          {fmtInt(meta.goal)}
        </text>

        {/* Crosshair compartido */}
        {active && <line x1={ax} x2={ax} y1={WT_TOP - 6} y2={CAL_BOT} stroke="var(--b-line-strong)" strokeWidth={1} />}

        {/* Barras finas del nutriente elegido */}
        {slice.map((d, i) => {
          const val = nutValues[i];
          if (val === null) {
            return <rect key={d.dateId} x={xFor(i) - barW / 2} y={CAL_BOT - 2} width={barW} height={2} fill="var(--b-bar-empty)" />;
          }
          const isActive = active?.dateId === d.dateId;
          const overKcal = nutrient === 'kcal' && val > meta.goal * (1 + GOAL_BAND);
          const barFill = isActive ? 'var(--b-ink)' : overKcal ? 'var(--b-carbs)' : meta.color;
          return (
            <rect
              key={d.dateId}
              x={xFor(i) - barW / 2}
              y={nutY(val)}
              width={barW}
              height={Math.max(2, CAL_BOT - nutY(val))}
              rx={Math.min(2, barW / 2)}
              fill={barFill}
              opacity={isActive ? 1 : active ? 0.45 : 0.72}
            />
          );
        })}

        {/* Promedio móvil 7d */}
        {ma7Path && <path d={ma7Path} fill="none" stroke="var(--b-ink)" strokeOpacity={0.55} strokeWidth={1.5} strokeLinejoin="round" />}

        {/* Báscula diaria */}
        {slice.map((d, i) =>
          d.weightKg === null ? null : (
            <circle key={d.dateId} cx={xFor(i)} cy={wtY(d.weightKg)} r={rawR} fill="var(--b-protein)" opacity={0.25} />
          ),
        )}

        {/* Tendencia EWMA */}
        {trendPath && (
          <path d={trendPath} fill="none" stroke="var(--b-protein)" strokeWidth={2.75} strokeLinejoin="round" strokeLinecap="round" />
        )}

        {/* Marcadores activos */}
        {active && active.weightKg !== null && (
          <circle cx={ax} cy={wtY(active.weightKg)} r={rawR + 1} fill="var(--b-protein)" opacity={0.7} />
        )}
        {active && active.trendKg !== null && (
          <circle cx={ax} cy={wtY(active.trendKg)} r={5} fill="var(--b-surface)" stroke="var(--b-protein)" strokeWidth={2.75} />
        )}

        {/* Eje X compartido */}
        {xTicks.map((idx) => (
          <text
            key={idx}
            x={xFor(idx)}
            y={H - 6}
            textAnchor={idx === 0 && n > 1 ? 'start' : idx === n - 1 && n > 1 && projDays === 0 ? 'end' : 'middle'}
            className="bw-axis-text"
          >
            {slice[idx].labelShort}
          </text>
        ))}
      </svg>

      {active && !dragging && (
        <div
          className="bw-tip"
          style={{ left: ax, transform: flip ? 'translateX(calc(-100% - 14px))' : 'translateX(14px)' }}
          aria-hidden="true"
        >
          <div className="bw-tip-date">{cap(active.labelLong)}</div>
          <div className="bw-tip-row">
            <span className="bw-tip-key"><i className="bw-tip-swatch is-trend" />Tendencia</span>
            <strong>{active.trendKg !== null ? `${fmtKg(active.trendKg)} kg` : '—'}</strong>
          </div>
          <div className="bw-tip-row">
            <span className="bw-tip-key"><i className="bw-tip-swatch is-raw" />Báscula</span>
            <span>{active.weightKg !== null ? `${fmtKg(active.weightKg)} kg` : 'Sin pesaje'}</span>
          </div>
          <div className="bw-tip-row">
            <span className="bw-tip-key"><i className="bw-tip-swatch" style={{ background: meta.color, borderRadius: 2 }} />{meta.label}</span>
            <span>
              {activeNutVal !== null ? <strong>{fmtInt(activeNutVal)} {meta.unit}</strong> : 'Sin registro'}
              {nutDelta !== null && <span className="bw-quiet"> {signed(nutDelta, fmtInt)}</span>}
            </span>
          </div>
          {active.kcal !== null && (
            <div className="bw-tip-macros">
              <span><i style={{ background: 'var(--b-protein)' }} />{active.p} g P</span>
              <span><i style={{ background: 'var(--b-carbs)' }} />{active.c} g C</span>
              <span><i style={{ background: 'var(--b-fat)' }} />{active.f} g G</span>
            </div>
          )}
          <div className="bw-tip-hint">Click para abrir día en Diario</div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Lente 2: Gasto energético (TDEE) + Balance diario divergente               */
/* -------------------------------------------------------------------------- */

function ExpenditureTimeline({
  slice,
  canPanBack,
  canPanForward,
  onPanDays,
  onOpenDay,
}: {
  slice: DayPoint[];
  canPanBack: boolean;
  canPanForward: boolean;
  onPanDays: (deltaDays: number) => void;
  onOpenDay: (dateId: string) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(920);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ lastX: number; totalPx: number; accumPx: number; panning: boolean } | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.floor(entries[0].contentRect.width);
      if (w > 120) setW(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = slice.length;
  const PAD_L = 48;
  const PAD_R = 16;
  const plotW = Math.max(80, W - PAD_L - PAD_R);
  const xFor = (i: number) => PAD_L + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const pxPerDay = plotW / Math.max(1, n - 1);

  const TDEE_TOP = 18;
  const TDEE_BOT = 198;
  const BAL_TOP = 236;
  const BAL_BOT = 326;
  const BAL_MID = (BAL_TOP + BAL_BOT) / 2;
  const H = 354;

  const tdeeVals = slice.flatMap((d) => (d.tdeeKcal !== null ? [d.tdeeKcal - d.tdeeUncertainty, d.tdeeKcal + d.tdeeUncertainty] : []));
  const minT = tdeeVals.length ? Math.floor((Math.min(...tdeeVals) - 40) / 50) * 50 : 2100;
  const maxT = tdeeVals.length ? Math.ceil((Math.max(...tdeeVals) + 40) / 50) * 50 : 2700;
  const tSpan = Math.max(150, maxT - minT);
  const tY = (v: number) => TDEE_BOT - ((v - minT) / tSpan) * (TDEE_BOT - TDEE_TOP);
  const tTicks = [minT, Math.round((minT + maxT) / 2), maxT];

  const balances = slice.map((d) => (d.kcal !== null && d.tdeeKcal !== null ? d.kcal - d.tdeeKcal : null));
  const maxAbsBal = Math.max(450, ...balances.map((b) => (b !== null ? Math.abs(b) : 0)));
  const balY = (v: number) => BAL_MID - (v / maxAbsBal) * ((BAL_BOT - BAL_TOP) / 2 - 4);

  const tdeePath = slice
    .map((d, i) => (d.tdeeKcal !== null ? `${i === 0 ? 'M' : 'L'}${xFor(i).toFixed(1)} ${tY(d.tdeeKcal).toFixed(1)}` : ''))
    .filter(Boolean)
    .join(' ');

  const bandPolygon = useMemo(() => {
    const upper: string[] = [];
    const lower: string[] = [];
    slice.forEach((d, i) => {
      if (d.tdeeKcal === null) return;
      const x = xFor(i).toFixed(1);
      upper.push(`${x},${tY(d.tdeeKcal + d.tdeeUncertainty).toFixed(1)}`);
      lower.unshift(`${x},${tY(d.tdeeKcal - d.tdeeUncertainty).toFixed(1)}`);
    });
    return [...upper, ...lower].join(' ');
  }, [slice, minT, maxT, W]);

  const xTicks = useMemo(() => {
    const count = n <= 7 ? n : Math.max(3, Math.min(7, Math.floor(plotW / 120)));
    const out: number[] = [];
    for (let k = 0; k < count; k++) {
      const idx = Math.round((k / Math.max(1, count - 1)) * (n - 1));
      if (!out.includes(idx)) out.push(idx);
    }
    return out;
  }, [n, plotW]);

  const indexFromClientX = (clientX: number) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    const ratio = (clientX - rect.left - PAD_L) / plotW;
    return Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1))));
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { lastX: e.clientX, totalPx: 0, accumPx: 0, panning: false };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d) {
      setHoverIdx(indexFromClientX(e.clientX));
      return;
    }
    const dx = e.clientX - d.lastX;
    d.lastX = e.clientX;
    d.totalPx += Math.abs(dx);
    if (!d.panning && d.totalPx >= 5 && (canPanBack || canPanForward)) {
      d.panning = true;
      setDragging(true);
    }
    if (!d.panning) return;
    d.accumPx += dx;
    const step = Math.max(4, pxPerDay);
    const wholeDays = Math.trunc(d.accumPx / step);
    if (wholeDays !== 0) {
      d.accumPx -= wholeDays * step;
      onPanDays(wholeDays);
    }
  };

  const endDrag = (e: React.PointerEvent<SVGSVGElement>, commit: boolean) => {
    const d = dragRef.current;
    dragRef.current = null;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (commit && d && d.totalPx < 5) onOpenDay(slice[indexFromClientX(e.clientX)].dateId);
    else setHoverIdx(indexFromClientX(e.clientX));
  };

  const active = hoverIdx !== null && hoverIdx < n ? slice[hoverIdx] : null;
  const activeBal = hoverIdx !== null && hoverIdx < n ? balances[hoverIdx] : null;
  const ax = hoverIdx !== null ? xFor(hoverIdx) : 0;
  const flip = ax + 250 > W;
  const barW = Math.max(1.5, Math.min(9, pxPerDay * 0.48));

  return (
    <div ref={wrapRef} className={`bw-canvas ${dragging ? 'is-dragging' : ''} ${canPanBack || canPanForward ? 'is-pannable' : ''}`}>
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        className="bw-svg"
        style={{ width: W, height: H, touchAction: 'pan-y' }}
        role="img"
        aria-label="Evolución del gasto energético estimado y balance diario"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => endDrag(e, true)}
        onPointerCancel={(e) => endDrag(e, false)}
        onPointerLeave={() => { if (!dragRef.current) setHoverIdx(null); }}
      >
        {tTicks.map((t) => (
          <g key={t}>
            <line x1={PAD_L} x2={W - PAD_R} y1={tY(t)} y2={tY(t)} stroke="var(--b-track)" strokeWidth={1} />
            <text x={PAD_L - 10} y={tY(t) + 4} textAnchor="end" className="bw-axis-text">{fmtInt(t)}</text>
          </g>
        ))}

        {/* Banda de incertidumbre del modelo */}
        {bandPolygon && <polygon points={bandPolygon} fill="var(--b-protein)" opacity={0.12} />}

        {/* Curva TDEE */}
        {tdeePath && <path d={tdeePath} fill="none" stroke="var(--b-ink)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />}

        {/* Línea base 0 kcal del balance */}
        <line x1={PAD_L} x2={W - PAD_R} y1={BAL_MID} y2={BAL_MID} stroke="var(--b-line-strong)" strokeWidth={1} />
        <text x={PAD_L - 10} y={BAL_MID + 4} textAnchor="end" className="bw-axis-text">0</text>

        {active && <line x1={ax} x2={ax} y1={TDEE_TOP - 6} y2={BAL_BOT} stroke="var(--b-line-strong)" strokeWidth={1} />}

        {/* Barras divergentes de balance energético (Ingesta − Gasto) */}
        {slice.map((d, i) => {
          const b = balances[i];
          if (b === null) return null;
          const isActive = active?.dateId === d.dateId;
          const y1 = Math.min(BAL_MID, balY(b));
          const h = Math.max(2, Math.abs(balY(b) - BAL_MID));
          const fill = isActive ? 'var(--b-ink)' : b <= 0 ? 'var(--b-protein)' : 'var(--b-carbs)';
          return (
            <rect
              key={d.dateId}
              x={xFor(i) - barW / 2}
              y={y1}
              width={barW}
              height={h}
              rx={Math.min(2, barW / 2)}
              fill={fill}
              opacity={isActive ? 1 : active ? 0.45 : 0.72}
            />
          );
        })}

        {active && active.tdeeKcal !== null && (
          <circle cx={ax} cy={tY(active.tdeeKcal)} r={4.5} fill="var(--b-surface)" stroke="var(--b-ink)" strokeWidth={2.5} />
        )}

        {xTicks.map((idx) => (
          <text
            key={idx}
            x={xFor(idx)}
            y={H - 6}
            textAnchor={idx === 0 && n > 1 ? 'start' : idx === n - 1 && n > 1 ? 'end' : 'middle'}
            className="bw-axis-text"
          >
            {slice[idx].labelShort}
          </text>
        ))}
      </svg>

      {active && !dragging && (
        <div
          className="bw-tip"
          style={{ left: ax, transform: flip ? 'translateX(calc(-100% - 14px))' : 'translateX(14px)' }}
          aria-hidden="true"
        >
          <div className="bw-tip-date">{cap(active.labelLong)}</div>
          <div className="bw-tip-row">
            <span className="bw-tip-key"><i className="bw-tip-swatch" style={{ background: 'var(--b-ink)' }} />Gasto (TDEE)</span>
            <strong>{active.tdeeKcal !== null ? `${fmtInt(active.tdeeKcal)} kcal` : '—'}</strong>
          </div>
          <div className="bw-tip-row">
            <span className="bw-tip-key"><i className="bw-tip-swatch is-kcal" />Ingesta</span>
            <span>{active.kcal !== null ? `${fmtInt(active.kcal)} kcal` : 'Sin registro'}</span>
          </div>
          <div className="bw-tip-row">
            <span className="bw-tip-key"><i className="bw-tip-swatch is-trend" />Balance</span>
            <strong>{activeBal !== null ? `${signed(Math.round(activeBal), fmtInt)} kcal` : '—'}</strong>
          </div>
          <div className="bw-tip-hint">Incertidumbre ±{active.tdeeUncertainty} kcal · Click abre Diario</div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Lente 3: Mediciones corporales (maestro-detalle escalable)                 */
/* -------------------------------------------------------------------------- */

function MiniSparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <span className="bw-quiet" style={{ fontSize: 11 }}>—</span>;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(0.2, max - min);
  const w = 48;
  const h = 18;
  const pts = values
    .map((v, i) => `${((i / (values.length - 1)) * w).toFixed(1)},${(h - 2 - ((v - min) / span) * (h - 4)).toFixed(1)}`)
    .join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" style={{ flex: 'none' }}>
      <polyline points={pts} fill="none" stroke="var(--b-protein)" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function BodyMeasurementsLens({
  slice,
  bodyByMetric,
  onLogMeasurement,
}: {
  slice: DayPoint[];
  bodyByMetric: Record<BodyMetricId, BodyMeasurementPoint[]>;
  onLogMeasurement: (metricId: BodyMetricId, dateId: string, value: number) => void;
}) {
  const [selectedId, setSelectedId] = useState<BodyMetricId>('cintura');
  const [compareId, setCompareId] = useState<BodyMetricId | 'weight' | null>(null);
  const [search, setSearch] = useState('');
  const [draftVal, setDraftVal] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.floor(entries[0].contentRect.width);
      if (w > 120) setW(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const startDate = slice[0].dateId;
  const endDate = slice[slice.length - 1].dateId;
  const dateIndex = useMemo(() => new Map(slice.map((d, i) => [d.dateId, i])), [slice]);

  const metricSummaries = useMemo(() => {
    return BODY_METRICS.map((def) => {
      const all = bodyByMetric[def.id] ?? [];
      const inWin = all.filter((p) => p.dateId >= startDate && p.dateId <= endDate);
      const latest = inWin.at(-1) ?? all.at(-1) ?? null;
      const first = inWin[0] ?? null;
      const delta = latest && first && inWin.length >= 2 ? latest.value - first.value : null;
      return { def, inWin, latest, delta };
    });
  }, [bodyByMetric, startDate, endDate]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? metricSummaries.filter((m) => m.def.name.toLowerCase().includes(q) || m.def.group.toLowerCase().includes(q)) : metricSummaries;
  }, [metricSummaries, search]);

  const current = metricSummaries.find((m) => m.def.id === selectedId) ?? metricSummaries[0];
  useEffect(() => {
    setDraftVal(current.latest ? String(current.latest.value) : '');
  }, [current.def.id, current.latest?.value]);

  const compareSeries = useMemo(() => {
    if (!compareId) return null;
    if (compareId === 'weight') {
      return {
        label: 'Peso tendencia',
        unit: 'kg',
        points: slice.filter((d) => d.trendKg !== null).map((d) => ({ dateId: d.dateId, value: d.trendKg! })),
      };
    }
    const def = BODY_METRICS.find((m) => m.id === compareId);
    const pts = (bodyByMetric[compareId] ?? []).filter((p) => p.dateId >= startDate && p.dateId <= endDate);
    return def ? { label: def.name, unit: def.unit, points: pts } : null;
  }, [compareId, slice, bodyByMetric, startDate, endDate]);

  // Coordenadas del gráfico principal
  const PAD_L = 46;
  const PAD_R = 16;
  const TOP = 18;
  const BOT = 228;
  const H = 256;
  const plotW = Math.max(80, W - PAD_L - PAD_R);
  const n = Math.max(1, slice.length - 1);
  const xForDate = (dateId: string) => {
    const idx = dateIndex.get(dateId) ?? 0;
    return PAD_L + (idx / n) * plotW;
  };

  const vals = current.inWin.map((p) => p.value);
  const minV = vals.length ? Math.floor((Math.min(...vals) - 0.5) * 2) / 2 : 50;
  const maxV = vals.length ? Math.ceil((Math.max(...vals) + 0.5) * 2) / 2 : 90;
  const spanV = Math.max(1, maxV - minV);
  const yFor = (v: number) => BOT - ((v - minV) / spanV) * (BOT - TOP);
  const yTicks = [minV, (minV + maxV) / 2, maxV];

  const mainPath = current.inWin
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${xForDate(p.dateId).toFixed(1)} ${yFor(p.value).toFixed(1)}`)
    .join(' ');

  const comparePath = useMemo(() => {
    if (!compareSeries || compareSeries.points.length < 2) return '';
    const cVals = compareSeries.points.map((p) => p.value);
    const cMin = Math.min(...cVals);
    const cMax = Math.max(...cVals);
    const cSpan = Math.max(0.4, cMax - cMin);
    const cy = (v: number) => BOT - ((v - cMin) / cSpan) * (BOT - TOP);
    return compareSeries.points
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${xForDate(p.dateId).toFixed(1)} ${cy(p.value).toFixed(1)}`)
      .join(' ');
  }, [compareSeries, dateIndex, plotW, n]);

  const activePt = hoverIdx !== null && current.inWin[hoverIdx] ? current.inWin[hoverIdx] : null;
  const ax = activePt ? xForDate(activePt.dateId) : 0;
  const flip = ax + 210 > W;

  return (
    <div className="bw-body-layout">
      {/* Columna izquierda: lista escalable de mediciones */}
      <aside className="bw-card bw-body-list-card">
        <div className="bw-body-search">
          <Icon d={ICONS.search} size={15} />
          <input
            type="search"
            placeholder="Filtrar zona (cintura, muslo…)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="bw-body-list" role="listbox" aria-label="Zonas corporales">
          {filteredList.map(({ def, inWin, latest, delta }) => {
            const selected = def.id === current.def.id;
            return (
              <button
                key={def.id}
                type="button"
                role="option"
                aria-selected={selected}
                className={`bw-body-item ${selected ? 'is-selected' : ''}`}
                onClick={() => {
                  setSelectedId(def.id);
                  setHoverIdx(null);
                  if (compareId === def.id) setCompareId(null);
                }}
              >
                <span className="bw-body-item-main">
                  <strong>{def.name}</strong>
                  <span className="bw-quiet" style={{ fontSize: 12 }}>
                    {latest ? `${fmtKg(latest.value)} cm` : '—'}
                    {delta !== null ? ` · ${signed(delta, fmtKg)} cm` : ''}
                  </span>
                </span>
                <MiniSparkline values={inWin.map((p) => p.value)} />
              </button>
            );
          })}
        </div>
      </aside>

      {/* Columna derecha: veredicto + gráfico + registro rápido */}
      <div className="bw-body-detail">
        <section className="bw-verdict" style={{ gap: 10 }}>
          <p className="bw-verdict-lead" style={{ fontSize: 'clamp(22px, 2.1vw, 30px)' }}>
            {current.delta !== null && current.latest ? (
              <>
                <strong>{current.def.name}</strong> cambió <em>{signed(current.delta, fmtKg)} cm</em> en este periodo (actual: {fmtKg(current.latest.value)} cm).
              </>
            ) : (
              <>
                <strong>{current.def.name}</strong>: {current.latest ? `${fmtKg(current.latest.value)} cm` : 'sin registros en el periodo'}.
              </>
            )}
          </p>
          <div className="bw-compare-row">
            <span className="bw-quiet" style={{ fontSize: 13 }}>Comparar con:</span>
            {(['weight', ...BODY_METRICS.filter((m) => m.id !== current.def.id).slice(0, 3).map((m) => m.id)] as (BodyMetricId | 'weight')[]).map((cid) => {
              const label = cid === 'weight' ? 'Peso tendencia' : BODY_METRICS.find((m) => m.id === cid)?.name ?? cid;
              const on = compareId === cid;
              return (
                <button
                  key={cid}
                  type="button"
                  className={`bw-chip-btn ${on ? 'is-on' : ''}`}
                  aria-pressed={on}
                  onClick={() => setCompareId(on ? null : cid)}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </section>

        <section className="bw-card bw-evidence">
          <div className="bw-evidence-head">
            <div className="bw-chart-legend">
              <span className="bw-legend-item"><span className="bw-legend-line is-weight" /> {current.def.name} (cm)</span>
              {compareSeries && (
                <span className="bw-legend-item">
                  <span className="bw-legend-line" style={{ background: 'var(--b-carbs)' }} /> {compareSeries.label} (escala relativa)
                </span>
              )}
            </div>
          </div>

          <div ref={wrapRef} className="bw-canvas">
            <svg
              width={W}
              height={H}
              viewBox={`0 0 ${W} ${H}`}
              className="bw-svg"
              style={{ width: W, height: H }}
              role="img"
              aria-label={`Evolución de ${current.def.name}`}
              onPointerMove={(e) => {
                if (!current.inWin.length) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const mx = e.clientX - rect.left;
                let best = 0;
                let bestDist = Infinity;
                current.inWin.forEach((p, idx) => {
                  const dist = Math.abs(xForDate(p.dateId) - mx);
                  if (dist < bestDist) {
                    bestDist = dist;
                    best = idx;
                  }
                });
                setHoverIdx(best);
              }}
              onPointerLeave={() => setHoverIdx(null)}
            >
              {yTicks.map((t) => (
                <g key={t}>
                  <line x1={PAD_L} x2={W - PAD_R} y1={yFor(t)} y2={yFor(t)} stroke="var(--b-track)" strokeWidth={1} />
                  <text x={PAD_L - 10} y={yFor(t) + 4} textAnchor="end" className="bw-axis-text">{fmtKg(t)}</text>
                </g>
              ))}

              {comparePath && (
                <path d={comparePath} fill="none" stroke="var(--b-carbs)" strokeWidth={1.8} strokeDasharray="4 4" opacity={0.85} />
              )}

              {mainPath && (
                <path d={mainPath} fill="none" stroke="var(--b-protein)" strokeWidth={2.6} strokeLinejoin="round" strokeLinecap="round" />
              )}

              {activePt && <line x1={ax} x2={ax} y1={TOP} y2={BOT} stroke="var(--b-line-strong)" strokeWidth={1} />}

              {current.inWin.map((p, i) => (
                <circle
                  key={p.dateId}
                  cx={xForDate(p.dateId)}
                  cy={yFor(p.value)}
                  r={hoverIdx === i ? 5 : 3.2}
                  fill={hoverIdx === i ? 'var(--b-surface)' : 'var(--b-protein)'}
                  stroke={hoverIdx === i ? 'var(--b-protein)' : 'none'}
                  strokeWidth={2.5}
                />
              ))}

              <text x={PAD_L} y={H - 6} textAnchor="start" className="bw-axis-text">{slice[0].labelShort}</text>
              <text x={W - PAD_R} y={H - 6} textAnchor="end" className="bw-axis-text">{slice[slice.length - 1].labelShort}</text>
            </svg>

            {activePt && (
              <div
                className="bw-tip"
                style={{ left: ax, transform: flip ? 'translateX(calc(-100% - 14px))' : 'translateX(14px)' }}
                aria-hidden="true"
              >
                <div className="bw-tip-date">{activePt.dateId}</div>
                <div className="bw-tip-row">
                  <span className="bw-tip-key"><i className="bw-tip-swatch is-trend" />{current.def.name}</span>
                  <strong>{fmtKg(activePt.value)} cm</strong>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Registro rápido inline */}
        <form
          className="bw-card bw-body-quicklog"
          onSubmit={(e) => {
            e.preventDefault();
            const v = Number(draftVal.replace(',', '.'));
            if (Number.isFinite(v) && v >= 15 && v <= 220) {
              onLogMeasurement(current.def.id, endDate, Math.round(v * 10) / 10);
            }
          }}
        >
          <span style={{ fontWeight: 500, fontSize: 14 }}>Registrar {current.def.name.toLowerCase()} ({slice[slice.length - 1].labelShort})</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              className="bw-input"
              style={{ width: 96, minHeight: 36 }}
              aria-label={`Valor de ${current.def.name} en cm`}
              value={draftVal}
              onChange={(e) => setDraftVal(e.target.value)}
            />
            <span className="bw-quiet" style={{ fontSize: 13 }}>cm</span>
            <button type="submit" className="bw-btn is-primary" style={{ minHeight: 36, padding: '0 14px' }}>
              Guardar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Mini indicadores para Insights                                             */
/* -------------------------------------------------------------------------- */

function MiniBars({ values, goal }: { values: number[]; goal: number }) {
  const max = Math.max(goal * 1.2, ...values);
  const w = 64;
  const h = 26;
  const bw = w / values.length - 3;
  const goalY = h - (goal / max) * h;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="bw-mini">
      <line x1={0} x2={w} y1={goalY} y2={goalY} stroke="var(--b-goal)" strokeOpacity={0.6} />
      {values.map((v, i) => {
        const bh = Math.max(2, (v / max) * h);
        return (
          <rect key={i} x={i * (bw + 3) + 1.5} y={h - bh} width={bw} height={bh} rx={1.5} fill={i >= 5 ? 'var(--b-carbs)' : 'var(--b-bar)'} />
        );
      })}
    </svg>
  );
}

function MiniRing({ ratio }: { ratio: number }) {
  const r = 10;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, ratio));
  return (
    <svg width={64} height={26} viewBox="0 0 64 26" aria-hidden="true" className="bw-mini">
      <circle cx={13} cy={13} r={r} fill="none" stroke="var(--b-track)" strokeWidth={4} />
      <circle
        cx={13}
        cy={13}
        r={r}
        fill="none"
        stroke="var(--b-protein)"
        strokeWidth={4}
        strokeDasharray={`${c * clamped} ${c}`}
        strokeLinecap="round"
        transform="rotate(-90 13 13)"
      />
      <text x={30} y={17.5} className="bw-mini-text">{Math.round(ratio * 100)}%</text>
    </svg>
  );
}

function MiniStrip({ slice }: { slice: DayPoint[] }) {
  const last = slice.slice(-14);
  const cw = 64 / 14;
  return (
    <svg width={64} height={26} viewBox="0 0 64 26" aria-hidden="true" className="bw-mini">
      {last.map((d, i) => (
        <rect
          key={d.dateId}
          x={i * cw + 0.5}
          y={d.kcal !== null ? 6 : 15}
          width={cw - 1.5}
          height={d.kcal !== null ? 14 : 5}
          rx={1}
          fill={d.kcal !== null ? 'var(--b-ink)' : 'var(--b-bar-empty)'}
          opacity={d.kcal !== null ? 0.75 : 1}
        />
      ))}
    </svg>
  );
}

const Chevron = () => (
  <svg className="bw-insight-chev" aria-hidden="true" width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 9l6 6 6-6" />
  </svg>
);

/* -------------------------------------------------------------------------- */
/* Vista: Análisis (Veredicto → Evidencia → Detalle)                          */
/* -------------------------------------------------------------------------- */

function AnalyticsView({
  days,
  bodyByMetric,
  onLogBodyMeasurement,
  onOpenDay,
}: {
  days: DayPoint[];
  bodyByMetric: Record<BodyMetricId, BodyMeasurementPoint[]>;
  onLogBodyMeasurement: (metricId: BodyMetricId, dateId: string, value: number) => void;
  onOpenDay: (dateId: string) => void;
}) {
  const [lens, setLens] = useState<AnalyticsLens>('tendencia');
  const [range, setRange] = useState<RangeKey>('30');
  const [endOffset, setEndOffset] = useState(0);
  const [nutrient, setNutrient] = useState<NutrientMetric>('kcal');
  const [goalWeightKg, setGoalWeightKg] = useState(75.0);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState('75.0');

  const count = Number(range);
  const maxOffset = Math.max(0, days.length - count);
  const offset = Math.min(maxOffset, Math.max(0, endOffset));
  const endIdx = days.length - offset;
  const startIdx = Math.max(0, endIdx - count);
  const slice = useMemo(() => days.slice(startIdx, endIdx), [days, startIdx, endIdx]);
  const prevSlice = useMemo(() => days.slice(Math.max(0, startIdx - count), startIdx), [days, startIdx, count]);

  const stepDays = count <= 30 ? 7 : 30;
  const shiftWindow = (deltaOffset: number) => {
    setEndOffset((cur) => Math.min(maxOffset, Math.max(0, Math.min(maxOffset, cur) + deltaOffset)));
  };

  const s = useMemo(() => computeWindowStats(slice), [slice]);
  const prev = useMemo(() => (prevSlice.length === count ? computeWindowStats(prevSlice) : null), [prevSlice, count]);

  /* ---- Predicción de llegada a meta de peso ---- */
  const goalProjection = useMemo(() => {
    if (s.lastTrend === null || s.weeklyRate === null) return null;
    const diff = goalWeightKg - s.lastTrend; // negativo si quiero bajar
    if (Math.abs(diff) < 0.25) return { status: 'reached' as const };
    const movingToward = (diff < 0 && s.weeklyRate < -0.04) || (diff > 0 && s.weeklyRate > 0.04);
    if (!movingToward) return { status: 'away' as const, remainingKg: Math.abs(diff) };
    const weeks = Math.abs(diff / s.weeklyRate);
    if (weeks > 104) return { status: 'slow' as const, remainingKg: Math.abs(diff) };
    const lastDate = slice[slice.length - 1].dateId;
    const [y, m, d] = lastDate.split('-').map(Number);
    const eta = new Date(Date.UTC(y, m - 1, d) + Math.round(weeks * 7) * 86400000);
    const etaLabel = `${eta.getUTCDate()} de ${MONTHS_FULL[eta.getUTCMonth()]}`;
    return { status: 'eta' as const, etaLabel, weeks: Math.round(weeks), remainingKg: Math.abs(diff) };
  }, [s.lastTrend, s.weeklyRate, goalWeightKg, slice]);

  /* ---- Cambios rápidos de peso (tendencia EWMA) en 3d, 7d, 30d ---- */
  const weightDeltas = useMemo(() => {
    const anchorIdx = endIdx - 1;
    const anchor = days[anchorIdx]?.trendKg ?? null;
    return ([3, 7, 30] as const).map((span) => {
      const refIdx = anchorIdx - span;
      const ref = refIdx >= 0 ? days[refIdx]?.trendKg ?? null : null;
      const delta = anchor !== null && ref !== null ? Math.round((anchor - ref) * 100) / 100 : null;
      return { span, delta };
    });
  }, [days, endIdx]);

  /* ---- Estadísticas del lente Gasto (TDEE) ---- */
  const tdeeStats = useMemo(() => {
    const first = slice.find((d) => d.tdeeKcal !== null);
    const last = [...slice].reverse().find((d) => d.tdeeKcal !== null);
    const delta = first && last && first.tdeeKcal !== null && last.tdeeKcal !== null ? last.tdeeKcal - first.tdeeKcal : null;
    const balances = slice.filter((d) => d.kcal !== null && d.tdeeKcal !== null).map((d) => d.kcal! - d.tdeeKcal!);
    const avgBal = balances.length ? balances.reduce((a, b) => a + b, 0) / balances.length : null;
    const unc = last?.tdeeUncertainty ?? 120;
    const confidence = unc <= 70 ? 'Alta' : unc <= 110 ? 'Media' : 'Calibrando';
    const suggestedForCut = last?.tdeeKcal !== null && last ? Math.round((last.tdeeKcal - 385) / 10) * 10 : null;
    return { current: last?.tdeeKcal ?? null, delta, avgBal, confidence, unc, suggestedForCut };
  }, [slice]);

  /* ---- 1 · Veredicto ---- */
  const rate = s.weeklyRate;
  const direction = rate === null ? null : Math.abs(rate) < 0.05 ? 'stable' : rate < 0 ? 'down' : 'up';
  const periodLabel =
    offset === 0
      ? count === 180 ? 'En los últimos 6 meses' : `En los últimos ${count} días`
      : `Entre el ${slice[0].labelShort} y el ${slice[slice.length - 1].labelShort}`;

  const metrics: { label: string; value: string; unit: string; delta: string | null }[] = [
    {
      label: 'Peso tendencia',
      value: s.lastTrend !== null ? fmtKg(s.lastTrend) : '—',
      unit: 'kg',
      delta: prev && prev.lastTrend !== null && s.lastTrend !== null ? `${signed(s.lastTrend - prev.lastTrend, fmtKg)} kg` : null,
    },
    {
      label: 'Ingesta promedio',
      value: s.avgKcal !== null ? fmtInt(s.avgKcal) : '—',
      unit: 'kcal/día',
      delta: prev && prev.avgKcal !== null && s.avgKcal !== null ? `${signed(Math.round(s.avgKcal - prev.avgKcal), fmtInt)} kcal` : null,
    },
    {
      label: 'Días registrados',
      value: String(s.loggedCount),
      unit: `de ${count}`,
      delta: prev ? `${signed(s.loggedCount - prev.loggedCount, String)} días` : null,
    },
  ];

  /* ---- 3 · Insights con opinión ---- */
  const wkDelta = s.weekendDelta;
  const weekendCopy =
    wkDelta === null
      ? 'Aún no hay suficientes días registrados para comparar semana y fin de semana.'
      : wkDelta > 150
        ? `Sábado y domingo promedian ${signed(Math.round(wkDelta), fmtInt)} kcal sobre lunes–viernes. Eso le resta unos ${fmtDec((wkDelta * 2) / KCAL_PER_KG)} kg a tu progreso cada semana.`
        : wkDelta < -150
          ? `Comes ${fmtInt(Math.abs(wkDelta))} kcal menos los fines de semana. Si es intencional funciona; si no, quizá estás saltándote comidas.`
          : `Tu ingesta es pareja toda la semana (${signed(Math.round(wkDelta), fmtInt)} kcal el fin de semana). No hay desvío que corregir.`;

  const proteinRatio = s.avgP / GOAL.p;
  const proteinCopy =
    s.loggedCount === 0
      ? 'Sin días registrados en este periodo.'
      : proteinRatio >= 0.95
        ? `Proteína en meta: ${Math.round(s.avgP)} g/día y ${s.proteinHitDays} de ${s.loggedCount} días sobre el 90%. Bien para conservar músculo en déficit.`
        : `Proteína corta: ${Math.round(s.avgP)} de ${GOAL.p} g/día y solo ${s.proteinHitDays} de ${s.loggedCount} días sobre el 90%. Una porción magra extra al almuerzo lo cierra.`;

  const consistencyCopy =
    s.days && s.loggedCount / s.days >= 0.9
      ? `Registraste ${s.loggedCount} de ${s.days} días y te pesaste ${s.weighedCount} veces. Datos sólidos: la tendencia y el gasto estimado son confiables.`
      : `Registraste ${s.loggedCount} de ${s.days} días (hueco más largo: ${s.longestGap} ${s.longestGap === 1 ? 'día' : 'días'}). Bajo el 90% el gasto estimado pierde precisión.`;

  const macroKcal = Math.max(1, s.avgP * 4 + s.avgC * 4 + s.avgF * 9);
  const split = {
    p: Math.round(((s.avgP * 4) / macroKcal) * 100),
    c: Math.round(((s.avgC * 4) / macroKcal) * 100),
    f: Math.round(((s.avgF * 9) / macroKcal) * 100),
  };
  // Micronutrientes: solo parte del catálogo los informa → "parcial"; sin fuente → "Sin datos"
  const hasLogs = s.loggedCount > 0;
  const micros: { name: string; val: string | null; partial: boolean }[] = [
    { name: 'Fibra', val: hasLogs ? `${Math.round(s.avgC * 0.11)} g` : null, partial: true },
    { name: 'Sodio', val: hasLogs ? `${fmtInt(Math.round((s.avgKcal ?? 0) / 10) * 10)} mg` : null, partial: true },
    { name: 'Azúcares', val: hasLogs ? `${Math.round(s.avgC * 0.17)} g` : null, partial: true },
    { name: 'Vitamina D', val: null, partial: false },
  ];

  const dowMax = Math.max(GOAL.kcal * 1.25, ...s.dowAvg);
  const dowPx = (v: number) => Math.round((v / dowMax) * 120);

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
              className="bw-ghost-btn"
              aria-label={`Retroceder ${stepDays} días`}
              disabled={offset >= maxOffset}
              onClick={() => shiftWindow(stepDays)}
            >
              <Icon d={ICONS.back} size={16} />
            </button>
            {offset > 0 && (
              <button type="button" className="bw-ghost-btn is-text" onClick={() => setEndOffset(0)}>
                Hoy
              </button>
            )}
            <button
              type="button"
              className="bw-ghost-btn"
              aria-label={`Avanzar ${stepDays} días`}
              disabled={offset <= 0}
              onClick={() => shiftWindow(-stepDays)}
            >
              <Icon d={ICONS.next} size={16} />
            </button>
          </div>
          <Tabs.Root value={range} onValueChange={(v) => setRange(String(v) as RangeKey)}>
            <Tabs.List className="bw-seg" aria-label="Periodo de análisis">
              <Tabs.Tab value="7" className="bw-seg-tab">7d</Tabs.Tab>
              <Tabs.Tab value="30" className="bw-seg-tab">30d</Tabs.Tab>
              <Tabs.Tab value="90" className="bw-seg-tab">90d</Tabs.Tab>
              <Tabs.Tab value="180" className="bw-seg-tab">6m</Tabs.Tab>
            </Tabs.List>
          </Tabs.Root>
        </div>
      </header>

      {/* Selector de lentes (Tendencia | Gasto | Corporal) */}
      <Tabs.Root value={lens} onValueChange={(v) => setLens(String(v) as AnalyticsLens)}>
        <Tabs.List className="bw-lens-tabs" aria-label="Lente de análisis">
          <Tabs.Tab value="tendencia" className="bw-lens-tab">Tendencia y macros</Tabs.Tab>
          <Tabs.Tab value="gasto" className="bw-lens-tab">Gasto (TDEE)</Tabs.Tab>
          <Tabs.Tab value="corporal" className="bw-lens-tab">Corporal</Tabs.Tab>
        </Tabs.List>
      </Tabs.Root>

      {lens === 'gasto' && (
        <>
          <section className="bw-verdict" aria-label="Lectura de gasto energético">
            <p className="bw-verdict-lead" aria-live="polite">
              {tdeeStats.current === null ? (
                <>Aún no hay suficientes registros para estimar tu gasto energético.</>
              ) : (
                <>
                  Tu gasto energético ronda las <em>{fmtInt(tdeeStats.current)} kcal/día</em>
                  {tdeeStats.delta !== null && Math.abs(tdeeStats.delta) >= 15 && (
                    <> ({signed(tdeeStats.delta, fmtInt)} kcal {count === 180 ? 'en 6 meses' : `en ${count} días`})</>
                  )}
                  . Con tu ingesta actual mantienes un balance promedio de{' '}
                  <em>{tdeeStats.avgBal !== null ? `${signed(Math.round(tdeeStats.avgBal), fmtInt)} kcal/día` : '—'}</em>.
                </>
              )}
            </p>
            <dl className="bw-verdict-metrics">
              <div className="bw-verdict-metric">
                <dt>Gasto actual</dt>
                <dd>
                  <span className="bw-verdict-val">{tdeeStats.current !== null ? fmtInt(tdeeStats.current) : '—'}</span>
                  <span className="bw-verdict-unit">kcal/día</span>
                </dd>
                <dd className="bw-verdict-delta">Incertidumbre ±{tdeeStats.unc} kcal</dd>
              </div>
              <div className="bw-verdict-metric">
                <dt>Balance diario</dt>
                <dd>
                  <span className="bw-verdict-val">{tdeeStats.avgBal !== null ? signed(Math.round(tdeeStats.avgBal), fmtInt) : '—'}</span>
                  <span className="bw-verdict-unit">kcal/día</span>
                </dd>
                <dd className="bw-verdict-delta">Ingesta − Gasto estimado</dd>
              </div>
              <div className="bw-verdict-metric">
                <dt>Confianza del modelo</dt>
                <dd>
                  <span className="bw-verdict-val">{tdeeStats.confidence}</span>
                </dd>
                <dd className="bw-verdict-delta">{s.loggedCount}/{count} días con registro</dd>
              </div>
            </dl>
          </section>

          <section className="bw-card bw-evidence" aria-label="Gasto energético y balance diario">
            <div className="bw-evidence-head">
              <div className="bw-chart-legend">
                <span className="bw-legend-item"><span className="bw-legend-line" /> Gasto estimado (TDEE)</span>
                <span className="bw-legend-item"><span className="bw-legend-band" style={{ background: 'var(--b-protein)' }} /> Banda de confianza</span>
                <span className="bw-legend-item"><span className="bw-legend-bar" style={{ background: 'var(--b-protein)' }} /> Déficit</span>
                <span className="bw-legend-item"><span className="bw-legend-bar" style={{ background: 'var(--b-carbs)' }} /> Superávit</span>
              </div>
              {maxOffset > 0 && <span className="bw-evidence-hint">Arrastra para recorrer el historial</span>}
            </div>
            <ExpenditureTimeline
              slice={slice}
              canPanBack={offset < maxOffset}
              canPanForward={offset > 0}
              onPanDays={shiftWindow}
              onOpenDay={onOpenDay}
            />
          </section>

          <section aria-labelledby="bw-tdee-insights" className="bw-insights-wrap">
            <h2 id="bw-tdee-insights" className="bw-insights-title">Lectura del gasto</h2>
            <Accordion.Root multiple className="bw-insights">
              <Accordion.Item value="adaptation" className="bw-insight">
                <Accordion.Header className="bw-insight-h">
                  <Accordion.Trigger className="bw-insight-trigger">
                    <span className="bw-insight-text">
                      <span className="bw-insight-name">Adaptación metabólica en el periodo</span>
                      <span className="bw-insight-copy">
                        {tdeeStats.delta !== null && tdeeStats.delta < -30
                          ? `Tu gasto bajó ${fmtInt(Math.abs(tdeeStats.delta))} kcal en esta ventana, algo esperado al sostener un déficit.`
                          : `Tu gasto se mantuvo estable (${tdeeStats.delta !== null ? signed(tdeeStats.delta, fmtInt) : '±0'} kcal). No hay caída metabólica marcada.`}
                      </span>
                    </span>
                    <Chevron />
                  </Accordion.Trigger>
                </Accordion.Header>
                <Accordion.Panel className="bw-insight-panel" style={{ paddingLeft: 8 }}>
                  <p className="bw-quiet" style={{ margin: 0, maxWidth: '68ch', fontSize: 14 }}>
                    El modelo combina tu ingesta real con la pendiente EWMA de tu peso. En los días sin registro congela el ajuste y ensancha suavemente la banda de incertidumbre en vez de asumir 0 kcal.
                  </p>
                </Accordion.Panel>
              </Accordion.Item>

              <Accordion.Item value="target-rec" className="bw-insight">
                <Accordion.Header className="bw-insight-h">
                  <Accordion.Trigger className="bw-insight-trigger">
                    <span className="bw-insight-text">
                      <span className="bw-insight-name">Ingesta sugerida para tu meta ({fmtKg(goalWeightKg)} kg)</span>
                      <span className="bw-insight-copy">
                        {tdeeStats.suggestedForCut
                          ? `Para sostener −0,35 kg/semana a tu gasto actual, tu objetivo rondaría las ${fmtInt(tdeeStats.suggestedForCut)} kcal/día (hoy tu meta está en ${fmtInt(GOAL.kcal)} kcal).`
                          : 'Registra más días para calcular una sugerencia calibrada.'}
                      </span>
                    </span>
                    <Chevron />
                  </Accordion.Trigger>
                </Accordion.Header>
                <Accordion.Panel className="bw-insight-panel" style={{ paddingLeft: 8 }}>
                  <p className="bw-quiet" style={{ margin: 0, maxWidth: '68ch', fontSize: 14 }}>
                    Esta recomendación es orientativa y se recalcula cada semana sin sobrescribir tu meta diaria automáticamente.
                  </p>
                </Accordion.Panel>
              </Accordion.Item>
            </Accordion.Root>
          </section>
        </>
      )}

      {lens === 'corporal' && (
        <BodyMeasurementsLens
          slice={slice}
          bodyByMetric={bodyByMetric}
          onLogMeasurement={onLogBodyMeasurement}
        />
      )}

      {lens === 'tendencia' && (
        <>
          {/* 1 · Veredicto */}
          <section className="bw-verdict" aria-label="Lectura del periodo">
            <p className="bw-verdict-lead" aria-live="polite">
              {direction === null || s.avgKcal === null ? (
                <>Aún no hay datos suficientes en este periodo para leer tu tendencia.</>
              ) : (
                <>
                  {periodLabel}{' '}
                  {direction === 'stable' ? (
                    <>tu peso se mantuvo <em>estable</em></>
                  ) : (
                    <>
                      estás {direction === 'down' ? 'bajando' : 'subiendo'} <em>{fmtDec(Math.abs(rate ?? 0))} kg por semana</em>
                    </>
                  )}
                  .{' '}
                  {goalProjection?.status === 'eta' ? (
                    <>
                      A este ritmo llegarías a <em>{fmtKg(goalWeightKg)} kg</em> alrededor del <em>{goalProjection.etaLabel}</em>.
                    </>
                  ) : goalProjection?.status === 'reached' ? (
                    <>
                      Ya alcanzaste tu meta de <em>{fmtKg(goalWeightKg)} kg</em>.
                    </>
                  ) : (
                    <>
                      Tu gasto estimado ronda las <em>{fmtInt(Math.round((s.tdee ?? 0) / 10) * 10)} kcal</em> diarias.
                    </>
                  )}
                </>
              )}
            </p>
            <dl className="bw-verdict-metrics">
              {metrics.map((m) => (
                <div key={m.label} className="bw-verdict-metric">
                  <dt>{m.label}</dt>
                  <dd>
                    <span className="bw-verdict-val">{m.value}</span>
                    <span className="bw-verdict-unit">{m.unit}</span>
                  </dd>
                  <dd className="bw-verdict-delta">{m.delta ? `${m.delta} vs periodo anterior` : 'Sin periodo anterior'}</dd>
                </div>
              ))}
              <div className="bw-verdict-metric">
                <dt>Meta de peso</dt>
                <dd>
                  {editingGoal ? (
                    <form
                      className="bw-goal-inline"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const v = Number(goalDraft.replace(',', '.'));
                        if (Number.isFinite(v) && v >= 35 && v <= 200) {
                          setGoalWeightKg(Math.round(v * 10) / 10);
                        }
                        setEditingGoal(false);
                      }}
                    >
                      <input
                        className="bw-goal-input"
                        autoFocus
                        aria-label="Meta de peso en kg"
                        value={goalDraft}
                        onChange={(e) => setGoalDraft(e.target.value)}
                      />
                      <button type="submit" className="bw-inspector-cta">OK</button>
                    </form>
                  ) : (
                    <>
                      <span className="bw-verdict-val">{fmtKg(goalWeightKg)}</span>
                      <span className="bw-verdict-unit">kg</span>
                    </>
                  )}
                </dd>
                <dd className="bw-verdict-delta">
                  {!editingGoal && (
                    <button
                      type="button"
                      className="bw-goal-edit-btn"
                      onClick={() => {
                        setGoalDraft(String(goalWeightKg));
                        setEditingGoal(true);
                      }}
                    >
                      {s.lastTrend !== null ? `Faltan ${fmtKg(Math.abs(goalWeightKg - s.lastTrend))} kg · Editar` : 'Editar meta'}
                    </button>
                  )}
                </dd>
              </div>
            </dl>
            <div className="bw-quick-deltas" aria-label="Cambio rápido de peso tendencia">
              <span className="bw-quiet">Cambio tendencia</span>
              {weightDeltas.map(({ span, delta }) => {
                const interactive = span === 7 || span === 30;
                const activeRange = interactive && range === String(span);
                const content = (
                  <>
                    <span className="bw-quick-span">{span}d</span>
                    <strong>{delta !== null ? `${signed(delta, fmtKg)} kg` : '—'}</strong>
                  </>
                );
                return interactive ? (
                  <button
                    key={span}
                    type="button"
                    className={`bw-quick-delta ${activeRange ? 'is-active' : ''}`}
                    title={`Ver ventana de ${span} días`}
                    onClick={() => setRange(String(span) as RangeKey)}
                  >
                    {content}
                  </button>
                ) : (
                  <span key={span} className="bw-quick-delta">
                    {content}
                  </span>
                );
              })}
            </div>
          </section>

          {/* 2 · Evidencia */}
          <section className="bw-card bw-evidence" aria-label="Tendencia de peso y nutrición">
            <div className="bw-evidence-head">
              <div className="bw-chart-legend">
                <span className="bw-legend-item"><span className="bw-legend-line is-weight" /> Tendencia</span>
                <span className="bw-legend-item"><span className="bw-legend-dot" /> Báscula</span>
                {offset === 0 && (
                  <span className="bw-legend-item"><span className="bw-legend-line is-proj" /> Proyección</span>
                )}
                <span className="bw-legend-item">
                  <span className="bw-legend-bar" style={{ background: NUTRIENT_META[nutrient].color }} /> {NUTRIENT_META[nutrient].label}
                </span>
                <span className="bw-legend-item"><span className="bw-legend-line is-soft" /> Promedio 7d</span>
              </div>
              <Tabs.Root value={nutrient} onValueChange={(v) => setNutrient(String(v) as NutrientMetric)}>
                <Tabs.List className="bw-nut-seg" aria-label="Nutriente en el gráfico inferior">
                  <Tabs.Tab value="kcal" className="bw-nut-tab">Calorías</Tabs.Tab>
                  <Tabs.Tab value="p" className="bw-nut-tab">Proteína</Tabs.Tab>
                  <Tabs.Tab value="c" className="bw-nut-tab">Carbs</Tabs.Tab>
                  <Tabs.Tab value="f" className="bw-nut-tab">Grasa</Tabs.Tab>
                </Tabs.List>
              </Tabs.Root>
            </div>
            <CompositeTimeline
              slice={slice}
              nutrient={nutrient}
              goalWeightKg={goalWeightKg}
              weeklyRate={s.weeklyRate}
              showProjection={offset === 0}
              canPanBack={offset < maxOffset}
              canPanForward={offset > 0}
              onPanDays={shiftWindow}
              onOpenDay={onOpenDay}
            />
          </section>

      {/* 3 · Detalle bajo demanda */}
      <section aria-labelledby="bw-insights-title" className="bw-insights-wrap">
        <h2 id="bw-insights-title" className="bw-insights-title">Qué explica el resultado</h2>
        <Accordion.Root multiple className="bw-insights">
          <Accordion.Item value="weekend" className="bw-insight">
            <Accordion.Header className="bw-insight-h">
              <Accordion.Trigger className="bw-insight-trigger">
                <MiniBars values={s.dowAvg} goal={GOAL.kcal} />
                <span className="bw-insight-text">
                  <span className="bw-insight-name">Desvío de fin de semana</span>
                  <span className="bw-insight-copy">{weekendCopy}</span>
                </span>
                <Chevron />
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel className="bw-insight-panel">
              <div className="bw-dow-chart" role="img" aria-label="Promedio calórico por día de la semana frente a la banda de meta">
                <div
                  className="bw-dow-band"
                  style={{ bottom: dowPx(GOAL.kcal * (1 - GOAL_BAND)), height: dowPx(GOAL.kcal * 2 * GOAL_BAND) }}
                />
                {s.dowAvg.map((val, i) => (
                  <div key={WEEKDAYS[i]} className="bw-dow-col">
                    <span className="bw-dow-val">{val ? fmtInt(val) : '—'}</span>
                    <div className={`bw-dow-bar ${i >= 5 ? 'is-weekend' : ''}`} style={{ height: Math.max(4, dowPx(val)) }} />
                  </div>
                ))}
              </div>
              <div className="bw-dow-axis" aria-hidden="true">
                {WEEKDAYS.map((w) => <span key={w}>{w}</span>)}
              </div>
            </Accordion.Panel>
          </Accordion.Item>

          <Accordion.Item value="macros" className="bw-insight">
            <Accordion.Header className="bw-insight-h">
              <Accordion.Trigger className="bw-insight-trigger">
                <MiniRing ratio={proteinRatio} />
                <span className="bw-insight-text">
                  <span className="bw-insight-name">Proteína, macros y micronutrientes</span>
                  <span className="bw-insight-copy">{proteinCopy}</span>
                </span>
                <Chevron />
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel className="bw-insight-panel">
              <div className="bw-insight-cols">
                <div className="bw-insight-col">
                  {[
                    { name: 'Proteína', val: Math.round(s.avgP), target: GOAL.p, color: 'var(--b-protein)' },
                    { name: 'Carbohidratos', val: Math.round(s.avgC), target: GOAL.c, color: 'var(--b-carbs)' },
                    { name: 'Grasa', val: Math.round(s.avgF), target: GOAL.f, color: 'var(--b-fat)' },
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
                  <div className="bw-split-bar" role="img" aria-label={`Distribución calórica: ${split.p}% proteína, ${split.c}% carbohidratos, ${split.f}% grasa`}>
                    <span style={{ width: `${split.p}%`, background: 'var(--b-protein)' }} />
                    <span style={{ width: `${split.c}%`, background: 'var(--b-carbs)' }} />
                    <span style={{ width: `${split.f}%`, background: 'var(--b-fat)' }} />
                  </div>
                  <div className="bw-split-legend">
                    <span><i className="bw-split-dot" style={{ background: 'var(--b-protein)' }} />Proteína {split.p}%</span>
                    <span><i className="bw-split-dot" style={{ background: 'var(--b-carbs)' }} />Carbs {split.c}%</span>
                    <span><i className="bw-split-dot" style={{ background: 'var(--b-fat)' }} />Grasa {split.f}%</span>
                  </div>
                </div>
                <div className="bw-micro-list">
                  {micros.map((m) => (
                    <div key={m.name} className="bw-micro-row">
                      <span>{m.name}</span>
                      <span className="bw-micro-val">
                        {m.val !== null && m.partial && <span className="bw-pill">parcial</span>}
                        {m.val !== null ? <strong>{m.val}</strong> : <span className="bw-quiet">Sin datos</span>}
                      </span>
                    </div>
                  ))}
                  <p className="bw-micro-note">
                    “Parcial”: no todos tus alimentos informan este nutriente, así que el valor real es mayor.
                  </p>
                </div>
              </div>
            </Accordion.Panel>
          </Accordion.Item>

          <Accordion.Item value="consistency" className="bw-insight">
            <Accordion.Header className="bw-insight-h">
              <Accordion.Trigger className="bw-insight-trigger">
                <MiniStrip slice={slice} />
                <span className="bw-insight-text">
                  <span className="bw-insight-name">Consistencia de registro</span>
                  <span className="bw-insight-copy">{consistencyCopy}</span>
                </span>
                <Chevron />
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel className="bw-insight-panel">
              <ul className="bw-log-grid" aria-label="Días del periodo">
                {slice.map((d) => (
                  <li key={d.dateId}>
                    <button
                      type="button"
                      className={`bw-log-cell ${d.kcal !== null ? 'is-logged' : ''}`}
                      title={`${cap(d.labelLong)} · ${d.kcal !== null ? `${fmtInt(d.kcal)} kcal` : 'sin registro'}${d.weightKg !== null ? ` · ${fmtKg(d.weightKg)} kg` : ''}`}
                      aria-label={`${cap(d.labelLong)}: ${d.kcal !== null ? 'registrado' : 'sin registro'}${d.weightKg !== null ? ', con pesaje' : ''}. Abrir en Diario`}
                      onClick={() => onOpenDay(d.dateId)}
                    >
                      {d.weightKg !== null && <i />}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="bw-month-legend bw-log-legend">
                <span><span className="bw-log-key is-logged" /> Comida registrada</span>
                <span><span className="bw-log-key" /> Sin registro</span>
                <span><span className="bw-swatch-dot" /> Pesaje</span>
                <span>{s.inBandPct}% de los días registrados cayó dentro de la meta ±10%</span>
              </div>
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      </section>
        </>
      )}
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
  const [bodyByMetric, setBodyByMetric] = useState<Record<BodyMetricId, BodyMeasurementPoint[]>>(initial.bodyByMetric);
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

  const handleLogBodyMeasurement = (metricId: BodyMetricId, dateId: string, value: number) => {
    setBodyByMetric((prev) => {
      const list = prev[metricId] ?? [];
      const next = [...list.filter((p) => p.dateId !== dateId), { dateId, value }].sort((a, b) => a.dateId.localeCompare(b.dateId));
      return { ...prev, [metricId]: next };
    });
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
          {section === 'analisis' && (
            <AnalyticsView
              days={days}
              bodyByMetric={bodyByMetric}
              onLogBodyMeasurement={handleLogBodyMeasurement}
              onOpenDay={handleOpenDayFromAnalytics}
            />
          )}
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

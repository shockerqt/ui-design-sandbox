import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode, WheelEvent as ReactWheelEvent } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { Switch } from '@base-ui/react/switch';
import { Tabs } from '@base-ui/react/tabs';
import { changeSelectedFoods, createDiaryState, movedBeyondHold, moveFoods, pasteFoods, selectedFoods, SELECTION_HOLD_MS, toggleFoods } from './BalanceDiaryClipboard';
import type { CopiedFood, DiaryLog, DiaryMeal, Food } from './BalanceDiaryClipboard';
import './BalanceCleanRedesign.css';
import './BalanceDiaryGestures.css';

/* Mockups de BAL-067 (diario en un solo scroll con encabezado que se compacta y guard de listas cortas),
   BAL-066 (+ dual: toque abre menú direccional; swipe/mantener entra a radial ascendente/peso/ahora)
   y variantes limpias de macros en el diario. Jueves 12 de noviembre de 2026, 21:10. */
type Meal = { hour: string; foods: Food[] };

const TODAY = 12;
const NOW = '21:10';
const GOAL = { kcal: 2200, p: 150, c: 220, f: 65 };
const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const WEEKDAY_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

const F = {
  avena: { name: 'Avena con leche', portion: '1 taza', kcal: 310, p: 14, c: 48, f: 7 },
  platano: { name: 'Plátano', portion: '1 unidad', kcal: 105, p: 1, c: 27, f: 0 },
  cafe: { name: 'Café con leche', portion: '1 taza', kcal: 60, p: 3, c: 5, f: 3 },
  pollo: { name: 'Pollo con arroz', portion: '1 plato', kcal: 620, p: 55, c: 38, f: 20 },
  ensalada: { name: 'Ensalada chilena', portion: '1 porción', kcal: 80, p: 2, c: 9, f: 4 },
  marraqueta: { name: 'Marraqueta con palta', portion: '1 unidad', kcal: 225, p: 10, c: 28, f: 7 },
  yogur: { name: 'Yogur natural', portion: '1 pote', kcal: 95, p: 9, c: 11, f: 2 },
  porotos: { name: 'Porotos con riendas', portion: '1 plato', kcal: 540, p: 24, c: 82, f: 9 },
  huevos: { name: 'Huevos revueltos', portion: '2 unidades', kcal: 190, p: 13, c: 2, f: 14 },
  cazuela: { name: 'Cazuela de vacuno', portion: '1 plato', kcal: 480, p: 34, c: 40, f: 18 },
  pan: { name: 'Pan integral', portion: '2 rebanadas', kcal: 160, p: 7, c: 28, f: 2 },
} satisfies Record<string, Food>;

/* Calibrado para probar los 3 regímenes de scroll:
   - Día 9 (L 9): corto, cabe completo sin scrollear (p = 0 fijo).
   - Día 11 (X 11): desborde corto (< RANGE = 260 px), runway dinámico completa p = 1.
   - Día 12 (J 12 · Hoy): desborde completo (> RANGE). */
const LOGS: Record<number, Meal[]> = {
  9: [
    { hour: '08:30', foods: [F.huevos, F.pan] },
    { hour: '13:30', foods: [F.porotos, F.ensalada] },
  ],
  10: [
    { hour: '08:00', foods: [F.avena] },
    { hour: '13:00', foods: [F.cazuela, F.ensalada] },
    { hour: '19:30', foods: [F.pollo, F.yogur] },
  ],
  11: [
    { hour: '07:45', foods: [F.avena, F.platano] },
    { hour: '13:15', foods: [F.porotos] },
    { hour: '17:00', foods: [F.marraqueta] },
    { hour: '21:00', foods: [F.pollo, F.ensalada] },
  ],
  12: [
    { hour: '07:30', foods: [F.avena, F.platano, F.cafe] },
    { hour: '10:30', foods: [F.yogur] },
    { hour: '13:00', foods: [F.pollo, F.ensalada] },
    { hour: '16:30', foods: [F.marraqueta, F.cafe] },
    { hour: '20:00', foods: [F.huevos, F.pan] },
  ],
};

const INITIAL_WEIGHTS: Record<number, number> = {
  9: 79.0,
  10: 78.8,
  11: 78.6,
  12: 78.4,
};

const totals = (meals: Meal[] = []) =>
  meals.flatMap((m) => m.foods).reduce((t, x) => ({ kcal: t.kcal + x.kcal, p: t.p + x.p, c: t.c + x.c, f: t.f + x.f }), { kcal: 0, p: 0, c: 0, f: 0 });
const fmt = (n: number) => n.toLocaleString('es-CL');
const fmtKg = (n: number) => n.toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pct = (v: number, max: number) => `${Math.min(100, Math.round((v / max) * 100))}%`;
const round1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const lerp = (from: number, to: number, p: number) => from + (to - from) * p;
/* Opacidad de una capa: desaparece entre a y b, o aparece entre a y b si rising. */
const fade = (p: number, a: number, b: number, rising = false) => {
  const t = clamp((p - a) / (b - a));
  return rising ? t : 1 - t;
};

const MACROS = [
  { key: 'p', name: 'Proteína', target: GOAL.p, color: 'var(--b-protein)' },
  { key: 'c', name: 'Carbohidratos', target: GOAL.c, color: 'var(--b-carbs)' },
  { key: 'f', name: 'Grasa', target: GOAL.f, color: 'var(--b-fat)' },
] as const;

const Icon = ({ d, size = 20, width = 2 }: { d: string; size?: number; width?: number }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);
const I = {
  calendar: 'M4 9h16M8 3v4M16 3v4M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6l-12 12',
  back: 'M15 5l-7 7 7 7',
  diary: 'M6 4h12a1 1 0 0 1 1 1v15l-3-2-2 2-2-2-2 2-2-2-3 2V5a1 1 0 0 1 1-1zM9 9h6M9 13h6',
  trend: 'M4 18l5-6 4 3 7-9',
  bars: 'M6 20V11M12 20V5M18 20v-6',
  user: 'M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 20c1.5-4 4.5-6 8-6s6.5 2 8 6',
  search: 'M11 4.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM16 16l4 4',
  clock: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 7.5V12l3 2',
  scale: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8 10a4 4 0 0 1 8 0l-4 3-4-3z',
  utensils: 'M6 3v7a2 2 0 0 0 2 2h1v9M8 3v5M10 3v7a2 2 0 0 1-2 2M16 3v18M16 3c2.2 0 3.5 2 3.5 5s-1.3 4.5-3.5 4.5',
  copy: 'M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
  move: 'M5 12h14M13 6l6 6-6 6',
  paste: 'M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1H9V5z',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3',
};

/* Alturas del encabezado sin fila inline de peso. Compacto queda en <= 1/3 del expandido (108 <= 324 / 3). */
const KCAL_FULL = 188;
const EXPANDED = 64 + 72 + KCAL_FULL;
const COMPACT = 108;
const RANGE = EXPANDED - COMPACT;
const BASE_SCROLL_TOP_PAD = EXPANDED + 12;
const BASE_SCROLL_BOTTOM_PAD = 16;

type MacroMode = 'plain' | 'mono';

const weekdayIndex = (day: number) => (day + 5) % 7; // November 1, 2026 was a Sunday.
const dateLabel = (day: number) => `${WEEKDAY_NAMES[weekdayIndex(day)]} ${day} de noviembre`;

const dayLabel = (day: number) => {
  if (day === TODAY) return 'Hoy';
  if (day === TODAY - 1) return 'Ayer';
  const weekday = WEEKDAY_NAMES[weekdayIndex(day)];
  return `${weekday[0].toUpperCase()}${weekday.slice(1)}`;
};

const dayShort = (day: number) => (day === TODAY ? 'hoy' : day === TODAY - 1 ? 'ayer' : `${day} nov`);

function previousWeightFor(day: number, weights: Record<number, number>): { day: number; value: number } | null {
  const priorDays = Object.keys(weights).map(Number).filter((d) => d < day).sort((a, b) => b - a);
  if (priorDays.length === 0) return null;
  return { day: priorDays[0], value: weights[priorDays[0]] };
}

function DiaryHeader({
  day, logs, setDay, chooseDate, p, onWheel,
}: {
  day: number;
  logs: DiaryLog;
  setDay: (d: number) => void;
  chooseDate: () => void;
  p: number;
  onWheel?: (e: ReactWheelEvent) => void;
}) {
  const t = totals(logs[day]);
  const monday = day - weekdayIndex(day);
  const left = GOAL.kcal - t.kcal;
  const compact = p > 0.5;

  return (
    <header className="bdg-header" style={{ height: lerp(EXPANDED, COMPACT, p), boxShadow: p >= 1 ? '0 1px 0 var(--b-line)' : 'none' }} onWheel={onWheel}>
      <div className="bdg-title" style={{ height: lerp(64, 36, p) }}>
        <div className="bdg-layer bdg-title-full" style={{ opacity: fade(p, 0, 0.42), transform: `translateY(${-p * 28}px)` }} aria-hidden={compact} inert={compact}>
          <div style={{ marginRight: 'auto' }}>
            <h2 className="bcr-h1">{dayLabel(day)}</h2>
            <div className="bcr-sub">{dateLabel(day)}</div>
          </div>
          <button type="button" className="bcr-icon-btn" aria-label="Elegir fecha" onClick={chooseDate}><Icon d={I.calendar} /></button>
        </div>
        <div className="bdg-layer bdg-title-compact" style={{ opacity: fade(p, 0.58, 1, true) }} aria-hidden={!compact} inert={!compact}>
          <span className="bdg-compact-date">{dayLabel(day)} · {day} nov</span>
          <button type="button" className="bdg-mini-btn" aria-label="Elegir fecha" onClick={chooseDate}><Icon d={I.calendar} size={18} /></button>
        </div>
      </div>
      <nav aria-label="Semana" className="bcr-week" style={{ padding: `${lerp(4, 2, p)}px 20px ${lerp(8, 4, p)}px` }}>
        {WEEKDAYS.map((letter, i) => {
          const n = monday + i;
          const logged = Boolean(logs[n]?.length);
          const cls = ['bcr-day', logged ? 'is-logged' : '', n > TODAY ? 'is-future' : ''].join(' ');
          return (
            <button key={n} type="button" className={cls} style={{ minHeight: lerp(60, 36, p) }} aria-pressed={n === day}
              aria-label={`${n >= 1 && n <= 30 ? dateLabel(n) : "Fuera de noviembre"}${logged ? ', con registros' : ''}`} disabled={n < 1 || n > 30} onClick={() => setDay(n)}>
              <span className="bcr-day-letter bdg-day-letter" style={{ opacity: fade(p, 0, 0.45), maxHeight: lerp(16, 0, p) }}>{letter}</span>
              <span className="bcr-day-num" style={{ fontSize: lerp(17, 15, p) }}>{n >= 1 && n <= 30 ? n : "–"}</span>
              <span aria-hidden="true" className="bcr-day-mark" style={{ height: lerp(4, 3, p) }} />
            </button>
          );
        })}
      </nav>
      <div className="bdg-kcal-area" style={{ height: lerp(KCAL_FULL, 30, p) }}>
        {/* La tarjeta se va hacia arriba bajo la semana al ritmo del scroll, en vez de dejar un hueco. */}
        <div className="bdg-layer bdg-kcal-full" style={{ opacity: fade(p, 0, 0.42), transform: `translateY(${-(KCAL_FULL - 30) * p}px)` }} aria-hidden={compact} inert={compact}>
          <section aria-label="Resumen del día" className="bcr-card bdg-summary">
            <div className="bcr-kcal-row">
              <div>
                <div className="bcr-kcal">{fmt(t.kcal)}</div>
                <div className="quiet" style={{ fontSize: 13, marginTop: 4 }}>de {fmt(GOAL.kcal)} kcal</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 600, fontSize: 17 }}>{fmt(Math.abs(left))}</div>
                <div className="quiet" style={{ fontSize: 13 }}>{left >= 0 ? 'te quedan' : 'sobre la meta'}</div>
              </div>
            </div>
            <div aria-hidden="true" className="bcr-meter"><span style={{ width: pct(t.kcal, GOAL.kcal) }} /></div>
            <div className="bcr-macros">
              {MACROS.map((m) => (
                <div key={m.key} className="bcr-macro">
                  <div className="quiet" style={{ fontSize: 12 }}>{m.name}</div>
                  <div style={{ fontWeight: 600 }}>{t[m.key]} <span className="quiet" style={{ fontWeight: 400, fontSize: 13 }}>/ {m.target} g</span></div>
                  <div aria-hidden="true" className="bcr-meter is-thin"><span style={{ width: pct(t[m.key], m.target), background: m.color }} /></div>
                </div>
              ))}
            </div>
          </section>
        </div>
        <div className="bdg-layer bdg-kcal-compact" style={{ opacity: fade(p, 0.58, 1, true) }} aria-hidden={!compact}>
          <span><strong>{fmt(t.kcal)}</strong> <span className="quiet">/ {fmt(GOAL.kcal)} kcal</span></span>
          <div aria-hidden="true" className="bcr-meter is-thin"><span style={{ width: pct(t.kcal, GOAL.kcal) }} /></div>
        </div>
      </div>
    </header>
  );
}

const MACRO_LETTERS = { p: 'P', c: 'C', f: 'G' } as const;
const QUICK_HOURS = Array.from({ length: 16 }, (_, i) => i + 7);

const traySummary = (entries: CopiedFood[]) => {
  if (entries.length === 0) return '';
  if (entries.length === 1) return entries[0].food.name;
  return `${entries[0].food.name} +${entries.length - 1}`;
};
const parseMinutes = (hhmm?: string) => {
  if (!hhmm) return 12 * 60;
  const [h, m] = hhmm.split(':').map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? clamp(h * 60 + m, 0, 23 * 60 + 45) : 12 * 60;
};
const formatMinutes = (mins: number) => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;

type TrayState = { mode: 'copy' | 'move'; sourceDay: number; entries: CopiedFood[]; explicit: boolean };
type SelectablePress = (ids: number[], activate?: () => void) => ButtonHTMLAttributes<HTMLButtonElement>;

function MealFeed({
  day, meals, macroMode, selected, tray, onAddAt, onEditFood, onDrop, onCustomHour, press,
}: {
  day: number;
  meals: DiaryMeal[];
  macroMode: MacroMode;
  selected: ReadonlySet<number> | null;
  tray: TrayState | null;
  onAddAt: (hour: string) => void;
  onEditFood: (name: string, hour: string) => void;
  onDrop: (hour: string) => void;
  onCustomHour: (trigger: HTMLButtonElement) => void;
  press: SelectablePress;
}) {
  const showMacros = macroMode !== 'plain';
  const movingIds = tray?.mode === 'move' && tray.sourceDay === day ? new Set(tray.entries.map((e) => e.food.id)) : null;
  const copiedIds = tray?.mode === 'copy' && tray.sourceDay === day ? new Set(tray.entries.map((e) => e.food.id)) : null;
  const originHours = tray ? [...new Set(tray.entries.map((e) => e.hour))] : [];
  const singleOriginHour = originHours.length === 1 ? originHours[0] : null;
  const loggedHourPrefixes = new Set(meals.map((m) => m.hour.slice(0, 2)));

  if (meals.length === 0) {
    if (tray && !selected) {
      const moving = tray.mode === 'move';
      return (
        <div className="bcr-card bdg-empty-drop">
          <div className="bdg-empty-drop-head">
            <strong>{moving ? 'Elige una hora para mover' : 'Elige una hora para pegar'}</strong>
            <span>{day > TODAY ? 'Este día aún está vacío.' : 'Sin registros este día.'}</span>
          </div>
          <div className="bdg-quick-hours" role="group" aria-label="Horas rápidas">
            {QUICK_HOURS.map((h) => {
              const label = hh(h);
              return (
                <button key={h} type="button" className="bdg-quick-hour"
                  data-origin={singleOriginHour === label ? '' : undefined}
                  aria-label={`${moving ? 'Mover' : 'Pegar'} a las ${label}`}
                  onClick={() => onDrop(label)}>
                  {label}
                </button>
              );
            })}
          </div>
          <button type="button" className="bdg-ghost-btn" onClick={(e) => onCustomHour(e.currentTarget)}>
            <Icon d={I.clock} size={14} />Hora exacta…
          </button>
        </div>
      );
    }
    return (
      <div className="bcr-card bcr-empty">
        <div style={{ fontWeight: 600 }}>{day > TODAY ? 'Este día todavía no llega' : 'Sin registros este día'}</div>
        <div className="quiet" style={{ fontSize: 14 }}>Agrega lo que comiste con el botón +.</div>
      </div>
    );
  }
  return (
    <>
      {tray && !selected ? (
        <div className="bdg-quick-strip" aria-label="Horas rápidas">
          <div className="bdg-quick-strip-head">
            <span>{tray.mode === 'move' ? 'Mover a otra hora' : 'Horas rápidas'}</span>
            <button type="button" className="bdg-ghost-btn" onClick={(e) => onCustomHour(e.currentTarget)}>
              <Icon d={I.clock} size={13} />Hora exacta
            </button>
          </div>
          <div className="bdg-quick-strip-row">
            {QUICK_HOURS.map((h) => {
              const label = hh(h);
              const hourKey = String(h).padStart(2, '0');
              return (
                <button key={h} type="button" className="bdg-quick-hour"
                  data-origin={singleOriginHour === label ? '' : undefined}
                  data-logged={loggedHourPrefixes.has(hourKey) ? '' : undefined}
                  aria-label={`${tray.mode === 'move' ? 'Mover' : 'Pegar'} a las ${label}`}
                  onClick={() => onDrop(label)}>
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
      {meals.map((m) => {
        const mealTotals = totals([m]);
        const ids = m.foods.map(({ id }) => id);
        const count = ids.filter((id) => selected?.has(id)).length;
        const checked = count === ids.length ? true : count > 0 ? 'mixed' : false;
        const sameMoveOrigin = Boolean(
          tray && tray.mode === 'move' && tray.sourceDay === day && singleOriginHour === m.hour
        );
        return (
          <section key={m.hour} aria-label={`Comidas de las ${m.hour}`}>
            <div className="bcr-group-head">
              <button type="button" className="bdg-group-trigger"
                role={selected ? 'checkbox' : undefined} aria-checked={selected ? checked : undefined}
                aria-label={`Grupo de las ${m.hour}`} {...press(ids)}>
                {selected ? <span className="bdg-check" data-mark={checked} aria-hidden="true" /> : null}
                <span className="bcr-group-hour">{m.hour}</span>
                <span className="quiet" style={{ fontSize: 13 }}>{fmt(mealTotals.kcal)} kcal</span>
              </button>
              {showMacros ? (
                <span className="bdg-meal-macros"
                  aria-label={`Proteína ${mealTotals.p} gramos, carbohidratos ${mealTotals.c} gramos, grasa ${mealTotals.f} gramos`}>
                  {MACROS.map((macro, idx) => (
                    <span key={macro.key} className="bdg-meal-macro-item">
                      {idx > 0 ? <span aria-hidden="true">·</span> : null}
                      {Math.round(mealTotals[macro.key])}{MACRO_LETTERS[macro.key]}
                    </span>
                  ))}
                </span>
              ) : null}
              {tray && !selected && !sameMoveOrigin ? (
                <button type="button" className="bdg-inline-paste"
                  aria-label={`${tray.mode === 'move' ? 'Mover' : 'Pegar'} a las ${m.hour}`}
                  onClick={() => onDrop(m.hour)}>
                  <Icon d={tray.mode === 'move' ? I.move : I.paste} size={14} />
                  {tray.mode === 'move' ? 'Mover aquí' : 'Pegar'}
                </button>
              ) : (
                <button type="button" className="bcr-icon-btn is-outline bdg-group-add" disabled={Boolean(selected || tray)}
                  aria-label={`Agregar a las ${m.hour}`} onClick={() => onAddAt(m.hour)}>
                  <Icon d={I.plus} size={16} width={2.4} />
                </button>
              )}
            </div>
            <div className="bcr-list">
              {m.foods.map((f) => {
                const meta = showMacros
                  ? `${f.portion} · ${Math.round(f.p)}P · ${Math.round(f.c)}C · ${Math.round(f.f)}G`
                  : f.portion;
                const isCopied = Boolean(copiedIds?.has(f.id));
                return (
                  <button key={f.id} type="button" className="bcr-row bdg-food-btn"
                    data-copied={isCopied ? '' : undefined}
                    data-moving={movingIds?.has(f.id) ? '' : undefined}
                    aria-label={`${selected ? '' : 'Editar '}${f.name}, ${meta}, ${f.kcal} kcal${isCopied ? ', copiado' : ''}`}
                    role={selected ? 'checkbox' : undefined} aria-checked={selected?.has(f.id)}
                    {...press([f.id], () => onEditFood(f.name, m.hour))}>
                    {selected ? <span className="bdg-check" data-mark={selected.has(f.id)} aria-hidden="true" /> : null}
                    <div className="bcr-row-main">
                      <div className="bdg-row-title-line">
                        <div className="bcr-row-name">{f.name}</div>
                        {isCopied ? <span className="bdg-copied-tag">Copiado</span> : null}
                      </div>
                      <div className="bcr-row-meta">{meta}</div>
                    </div>
                    <div style={{ fontWeight: 600 }}>{f.kcal}</div>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}

/* Diario: una sola lista desplazable; en listas cortas con desborde garantiza recorrido completo y hace snap al soltar. */
function Diary({
  day, logs, setDay, chooseDate, forced, macroMode, selected, tray, blocked, onSelect, onAddAt, onEditFood, onDrop, onCustomHour,
}: {
  day: number;
  logs: DiaryLog;
  setDay: (d: number) => void;
  chooseDate: () => void;
  forced?: number;
  selected: ReadonlySet<number> | null;
  tray: TrayState | null;
  blocked: boolean;
  onSelect: (ids: number[]) => void;
  onDrop: (hour: string) => void;
  onCustomHour: (trigger: HTMLButtonElement) => void;
  macroMode: MacroMode;
  onAddAt: (hour: string) => void;
  onEditFood: (name: string, hour: string) => void;
}) {
  const [scroll, setScroll] = useState(0);
  const [metrics, setMetrics] = useState({ rawMax: 0 });
  const scroller = useRef<HTMLDivElement>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const draggingScroll = useRef(false);
  const snapTimer = useRef<number | null>(null);
  const hold = useRef<{ id: number; x: number; y: number; timer: number } | null>(null);
  const ignoreClick = useRef<HTMLButtonElement | null>(null);
  const cancelHold = useCallback(() => {
    if (hold.current) window.clearTimeout(hold.current.timer);
    hold.current = null;
  }, []);
  useEffect(() => cancelHold, [cancelHold, day]);
  const press: SelectablePress = (ids, activate) => ({
    'aria-keyshortcuts': 'Shift+Enter Shift+Space',
    onPointerDown: (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      cancelHold();
      ignoreClick.current = null;
      if (selected) return;
      const target = e.currentTarget;
      hold.current = { id: e.pointerId, x: e.clientX, y: e.clientY, timer: window.setTimeout(() => {
        hold.current = null;
        ignoreClick.current = target;
        onSelect(ids);
      }, SELECTION_HOLD_MS) };
    },
    onPointerMove: (e) => {
      if (hold.current?.id === e.pointerId && movedBeyondHold(hold.current, e.clientX, e.clientY)) {
        ignoreClick.current = e.currentTarget;
        cancelHold();
      }
    },
    onPointerLeave: cancelHold,
    onPointerUp: cancelHold,
    onPointerCancel: cancelHold,
    onContextMenu: (e) => e.preventDefault(),
    onKeyDown: (e) => {
      if (e.shiftKey && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        if (!e.repeat) onSelect(ids);
      }
    },
    onClick: (e) => {
      const ignored = ignoreClick.current === e.currentTarget && e.detail !== 0;
      ignoreClick.current = null;
      if (ignored) return;
      if (selected || e.shiftKey) onSelect(ids);
      else activate?.();
    },
  });


  const measure = useCallback(() => {
    if (forced !== undefined) return;
    const scrollerEl = scroller.current;
    const feedEl = feedRef.current;
    if (!scrollerEl || !feedEl) return;
    const rawMax = Math.max(0, (BASE_SCROLL_TOP_PAD + feedEl.offsetHeight + BASE_SCROLL_BOTTOM_PAD) - scrollerEl.clientHeight);
    setMetrics((prev) => (Math.abs(prev.rawMax - rawMax) < 1 ? prev : { rawMax }));
  }, [forced]);

  useLayoutEffect(() => {
    measure();
  }, [day, measure]);

  useEffect(() => {
    if (forced !== undefined) return;
    const feedEl = feedRef.current;
    const scrollerEl = scroller.current;
    if (!feedEl || !scrollerEl || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(feedEl);
    observer.observe(scrollerEl);
    return () => observer.disconnect();
  }, [forced, measure]);

  /* Cambiar de día vuelve arriba, como hoy. */
  useEffect(() => {
    if (forced !== undefined) return;
    if (snapTimer.current !== null) window.clearTimeout(snapTimer.current);
    scroller.current?.scrollTo({ top: 0 });
    setScroll(0);
  }, [day, forced]);

  const nonOverflowing = forced === undefined && metrics.rawMax <= 0;
  const runwayPad = forced === undefined && metrics.rawMax > 0 && metrics.rawMax < RANGE ? Math.ceil(RANGE - metrics.rawMax) : 0;
  const p = forced ?? (nonOverflowing ? 0 : clamp(scroll / RANGE));

  const runSnap = useCallback(() => {
    if (forced !== undefined || draggingScroll.current || nonOverflowing) return;
    const el = scroller.current;
    if (!el) return;
    const top = el.scrollTop;
    if (top <= 1 || top >= RANGE - 1) return;
    const targetTop = top >= RANGE * 0.5 ? RANGE : 0;
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ top: targetTop, behavior: reduced ? 'auto' : 'smooth' });
  }, [forced, nonOverflowing]);

  useEffect(() => {
    if (forced !== undefined) return;
    const el = scroller.current;
    if (!el) return;
    const onScrollEnd = () => runSnap();
    el.addEventListener('scrollend', onScrollEnd);
    return () => {
      el.removeEventListener('scrollend', onScrollEnd);
      if (snapTimer.current !== null) window.clearTimeout(snapTimer.current);
    };
  }, [forced, runSnap]);

  const handleScroll = (top: number) => {
    if (forced !== undefined) return;
    setScroll(top);
    if (snapTimer.current !== null) window.clearTimeout(snapTimer.current);
    snapTimer.current = window.setTimeout(runSnap, 150);
  };

  const forward = (e: ReactWheelEvent) => {
    if (forced !== undefined || nonOverflowing || !scroller.current) return;
    scroller.current.scrollTop += e.deltaY;
  };

  return (
    <div className="bdg-body" inert={blocked}>
      <div
        ref={scroller}
        className="bdg-scroll"
        style={{
          paddingTop: (forced === undefined ? EXPANDED : lerp(EXPANDED, COMPACT, forced)) + 12,
          paddingBottom: BASE_SCROLL_BOTTOM_PAD + runwayPad,
          overflowY: forced !== undefined || nonOverflowing ? 'hidden' : 'auto',
        }}
        onPointerDown={() => {
          draggingScroll.current = true;
          if (snapTimer.current !== null) window.clearTimeout(snapTimer.current);
        }}
        onPointerUp={() => {
          draggingScroll.current = false;
          if (snapTimer.current !== null) window.clearTimeout(snapTimer.current);
          snapTimer.current = window.setTimeout(runSnap, 150);
        }}
        onPointerCancel={() => {
          draggingScroll.current = false;
        }}
        onScroll={(e) => { cancelHold(); handleScroll(e.currentTarget.scrollTop); }}
      >
        <div ref={feedRef} className="bdg-feed-inner">
          <MealFeed day={day} meals={logs[day] ?? []} macroMode={macroMode} selected={selected} tray={tray}
            onAddAt={onAddAt} onEditFood={onEditFood} onDrop={onDrop} onCustomHour={onCustomHour} press={press} />
        </div>
      </div>
      <DiaryHeader
        day={day}
        logs={logs}
        setDay={setDay}
        chooseDate={chooseDate}
        p={p}
        onWheel={forward}
      />
    </div>
  );
}

const HOURS = Array.from({ length: 19 }, (_, i) => i + 5);
const hh = (h: number) => `${String(h).padStart(2, '0')}:00`;
const HOLD_MS = 350;
const TAP_DISTANCE = 10;
const AXIS_DISTANCE = 18;
const AXIS_DOMINANCE = 1.3;
const AXIS_RESET = 12;
const ARM_DISTANCE = 44;
const DISARM_DISTANCE = 28;
const RADIAL_DISTANCE = 32;
const DOWN_CANCEL = 40;

/* Geometría del dial radial de herradura (288° con boca inferior de 72° mirando al +). */
const RADIAL_SIZE = 288;
const RADIAL_CX = RADIAL_SIZE / 2;
const RADIAL_R_OUT = 143;
const RADIAL_R_IN = 78;
const RADIAL_R_SLOT = 112;
const RADIAL_CAP = (RADIAL_R_OUT - RADIAL_R_IN) / 2;
const RADIAL_START_DEG = 126;
const RADIAL_STEP_DEG = 16;
const RADIAL_INNER_CANCEL = 70;
const RADIAL_OUTER_CANCEL = 144;

const polar = (cx: number, cy: number, r: number, deg: number) => {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
};

const HORSESHOE_PATH = (() => {
  const oStart = polar(RADIAL_CX, RADIAL_CX, RADIAL_R_OUT, 126);
  const oEnd = polar(RADIAL_CX, RADIAL_CX, RADIAL_R_OUT, 54);
  const iEnd = polar(RADIAL_CX, RADIAL_CX, RADIAL_R_IN, 54);
  const iStart = polar(RADIAL_CX, RADIAL_CX, RADIAL_R_IN, 126);
  return [
    `M ${oStart.x.toFixed(2)} ${oStart.y.toFixed(2)}`,
    `A ${RADIAL_R_OUT} ${RADIAL_R_OUT} 0 1 1 ${oEnd.x.toFixed(2)} ${oEnd.y.toFixed(2)}`,
    `A ${RADIAL_CAP} ${RADIAL_CAP} 0 0 1 ${iEnd.x.toFixed(2)} ${iEnd.y.toFixed(2)}`,
    `A ${RADIAL_R_IN} ${RADIAL_R_IN} 0 1 0 ${iStart.x.toFixed(2)} ${iStart.y.toFixed(2)}`,
    `A ${RADIAL_CAP} ${RADIAL_CAP} 0 0 1 ${oStart.x.toFixed(2)} ${oStart.y.toFixed(2)}`,
    'Z',
  ].join(' ');
})();

function periodLabel(h: number): string {
  if (h < 12) return 'Mañana';
  if (h < 20) return 'Tarde';
  return 'Noche';
}

type SwipeAction = 'weight' | 'hour' | 'food';
type OverlayState =
  | { kind: 'none' }
  | { kind: 'menu'; mode: 'tap' | 'swipe'; active: SwipeAction | null }
  | { kind: 'hour'; mode: 'gesture' | 'tap'; purpose?: 'paste' | 'move' };

type Axis = 'left' | 'right' | 'up' | 'down';
export type PlusGestureState = {
  id: number;
  x: number;
  y: number;
  startedAt: number;
  maxDistance: number;
  dx: number;
  dy: number;
  phase: 'pending' | 'dragging' | 'radial' | 'cancelled' | 'finished';
  axis: Axis | null;
  armed: 'weight' | 'food' | null;
  target: SwipeAction | null;
  progress: number;
  puck: { x: number; y: number };
  hour: number | null;
  outcome: 'tap' | 'weight' | 'food' | 'cancel' | number | null;
};
type PlusGestureEvent =
  | { type: 'start'; id: number; x: number; y: number; time: number }
  | { type: 'move' | 'release'; x: number; y: number; time: number; hour?: number | null }
  | { type: 'hold'; time: number }
  | { type: 'cancel' };

/** Resistencia vectorial: el botón exterior nunca se mueve. */
export function puckOffset(dx: number, dy: number) {
  const distance = Math.hypot(dx, dy);
  const amount = 24 * (1 - Math.exp(-distance / 48));
  return distance === 0 ? { x: 0, y: 0 } : { x: dx / distance * amount, y: dy / distance * amount };
}

/** Transiciones sin DOM, reloj global ni efectos; ambos docks comparten este contrato. */
export function transitionPlusGesture(state: PlusGestureState | null, event: PlusGestureEvent): PlusGestureState {
  if (event.type === 'start') {
    return { id: event.id, x: event.x, y: event.y, startedAt: event.time, maxDistance: 0,
      dx: 0, dy: 0, phase: 'pending', axis: null, armed: null, target: null, progress: 0,
      puck: { x: 0, y: 0 }, hour: null, outcome: null };
  }
  if (!state) throw new Error('El gesto necesita un inicio');
  if (state.phase === 'finished') return state;
  const cancel = (): PlusGestureState => ({ ...state, phase: 'cancelled', axis: null, armed: null,
    target: null, progress: 0, puck: { x: 0, y: 0 }, hour: null, outcome: 'cancel' });
  if (event.type === 'cancel') return cancel();
  if (state.phase === 'cancelled') return state;
  if (event.type === 'hold') {
    return state.phase === 'pending' && state.maxDistance <= TAP_DISTANCE && event.time - state.startedAt >= HOLD_MS
      ? { ...state, phase: 'radial', hour: null, armed: null, target: 'hour', progress: 1 }
      : state;
  }
  const dx = event.x - state.x;
  const dy = event.y - state.y;
  const distance = Math.hypot(dx, dy);
  const maxDistance = Math.max(state.maxDistance, distance);
  if (dy > DOWN_CANCEL) return cancel();
  let next: PlusGestureState = { ...state, dx, dy, maxDistance, puck: puckOffset(dx, dy) };
  if (state.phase === 'radial') {
    next.hour = event.hour === undefined ? state.hour : event.hour;
  } else {
    next.phase = maxDistance <= TAP_DISTANCE ? 'pending' : 'dragging';
    if (distance <= AXIS_RESET) {
      next.axis = null;
      next.armed = null;
    } else if (next.axis === null && distance >= AXIS_DISTANCE) {
      if (Math.abs(dx) >= AXIS_DOMINANCE * Math.abs(dy)) next.axis = dx < 0 ? 'left' : 'right';
      else if (Math.abs(dy) >= AXIS_DOMINANCE * Math.abs(dx)) next.axis = dy < 0 ? 'up' : 'down';
    }
    const lateral = next.axis === 'left' ? -dx : next.axis === 'right' ? dx : 0;
    if (lateral < DISARM_DISTANCE) next.armed = null;
    if (lateral >= ARM_DISTANCE) next.armed = next.axis === 'left' ? 'weight' : 'food';
    next.target = lateral > 0 ? (next.axis === 'left' ? 'weight' : 'food') : next.axis === 'up' && dy < 0 ? 'hour' : null;
    next.progress = next.target === null ? 0 : clamp((next.target === 'hour' ? -dy : lateral) / (next.target === 'hour' ? RADIAL_DISTANCE : ARM_DISTANCE));
    if (next.axis === 'up' && dy <= -RADIAL_DISTANCE) {
      next = { ...next, phase: 'radial', hour: null, armed: null, target: 'hour', progress: 1 };
    }
  }
  if (event.type === 'release') {
    const outcome = next.phase === 'radial' ? next.hour ?? 'cancel'
      : maxDistance <= TAP_DISTANCE && event.time - state.startedAt < HOLD_MS ? 'tap'
      : next.armed ?? 'cancel';
    return { ...next, phase: 'finished', outcome, puck: { x: 0, y: 0 }, progress: 0 };
  }
  return next;
}

/** Coordenadas cliente con cursor 24px sobre el dedo, normalizadas al dial renderizado. */
export function radialSelection(x: number, y: number,
  box: { left: number; top: number; width: number; height: number }, previous: number | null = null): number | null {
  if (box.width <= 0 || box.height <= 0) return null;
  const dx = (x - box.left) * RADIAL_SIZE / box.width - RADIAL_CX;
  const dy = (y - 24 - box.top) * RADIAL_SIZE / box.height - RADIAL_CX;
  const radius = Math.hypot(dx, dy);
  if (radius <= RADIAL_INNER_CANCEL || radius > RADIAL_OUTER_CANCEL) return null;
  const alpha = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
  if (alpha > 62 && alpha < 118) return null;
  let delta = (alpha - RADIAL_START_DEG + 360) % 360;
  if (delta > 288) delta = alpha >= 90 ? 0 : 288;
  const previousIndex = previous === null ? -1 : HOURS.indexOf(previous);
  if (previousIndex >= 0 && Math.abs(delta - previousIndex * RADIAL_STEP_DEG) <= RADIAL_STEP_DEG / 2 + 3) return previous;
  return HOURS[clamp(Math.round(delta / RADIAL_STEP_DEG), 0, HOURS.length - 1)];
}

function TabBar({ children, actions, overlay, selection, blocked }: {
  children: ReactNode; actions: ReactNode; overlay: OverlayState; selection: ReactNode; blocked: boolean;
}) {
  const active = overlay.kind !== 'none' || Boolean(selection);
  const tab = (label: string, icon: string, current?: boolean) => (
    <button type="button" className="bcr-tab" disabled={active} aria-current={current ? 'page' : undefined}>
      <Icon d={icon} size={22} />{label}
    </button>
  );
  return (
    <div className="bdg-dock" data-open={active ? '' : undefined} inert={blocked}>
      <nav aria-label="Secciones" className="bcr-tabbar bdg-nav" aria-hidden={active} inert={active}>
        {tab('Diario', I.diary, true)}{tab('Mediciones', I.trend)}
        <span className="bdg-plus-slot" />
        {tab('Resumen', I.bars)}{tab('Perfil', I.user)}
      </nav>
      <div className="bdg-dock-row" hidden={Boolean(selection)}>{children}{actions}</div>
      {selection}
    </div>
  );
}

function SelectionBar({ count, kcal, onClose, onCopy, onMove, onDelete }: {
  count: number;
  kcal: number;
  onClose: () => void;
  onCopy: () => void;
  onMove: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="bdg-selection-bar">
      <div className="bdg-selection-fixed">
        <button type="button" className="bdg-action-btn bdg-action-icon" aria-label="Salir de selección" onClick={onClose}>
          <Icon d={I.close} size={16} />
        </button>
        <div className="bdg-selection-meta" aria-live="polite" aria-label={`${count} seleccionados, ${fmt(kcal)} kcal`}>
          <strong>{count}</strong>
          <span>{fmt(kcal)} kcal</span>
        </div>
      </div>
      <div className="bdg-selection-actions" role="group" aria-label="Acciones de selección">
        <button type="button" className="bdg-action-btn" disabled={!count} onClick={onCopy}>
          <Icon d={I.copy} size={14} />Copiar
        </button>
        <button type="button" className="bdg-action-btn" disabled={!count} onClick={onMove}>
          <Icon d={I.move} size={14} />Mover
        </button>
        <button type="button" className="bdg-action-btn bdg-action-delete" disabled={!count} onClick={onDelete}>
          <Icon d={I.trash} size={14} />Eliminar
        </button>
      </div>
    </div>
  );
}

function DateChoices({ date, logs, onDate }: { date: number; logs: DiaryLog; onDate: (day: number) => void }) {
  return (
    <>
      <div className="bdg-date-shortcuts" role="group" aria-label="Fechas rápidas">
        <button type="button" className="bdg-action-btn" aria-pressed={date === TODAY} onClick={() => onDate(TODAY)}>Hoy</button>
        <button type="button" className="bdg-action-btn" aria-pressed={date === TODAY + 1} onClick={() => onDate(TODAY + 1)}>Mañana</button>
      </div>
      <div className="bdg-month-title">Noviembre de 2026</div>
      <div className="bdg-date-grid" role="group" aria-label="Noviembre de 2026">
        {WEEKDAYS.map((label) => <span key={label} aria-hidden="true">{label}</span>)}
        {Array.from({ length: 30 }, (_, i) => {
          const day = i + 1;
          const logged = Boolean(logs[day]?.length);
          return <button key={day} type="button" className="bdg-date-cell"
            data-logged={logged ? '' : undefined}
            data-today={day === TODAY ? '' : undefined}
            data-future={day > TODAY ? '' : undefined}
            aria-label={`${dateLabel(day)}${logged ? ', con registros' : ''}`}
            aria-pressed={date === day} onClick={() => onDate(day)}>{day}</button>;
        })}
      </div>
    </>
  );
}

function DestinationSheet({ container, startDay, logs, count, kcal, onClose, onConfirm }: {
  container: React.RefObject<HTMLDivElement | null>;
  startDay: number;
  logs: DiaryLog;
  count?: number;
  kcal?: number;
  onClose: () => void;
  onConfirm: (day: number, hour?: string) => void;
}) {
  const [date, setDate] = useState(startDay);
  const [commonHour, setCommonHour] = useState(false);
  const [time, setTime] = useState('12:00');
  const copying = count !== undefined;
  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal container={container}>
        <Dialog.Backdrop className="bdg-copy-backdrop" />
        <Dialog.Popup className="bdg-copy-sheet">
          <div className="bdg-sheet-handle" aria-hidden="true" />
          <header className="bdg-copy-heading">
            <div>
              <Dialog.Title>{copying ? 'Copiar a…' : 'Elegir fecha'}</Dialog.Title>
              <Dialog.Description>{copying ? 'Elige la fecha y la hora para la copia.' : 'Toca un día para ir a su diario.'}</Dialog.Description>
            </div>
            <Dialog.Close className="bcr-icon-btn" aria-label="Cerrar"><Icon d={I.close} size={18} /></Dialog.Close>
          </header>
          <div className="bdg-copy-scroll">
            <DateChoices date={date} logs={logs} onDate={setDate} />
            {copying ? (
              <>
                <div className="bdg-seg-pair" role="group" aria-label="Hora de destino">
                  <button type="button" aria-pressed={!commonHour} onClick={() => setCommonHour(false)}>Horas originales</button>
                  <button type="button" aria-pressed={commonHour} onClick={() => setCommonHour(true)}>Una sola hora</button>
                </div>
                {commonHour ? (
                  <div className="bdg-time-grid" role="group" aria-label="Elige la hora">
                    {HOURS.map((h) => <button type="button" key={h} className="bdg-time-pill" aria-pressed={time === hh(h)}
                      onClick={() => setTime(hh(h))}>{hh(h)}</button>)}
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
          <footer className="bdg-copy-confirm">
            <output aria-live="polite">
              {copying ? `${count} ${count === 1 ? 'alimento' : 'alimentos'}${kcal !== undefined ? ` (${fmt(kcal)} kcal)` : ''} · ` : ''}
              {dateLabel(date)}
              {copying ? ` · ${commonHour ? time : 'horas originales'}` : ''}
            </output>
            <div>
              <Dialog.Close className="bdg-action-btn">Cancelar</Dialog.Close>
              <button type="button" className="bdg-action-btn bdg-action-primary" onClick={() => onConfirm(date, commonHour ? time : undefined)}>
                {copying ? 'Confirmar copia' : 'Ir a la fecha'}
              </button>
            </div>
          </footer>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function HourSheet({ container, mode, initialHour, summary, kcal, day, onClose, onConfirm }: {
  container: React.RefObject<HTMLDivElement | null>;
  mode: 'copy' | 'move';
  initialHour?: string;
  summary: string;
  kcal: number;
  day: number;
  onClose: () => void;
  onConfirm: (hour: string) => void;
}) {
  const [mins, setMins] = useState(() => parseMinutes(initialHour));
  const drag = useRef<{ id: number; startX: number; startMins: number } | null>(null);
  const setBounded = (next: number) => setMins(clamp(Math.round(next / 15) * 15, 0, 23 * 60 + 45));

  const onRulerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, startX: e.clientX, startMins: mins };
  };
  const onRulerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    /* 120 px = 60 min (30 px = 15 min) */
    setBounded(d.startMins + (d.startX - e.clientX) / 2);
  };
  const onRulerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
  };

  const label = formatMinutes(mins);
  const centerHour = Math.round(mins / 60);
  const tickHours = Array.from({ length: 7 }, (_, i) => centerHour - 3 + i).filter((h) => h >= 0 && h <= 23);
  const pxOffset = (centerHour * 60 - mins) * 2;
  const moving = mode === 'move';

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal container={container}>
        <Dialog.Backdrop className="bdg-copy-backdrop" />
        <Dialog.Popup className="bdg-hour-sheet">
          <div className="bdg-sheet-handle" aria-hidden="true" />
          <div className="bdg-sheet-head">
            <div>
              <Dialog.Title className="bcr-display" style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>
                {moving ? 'Mover a hora exacta' : 'Pegar a hora exacta'}
              </Dialog.Title>
              <Dialog.Description className="quiet" style={{ margin: '2px 0 0', fontSize: 13 }}>
                {dayLabel(day)} · {dateLabel(day)}
              </Dialog.Description>
            </div>
            <Dialog.Close className="bcr-icon-btn" aria-label="Cerrar"><Icon d={I.close} size={18} width={2.2} /></Dialog.Close>
          </div>

          <div className="bdg-weight-hero">
            <div className="bdg-hour-readout" aria-live="polite">{label}</div>
            <div className="bdg-delta-pill">{periodLabel(Math.floor(mins / 60))} · {summary} · {fmt(kcal)} kcal</div>
          </div>

          <div
            className="bdg-ruler"
            aria-label="Regla deslizable de hora, precisión 15 minutos"
            onPointerDown={onRulerDown}
            onPointerMove={onRulerMove}
            onPointerUp={onRulerEnd}
            onPointerCancel={onRulerEnd}
          >
            <div className="bdg-ruler-track" style={{ transform: `translateX(${pxOffset}px)` }}>
              {tickHours.map((h) => (
                <div key={h} className="bdg-hour-unit" style={{ left: `${(h - centerHour) * 120}px` }}>
                  {[0, 15, 30, 45].map((q) => (
                    <span
                      key={q}
                      className={`bdg-tick${q === 0 ? ' is-major' : q === 30 ? ' is-half' : ''}`}
                      style={{ left: `${q * 2}px` }}
                    />
                  ))}
                  <span className="bdg-tick-label">{hh(h)}</span>
                </div>
              ))}
            </div>
            <div className="bdg-ruler-needle" aria-hidden="true" />
          </div>

          <div className="bdg-steppers">
            {[
              { label: '−1 h', delta: -60 },
              { label: '−15 m', delta: -15 },
              { label: '+15 m', delta: 15 },
              { label: '+1 h', delta: 60 },
            ].map((s) => (
              <button key={s.label} type="button" className="bdg-step-btn" onClick={() => setBounded(mins + s.delta)}>
                {s.label}
              </button>
            ))}
          </div>

          <div className="bdg-sheet-actions">
            <button type="button" className="bcr-primary" style={{ flex: 1 }} onClick={() => onConfirm(label)}>
              {moving ? `Mover a las ${label}` : `Pegar a las ${label}`}
            </button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function AddPreview({ hour, day, how, onBack }: { hour: string; day: number; how: string; onBack: () => void }) {
  return (
    <>
      <header className="bcr-header" style={{ paddingBottom: 12 }}>
        <button type="button" className="bcr-icon-btn" aria-label="Volver al diario" onClick={onBack}><Icon d={I.back} width={2.2} /></button>
        <div className="bcr-header-title">
          <div className="bcr-display" style={{ fontWeight: 700, fontSize: 22, lineHeight: 1.1 }}>Agregar</div>
          <div className="quiet" style={{ fontSize: 13 }}>{dayLabel(day)} · {day} nov</div>
        </div>
        <button type="button" className="bcr-icon-btn is-solid" style={{ width: 'auto', padding: '0 14px', gap: 8, fontWeight: 600 }} aria-label={`Cambiar hora, ahora ${hour}`}>
          <Icon d={I.clock} size={16} width={2.2} />{hour}
        </button>
      </header>
      <div className="bcr-scroll">
        <div className="bcr-card" style={{ padding: 16 }}>
          <div style={{ fontWeight: 600 }}>Hora {hour}</div>
          <div className="quiet" style={{ fontSize: 14 }}>{how}</div>
        </div>
        <div className="bcr-search">
          <span className="quiet" style={{ display: 'inline-flex' }}><Icon d={I.search} size={18} width={2.2} /></span>
          <input type="search" placeholder="Buscar alimento" aria-label="Buscar alimento" />
        </div>
        <div className="bcr-list">
          {[F.pollo, F.ensalada, F.avena, F.yogur].map((f) => (
            <div key={f.name} className="bcr-row" style={{ minHeight: 60 }}>
              <div className="bcr-row-main">
                <div className="bcr-row-name">{f.name}</div>
                <div className="bcr-row-meta">{f.portion} · {f.kcal} kcal</div>
              </div>
              <span className="bcr-icon-btn is-outline" aria-hidden="true"><Icon d={I.plus} size={18} width={2.6} /></span>
            </div>
          ))}
        </div>
      </div>
      <div className="bcr-footer">
        <div style={{ marginRight: 'auto' }}>
          <div style={{ fontWeight: 600 }}>0 alimentos</div>
          <div className="quiet" style={{ fontSize: 13 }}>a las {hour}</div>
        </div>
        <button type="button" className="bcr-primary" disabled>Guardar</button>
      </div>
    </>
  );
}

/* Sheet editorial de peso (reemplaza el diálogo genérico de Android). */
function WeightSheet({
  day, weights, onSave, onDelete, onClose,
}: {
  day: number;
  weights: Record<number, number>;
  onSave: (grams: number) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const existing = weights[day];
  const prev = previousWeightFor(day, weights);
  const seed = existing ?? prev?.value ?? 78.4;
  const [draft, setDraft] = useState(seed);
  const [editingText, setEditingText] = useState(false);
  const [rawInput, setRawInput] = useState(fmtKg(seed));
  const [error, setError] = useState<string | null>(null);
  const rulerDrag = useRef<{ id: number; startX: number; startVal: number } | null>(null);
  const isFuture = day > TODAY;

  const setBounded = (next: number) => {
    const clamped = clamp(round1(next), 1.0, 500.0);
    setDraft(clamped);
    setRawInput(fmtKg(clamped));
    setError(null);
  };

  const commitInput = () => {
    const normalized = rawInput.trim().replace(',', '.');
    const parsed = Number(normalized);
    if (!normalized || Number.isNaN(parsed) || parsed < 1 || parsed > 500) {
      setError('Ingresa un valor entre 1,0 y 500,0 kg.');
      return false;
    }
    setBounded(parsed);
    setEditingText(false);
    return true;
  };

  const onRulerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (isFuture || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    rulerDrag.current = { id: e.pointerId, startX: e.clientX, startVal: draft };
  };
  const onRulerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = rulerDrag.current;
    if (!d || d.id !== e.pointerId) return;
    /* 10 px = 0,1 kg -> 100 px = 1,0 kg */
    setBounded(d.startVal + (d.startX - e.clientX) / 100);
  };
  const onRulerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (rulerDrag.current?.id === e.pointerId) rulerDrag.current = null;
  };

  const delta = prev ? round1(draft - prev.value) : null;
  let deltaText = 'Primer registro de la semana';
  if (delta !== null && prev) {
    const sign = delta > 0 ? '+' : delta < 0 ? '−' : '';
    deltaText = delta === 0
      ? `Igual que ${dayShort(prev.day)} (${fmtKg(prev.value)} kg)`
      : `${sign}${fmtKg(Math.abs(delta))} kg vs. ${dayShort(prev.day)} (${fmtKg(prev.value)} kg)`;
  }

  /* Generamos marcas alrededor del valor redondeado entero para simular la cinta deslizable continua. */
  const centerKg = Math.round(draft);
  const tickIntegers = Array.from({ length: 7 }, (_, i) => centerKg - 3 + i).filter((k) => k >= 1 && k <= 500);
  const pxOffset = (centerKg - draft) * 100;

  return (
    <div className="bdg-sheet-backdrop" role="dialog" aria-modal="true" aria-label={`Peso del ${day} de noviembre`} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bdg-weight-sheet">
        <div className="bdg-sheet-handle" aria-hidden="true" />
        <div className="bdg-sheet-head">
          <div>
            <div className="bcr-display" style={{ fontSize: 19, fontWeight: 700 }}>{existing !== undefined ? 'Editar peso' : 'Registrar peso'}</div>
            <div className="quiet" style={{ fontSize: 13 }}>{dayLabel(day)} · {WEEKDAY_NAMES[day - 9]} {day} de noviembre</div>
          </div>
          <button type="button" className="bcr-icon-btn" aria-label="Cancelar" onClick={onClose}>
            <Icon d={I.close} size={18} width={2.2} />
          </button>
        </div>

        <div className="bdg-weight-hero">
          {editingText ? (
            <div className="bdg-weight-edit-row">
              <input
                type="text"
                inputMode="decimal"
                aria-label="Peso en kilogramos"
                className="bdg-weight-input"
                autoFocus
                value={rawInput}
                onChange={(e) => { setRawInput(e.target.value); setError(null); }}
                onBlur={() => { commitInput(); }}
                onKeyDown={(e) => { if (e.key === 'Enter') commitInput(); if (e.key === 'Escape') setEditingText(false); }}
              />
              <span className="bdg-weight-unit">kg</span>
            </div>
          ) : (
            <button type="button" className="bdg-weight-readout" aria-label={`Peso ${fmtKg(draft)} kg, tocar para escribir`} disabled={isFuture} onClick={() => setEditingText(true)}>
              <span>{fmtKg(draft)}</span>
              <span className="bdg-weight-unit">kg</span>
            </button>
          )}
          <div className="bdg-delta-pill">{deltaText}</div>
        </div>

        <div
          className={`bdg-ruler${isFuture ? ' is-disabled' : ''}`}
          aria-label="Regla deslizable de peso, precisión 0,1 kg"
          onPointerDown={onRulerDown}
          onPointerMove={onRulerMove}
          onPointerUp={onRulerEnd}
          onPointerCancel={onRulerEnd}
        >
          <div className="bdg-ruler-track" style={{ transform: `translateX(${pxOffset}px)` }}>
            {tickIntegers.map((kg) => (
              <div key={kg} className="bdg-ruler-unit" style={{ left: `${(kg - centerKg) * 100}px` }}>
                {Array.from({ length: 10 }, (_, tenth) => {
                  const isMajor = tenth === 0;
                  const isHalf = tenth === 5;
                  return (
                    <span
                      key={tenth}
                      className={`bdg-tick${isMajor ? ' is-major' : isHalf ? ' is-half' : ''}`}
                      style={{ left: `${tenth * 10}px` }}
                    />
                  );
                })}
                <span className="bdg-tick-label">{kg}</span>
              </div>
            ))}
          </div>
          <div className="bdg-ruler-needle" aria-hidden="true" />
        </div>

        <div className="bdg-steppers">
          {[
            { label: '−1,0', delta: -1.0 },
            { label: '−0,1', delta: -0.1 },
            { label: '+0,1', delta: 0.1 },
            { label: '+1,0', delta: 1.0 },
          ].map((s) => (
            <button key={s.label} type="button" className="bdg-step-btn" disabled={isFuture} onClick={() => setBounded(draft + s.delta)}>
              {s.label}
            </button>
          ))}
        </div>

        {error ? <div className="bdg-weight-error">{error}</div> : null}
        {isFuture ? <div className="bdg-weight-error">Las fechas futuras no admiten registros.</div> : null}

        <div className="bdg-sheet-actions">
          {existing !== undefined && !isFuture ? (
            <button type="button" className="bdg-danger-btn" onClick={onDelete}>Eliminar</button>
          ) : null}
          <button
            type="button"
            className="bcr-primary"
            style={{ flex: 1 }}
            disabled={isFuture}
            onClick={() => {
              if (editingText && !commitInput()) return;
              onSave(draft);
            }}
          >
            Guardar peso
          </button>
        </div>
      </div>
    </div>
  );
}

/* Teléfono navegable: diario + menú direccional / swipes en + + radial ascendente + peso. */
function GesturePhone({
  macroMode, forced, label, onLog,
}: {
  macroMode: MacroMode;
  forced?: number;
  label: string;
  onLog: (msg: string) => void;
}) {
  const [day, setDay] = useState(TODAY);
  const [{ logs }, setDiary] = useState(() => createDiaryState(LOGS));
  const [selected, setSelected] = useState<ReadonlySet<number> | null>(null);
  const [tray, setTray] = useState<TrayState | null>(null);
  const [dateSheetOpen, setDateSheetOpen] = useState(false);
  const [hourSheetOpen, setHourSheetOpen] = useState(false);
  const phoneRef = useRef<HTMLDivElement>(null);
  const chosen = selected ? selectedFoods(logs[day] ?? [], selected) : [];
  const chosenKcal = chosen.reduce((sum, { food }) => sum + food.kcal, 0);
  const trayKcal = tray ? tray.entries.reduce((sum, { food }) => sum + food.kcal, 0) : 0;
  const select = (ids: number[]) => {
    setTray(null);
    setSelected((prev) => prev ? toggleFoods(prev, ids) : new Set(ids));
  };
  const navigateDay = (nextDay: number) => {
    if (nextDay === day) return;
    if (selected && chosen.length > 0) {
      setTray({ mode: 'copy', sourceDay: day, entries: chosen, explicit: false });
      setSelected(null);
    } else if (tray && !tray.explicit && nextDay === tray.sourceDay) {
      setSelected(new Set(tray.entries.map((e) => e.food.id)));
      setTray(null);
    }
    setDay(nextDay);
  };
  const dropTray = (targetHour?: string) => {
    if (!tray || tray.entries.length === 0) return;
    const count = tray.entries.length;
    if (tray.mode === 'move') {
      const ids = new Set(tray.entries.map((e) => e.food.id));
      setDiary((state) => moveFoods(state, tray.sourceDay, day, ids, targetHour));
      setTray(null);
      onLog(`${count} ${count === 1 ? 'alimento movido' : 'alimentos movidos'} · ${dateLabel(day)} · ${targetHour ?? 'horas originales'}`);
    } else {
      setDiary((state) => pasteFoods(state, day, tray.entries, targetHour));
      setTray((prev) => prev ? { ...prev, explicit: true } : null);
      onLog(`${count} ${count === 1 ? 'alimento copiado' : 'alimentos copiados'} · ${dateLabel(day)} · ${targetHour ?? 'horas originales'}`);
    }
  };
  const [weights, setWeights] = useState<Record<number, number>>(INITIAL_WEIGHTS);
  const [add, setAdd] = useState<{ hour: string; how: string } | null>(null);
  const [weightOpen, setWeightOpen] = useState(false);
  const [overlay, setOverlay] = useState<OverlayState>({ kind: 'none' });
  const [hour, setHour] = useState<number | null>(null);
  const gesture = useRef<PlusGestureState | null>(null);
  const [feedback, setFeedback] = useState<PlusGestureState | null>(null);
  const holdTimer = useRef<number | null>(null);
  const plusRef = useRef<HTMLButtonElement>(null);
  const radialRef = useRef<HTMLDivElement>(null);
  const radialClose = useRef<HTMLButtonElement>(null);
  const radialTrigger = useRef<HTMLButtonElement | null>(null);
  const batchHourDialog = overlay.kind === 'hour' && Boolean(overlay.purpose);
  useLayoutEffect(() => {
    if (batchHourDialog) {
      radialClose.current?.focus({ preventScroll: true });
    } else if (radialTrigger.current) {
      const trigger = radialTrigger.current;
      radialTrigger.current = null;
      (trigger.isConnected ? trigger : plusRef.current)?.focus({ preventScroll: true });
    }
  }, [batchHourDialog]);

  const suppressClick = useRef(false);
  const hintId = useId();

  const clearHold = () => {
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };
  const resetGesture = () => {
    clearHold();
    const id = gesture.current?.id;
    gesture.current = null;
    setFeedback(null);
    if (id !== undefined && plusRef.current?.hasPointerCapture(id)) plusRef.current.releasePointerCapture(id);
  };
  const cancelGesture = () => {
    if (gesture.current) {
      gesture.current = transitionPlusGesture(gesture.current, { type: 'cancel' });
      suppressClick.current = true;
    }
    resetGesture();
    setOverlay({ kind: 'none' });
    setHour(null);
  };
  useEffect(() => () => {
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || dateSheetOpen || hourSheetOpen) return;
      if (overlay.kind !== 'none') cancelGesture();
      else if (selected && phoneRef.current?.contains(document.activeElement)) setSelected(null);
      else if (tray && phoneRef.current?.contains(document.activeElement)) setTray(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const openAdd = (h: string, how: string) => {
    resetGesture();
    setOverlay({ kind: 'none' });
    setHour(null);
    setAdd({ hour: h, how });
    onLog(`${how} → Agregar a las ${h} (${dayLabel(day)})`);
  };
  const openWeight = (how: string) => {
    resetGesture();
    setOverlay({ kind: 'none' });
    setHour(null);
    setWeightOpen(true);
    onLog(`${how} → Peso (${dayLabel(day)})`);
  };
  const hourAtRadial = (x: number, y: number) => {
    const box = radialRef.current?.getBoundingClientRect();
    return box ? radialSelection(x, y, box, gesture.current?.hour ?? null) : null;
  };
  const presentGesture = (next: PlusGestureState) => {
    const enteringRadial = next.phase === 'radial' && gesture.current?.phase !== 'radial';
    gesture.current = next;
    setFeedback(next);
    if (next.maxDistance > TAP_DISTANCE || next.phase !== 'pending') clearHold();
    if (next.phase === 'radial') {
      setOverlay({ kind: 'hour', mode: 'gesture' });
      setHour(enteringRadial ? null : next.hour);
    } else if (next.phase === 'dragging') {
      setOverlay({ kind: 'menu', mode: 'swipe', active: next.armed });
    } else if (next.phase === 'cancelled') {
      setOverlay({ kind: 'none' });
      setHour(null);
    }
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || !e.isPrimary || gesture.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    suppressClick.current = false;
    gesture.current = transitionPlusGesture(null, { type: 'start', id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp });
    const startedAt = e.timeStamp;
    holdTimer.current = window.setTimeout(() => {
      if (gesture.current) presentGesture(transitionPlusGesture(gesture.current, { type: 'hold', time: startedAt + HOLD_MS }));
    }, HOLD_MS);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    presentGesture(transitionPlusGesture(g, { type: 'move', x: e.clientX, y: e.clientY, time: e.timeStamp,
      hour: g.phase === 'radial' ? hourAtRadial(e.clientX, e.clientY) : undefined }));
  };
  const toggleMenu = () => {
    if (overlay.kind !== 'none') cancelGesture();
    else {
      setOverlay({ kind: 'menu', mode: 'tap', active: null });
      onLog('Toque en + → Peso · Elegir hora · Ahora');
    }
  };
  const finishGesture = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const next = transitionPlusGesture(g, { type: 'release', x: e.clientX, y: e.clientY, time: e.timeStamp,
      hour: g.phase === 'radial' ? hourAtRadial(e.clientX, e.clientY) : undefined });
    suppressClick.current = true;
    resetGesture();
    if (next.outcome === 'tap') toggleMenu();
    else if (next.outcome === 'weight') openWeight('Swipe ← en +');
    else if (next.outcome === 'food') openAdd(NOW, 'Swipe → en + (hora actual)');
    else if (typeof next.outcome === 'number') openAdd(hh(next.outcome), 'Gesto ↑ al radial');
    else {
      setOverlay({ kind: 'none' });
      setHour(null);
      onLog('Gesto soltado en zona neutra → cancelado');
    }
  };
  const onPlusClick = (e: ReactMouseEvent<HTMLButtonElement>) => {
    // Los clics de teclado (detail=0) siguen disponibles tras cancelar una captura.
    if (suppressClick.current && e.detail !== 0) { suppressClick.current = false; return; }
    suppressClick.current = false;
    toggleMenu();
  };

  const openHour = (purpose: 'paste' | 'move', trigger: HTMLButtonElement) => {
    radialTrigger.current = trigger;
    setHour(null);
    setOverlay({ kind: 'hour', mode: 'tap', purpose });
  };

  const onBatchRadialKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cancelGesture();
      return;
    }
    if (e.key !== 'Tab') return;
    const choices = radialRef.current?.querySelectorAll<HTMLButtonElement>('button');
    if (!choices?.length) return;
    const first = choices[0];
    const last = choices[choices.length - 1];
    if ((e.shiftKey && e.target === first) || (!e.shiftKey && e.target === last)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus({ preventScroll: true });
    }
  };

  const applyRadialHour = (h: number) => {
    if (overlay.kind !== 'hour' || !overlay.purpose) {
      openAdd(hh(h), 'Selector radial (toque)');
      return;
    }
    dropTray(hh(h));
    cancelGesture();
  };

  const activeIdx = hour !== null ? HOURS.indexOf(hour) : -1;
  const activeDeg = activeIdx >= 0 ? RADIAL_START_DEG + activeIdx * RADIAL_STEP_DEG : null;
  const activeSpokeStart = activeDeg !== null ? polar(RADIAL_CX, RADIAL_CX, RADIAL_R_IN, activeDeg) : null;
  const activeSpokeEnd = activeDeg !== null ? polar(RADIAL_CX, RADIAL_CX, RADIAL_R_SLOT - 16, activeDeg) : null;

  const trayHours = tray ? [...new Set(tray.entries.map((e) => e.hour))] : [];
  const traySameDay = Boolean(tray && day === tray.sourceDay);
  const trayPrimaryLabel = tray
    ? traySameDay
      ? 'Hora exacta'
      : trayHours.length === 1
        ? `${tray.mode === 'move' ? 'Mover' : 'Pegar'} ${trayHours[0]}`
        : tray.mode === 'move' ? 'Mover a sus horas' : 'Pegar en sus horas'
    : '';

  return (
    <div className="bcr-board">
      <div className="bcr-board-label">{label}</div>
      <div className="bcr-phone bdg-phone" ref={phoneRef}>
        {add ? (
          <AddPreview hour={add.hour} day={day} how={add.how} onBack={() => setAdd(null)} />
        ) : (
          <>
            <Diary
              day={day}
              logs={logs}
              setDay={navigateDay}
              chooseDate={() => setDateSheetOpen(true)}
              selected={selected}
              tray={tray}
              blocked={batchHourDialog}
              onSelect={select}
              onDrop={(h) => dropTray(h)}
              onCustomHour={() => setHourSheetOpen(true)}
              forced={forced}
              macroMode={macroMode}
              onAddAt={(h) => openAdd(h, `+ del grupo de las ${h}`)}
              onEditFood={(name, h) => onLog(`Toque en alimento → Editar ${name} (${h})`)}
            />
            {tray ? (
              <div className="bdg-clipboard" data-concealed={selected ? '' : undefined} aria-hidden={Boolean(selected)} inert={Boolean(selected) || batchHourDialog}>
                <button type="button" className="bdg-action-btn bdg-action-icon" aria-label="Vaciar portapapeles" onClick={() => setTray(null)}><Icon d={I.close} size={16} /></button>
                <div className="bdg-clipboard-info">
                  <strong>{traySummary(tray.entries)} · {fmt(trayKcal)} kcal</strong>
                  <div className="bdg-clipboard-modes" role="group" aria-label="Modo del portapapeles">
                    <button type="button" aria-pressed={tray.mode === 'copy'} onClick={() => setTray((prev) => prev ? { ...prev, mode: 'copy' } : null)}>Copiar</button>
                    <button type="button" aria-pressed={tray.mode === 'move'} onClick={() => setTray((prev) => prev ? { ...prev, mode: 'move' } : null)}>Mover</button>
                  </div>
                </div>
                <div className="bdg-clipboard-actions">
                  <button type="button" className="bdg-action-btn bdg-action-primary"
                    onClick={() => {
                      if (traySameDay) setHourSheetOpen(true);
                      else dropTray(trayHours.length === 1 ? trayHours[0] : undefined);
                    }}>
                    {traySameDay ? <Icon d={I.clock} size={14} /> : null}
                    {trayPrimaryLabel}
                  </button>
                </div>
              </div>
            ) : null}
            {overlay.kind !== 'none' ? <div className="bdg-scrim" aria-hidden="true" onClick={cancelGesture} /> : null}
            <TabBar overlay={overlay} blocked={batchHourDialog} selection={selected ? (
              <SelectionBar count={chosen.length} kcal={chosenKcal}
                onClose={() => setSelected(null)}
                onCopy={() => { setTray({ mode: 'copy', sourceDay: day, entries: chosen, explicit: true }); setSelected(null); }}
                onMove={() => { setTray({ mode: 'move', sourceDay: day, entries: chosen, explicit: true }); setSelected(null); }}
                onDelete={() => {
                  setDiary((state) => changeSelectedFoods(state, day, selected));
                  setSelected(null);
                  onLog(`${chosen.length} ${chosen.length === 1 ? 'alimento eliminado' : 'alimentos eliminados'}`);
                }} />
            ) : null} actions={overlay.kind === 'menu' ? (
              <div className="bdg-triad" role="group" aria-label="Acciones rápidas" aria-hidden={overlay.mode === 'swipe'} inert={overlay.mode === 'swipe'}>
                <button type="button" className="bdg-triad-btn is-up"
                  style={{ backgroundColor: `color-mix(in srgb, var(--b-ink) ${feedback?.target === 'hour' ? Math.round(feedback.progress * 18) : 0}%, var(--b-surface))` }}
                  onClick={() => { setHour(null); setOverlay({ kind: 'hour', mode: 'tap' }); }}>
                  <Icon d={I.clock} size={18} /><span>Elegir hora</span>
                </button>
                {(['weight', 'food'] as const).map((action) => (
                  <button key={action} type="button"
                    className={`bdg-triad-btn is-${action}${overlay.active === action ? ' is-active' : ''}`}
                    style={{ backgroundColor: `color-mix(in srgb, var(--b-ink) ${feedback?.target === action ? Math.round(feedback.progress * 18) : 0}%, var(--b-surface))` }}
                    onClick={() => action === 'weight' ? openWeight('Menú + → Registrar peso') : openAdd(NOW, 'Menú + → Alimento ahora')}>
                    <Icon d={action === 'weight' ? I.scale : I.utensils} size={18} />
                    <span>{action === 'weight' ? 'Peso' : 'Ahora'}</span>
                  </button>
                ))}
              </div>
            ) : null}>
              <button ref={plusRef} type="button"
                className={`bcr-tab-add bdg-add${overlay.kind !== 'none' ? ' is-open' : ''}`}
                aria-label={overlay.kind !== 'none' ? 'Cerrar acciones' : 'Agregar alimento o peso'}
                aria-expanded={overlay.kind !== 'none'} aria-describedby={hintId}
                onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={finishGesture}
                onPointerCancel={(e) => { if (gesture.current?.id === e.pointerId) cancelGesture(); }}
                onLostPointerCapture={(e) => { if (gesture.current?.id === e.pointerId) cancelGesture(); }}
                onClick={onPlusClick} onContextMenu={(e) => e.preventDefault()}>
                <span className="bdg-puck" style={{ transform: `translate(${feedback?.puck.x ?? 0}px, ${feedback?.puck.y ?? 0}px)` }}>
                  <Icon d={overlay.kind !== 'none' ? I.close : I.plus} size={24} width={2.4} />
                </span>
              </button>
              <span id={hintId} className="sr-only">
                Toca para elegir alimento ahora, hora o peso; desliza a la izquierda para peso, derecha para alimento ahora, o arriba para elegir hora.
              </span>
            </TabBar>
          </>
        )}

        {overlay.kind === 'hour' ? (
          <div
            className="bdg-radial-overlay"
            aria-hidden={overlay.mode === 'gesture'}
            role={batchHourDialog ? 'dialog' : undefined}
            aria-modal={batchHourDialog || undefined}
            aria-label={batchHourDialog ? overlay.purpose === 'move' ? 'Cambiar hora' : 'Pegar en otra hora' : undefined}
            onKeyDown={batchHourDialog ? onBatchRadialKey : undefined}
            onClick={(e) => {
              if (overlay.mode === 'tap' && e.target === e.currentTarget) {
                setOverlay({ kind: 'none' });
                setHour(null);
              }
            }}
          >
            <div className="bdg-radial-stage">
              <div
                ref={radialRef}
                className="bdg-radial"
                role={overlay.mode === 'tap' ? 'group' : undefined}
                aria-label="Selector radial de hora"
              >
                <svg className="bdg-radial-svg" viewBox={`0 0 ${RADIAL_SIZE} ${RADIAL_SIZE}`} aria-hidden="true">
                  <path className="bdg-radial-ring" d={HORSESHOE_PATH} />
                  {activeSpokeStart && activeSpokeEnd ? (
                    <line
                      className="bdg-radial-spoke"
                      x1={activeSpokeStart.x}
                      y1={activeSpokeStart.y}
                      x2={activeSpokeEnd.x}
                      y2={activeSpokeEnd.y}
                    />
                  ) : null}
                </svg>

                {HOURS.map((h, i) => {
                  const deg = RADIAL_START_DEG + i * RADIAL_STEP_DEG;
                  const pos = polar(RADIAL_CX, RADIAL_CX, RADIAL_R_SLOT, deg);
                  const isActive = h === hour;
                  const isAnchor = h === 6 || h === 12 || h === 18 || h === 23;
                  return (
                    <button
                      key={h}
                      type="button"
                      tabIndex={overlay.mode === 'tap' ? 0 : -1}
                      className={`bdg-radial-node${isActive ? ' is-active' : ''}${isAnchor ? ' is-anchor' : ''}`}
                      style={{ left: `${pos.x / RADIAL_SIZE * 100}%`, top: `${pos.y / RADIAL_SIZE * 100}%` }}
                      aria-label={`${overlay.purpose === 'paste' ? 'Pegar' : overlay.purpose === 'move' ? 'Mover' : 'Agregar'} a las ${hh(h)}`}
                      onMouseEnter={() => { if (overlay.mode === 'tap') setHour(h); }}
                      onFocus={() => { if (overlay.mode === 'tap') setHour(h); }}
                      onClick={() => applyRadialHour(h)}
                    >
                      {String(h).padStart(2, '0')}
                    </button>
                  );
                })}

                {overlay.mode === 'tap' ? (
                  <button
                    type="button"
                    ref={radialClose}
                    className="bdg-radial-hub is-btn"
                    aria-label="Cancelar"
                    onClick={cancelGesture}
                  >
                    <span className="bdg-hub-hour">{hour !== null ? hh(hour) : '05–23'}</span>
                    {hour !== null ? <span className="bdg-hub-cap">{periodLabel(hour)}</span> : null}
                    <span className="bdg-hub-cancel">Cancelar</span>
                  </button>
                ) : (
                  <div className="bdg-radial-hub" aria-hidden="true">
                    <span className="bdg-hub-hour">{hour !== null ? hh(hour) : '05–23'}</span>
                    {hour !== null ? <span className="bdg-hub-cap">{periodLabel(hour)}</span> : null}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}

        {dateSheetOpen ? (
          <DestinationSheet container={phoneRef} startDay={day} logs={logs}
            onClose={() => setDateSheetOpen(false)}
            onConfirm={(target) => {
              navigateDay(target);
              setDateSheetOpen(false);
            }} />
        ) : null}

        {hourSheetOpen && tray ? (
          <HourSheet
            container={phoneRef}
            mode={tray.mode}
            initialHour={trayHours[0]}
            summary={traySummary(tray.entries)}
            kcal={trayKcal}
            day={day}
            onClose={() => setHourSheetOpen(false)}
            onConfirm={(targetHour) => {
              dropTray(targetHour);
              setHourSheetOpen(false);
            }}
          />
        ) : null}

        {weightOpen ? (
          <WeightSheet
            day={day}
            weights={weights}
            onClose={() => setWeightOpen(false)}
            onSave={(nextKg) => {
              setWeights((prev) => ({ ...prev, [day]: nextKg }));
              setWeightOpen(false);
              onLog(`Peso guardado: ${fmtKg(nextKg)} kg (${dayLabel(day)})`);
            }}
            onDelete={() => {
              setWeights((prev) => {
                const copy = { ...prev };
                delete copy[day];
                return copy;
              });
              setWeightOpen(false);
              onLog(`Peso eliminado (${dayLabel(day)})`);
            }}
          />
        ) : null}
      </div>
    </div>
  );
}

const MACRO_MODE_DESC: Record<MacroMode, string> = {
  plain: 'Simple: solo calorías por comida y porción por alimento.',
  mono: 'Con macros P·C·G: macros monocromas P · C · G configurables desde Configuración.',
};

export function BalanceDiaryGestures() {
  const [dark, setDark] = useState(false);
  const [macroMode, setMacroMode] = useState<MacroMode>('plain');
  const [log, setLog] = useState('Todavía no hay gestos.');
  return (
    <div className="bcr bdg" data-theme={dark ? 'dark' : 'light'}>
      <div className="bcr-toolbar">
        <div className="bcr-toolbar-title">
          <strong>Balance · diario compacto, selección y pegado</strong>
          <span>{MACRO_MODE_DESC[macroMode]}</span>
        </div>
        <Tabs.Root value={macroMode} onValueChange={(v) => setMacroMode(v as MacroMode)}>
          <Tabs.List className="bcr-seg" aria-label="Macros en el diario">
            <Tabs.Tab value="plain">Simple</Tabs.Tab>
            <Tabs.Tab value="mono">Con macros P·C·G</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
        <label className="bcr-switch">
          <Switch.Root className="bcr-switch-root" checked={dark} onCheckedChange={(checked) => setDark(checked)}>
            <Switch.Thumb className="bcr-switch-thumb" />
          </Switch.Root>
          Tema oscuro
        </label>
      </div>
      <div className="bcr-canvas">
        <GesturePhone macroMode={macroMode} onLog={setLog} label="Navegable · prueba día L 9 (corto), X 11 (medio), J 12 (largo)" />
        <GesturePhone macroMode={macroMode} forced={1} onLog={setLog} label="Encabezado compacto (fijo, para comparar)" />
        <aside className="bdg-notes">
          <div style={{ fontWeight: 600 }}>Último gesto</div>
          <div aria-live="polite" className="quiet">{log}</div>
          <div style={{ fontWeight: 600, marginTop: 12 }}>Cómo probar</div>
          <ul className="quiet">
            <li><strong>Dock:</strong> al abrir +, Peso y Ahora reemplazan la navegación a la misma altura; Elegir hora queda centrado arriba.</li>
            <li><strong>Desde el menú abierto:</strong> arrastra + sin levantar el dedo; vuelve al centro para corregir o baja para cancelar.</li>
            <li><strong>Macros en el diario:</strong> <em>Simple</em> muestra calorías por comida y porciones; <em>Con macros P·C·G</em> agrega macros monocromas configurables desde Configuración.</li>
            <li><strong>Alimentos:</strong> toca para editar o mantén pulsado un alimento o una hora para seleccionar (Copiar, Mover o Eliminar).</li>
            <li><strong>Portapapeles vivo:</strong> puedes navegar directo a otro día tras seleccionar para llevar tu selección; en días vacíos aparece la grilla rápida de horas y el botón principal conserva la hora original.</li>
            <li><strong>Toque en +:</strong> abre las 3 opciones (← Peso, ↑ Elegir hora, → Alimento ahora).</li>
            <li><strong>Swipe ← en +:</strong> abre directo el registro editorial de peso (sin fila de peso en el diario).</li>
            <li><strong>Swipe → en +:</strong> abre directo Agregar a la hora actual ({NOW}).</li>
            <li><strong>Swipe ↑ o mantener ({HOLD_MS} ms):</strong> abre directo el radial ascendente 05:00–23:00 (soltar en el centro cancela).</li>
            <li><strong>Sticky corto:</strong> día L 9 queda expandido sin scroll; día X 11 (desborde corto) llega al 100% compacto y hace snap al soltar.</li>
          </ul>
        </aside>
      </div>
    </div>
  );
}

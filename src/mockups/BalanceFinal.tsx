import { DailyDiary } from './BalanceDailyDiary';
import { DailyAdd } from './BalanceDailyAdd';
import { useRitmoMobile } from './BalanceRitmoMobile';
import { WebAccess, WebEditor, type WebEdit } from './BalanceRitmoWeb';
import { useEffect, useRef, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { Switch } from '@base-ui/react/switch';
import { Tabs } from '@base-ui/react/tabs';
import { F, GOAL, LOGS, RECENT, TODAY, WEEKDAYS, WEEKDAY_NAMES, WEEK_AVG, WEEK_KCAL, WEEK_MACROS, WEIGHT, fmt, pct, totals } from './balance-plus/data';
import type { Food, Meal } from './balance-plus/data';
import { fmtTime } from './balance-plus/gesture';
import { magnetsFrom, parseHour } from './balance-plus/dial2';
import type { V2Action } from './balance-plus/dial2';
import { PlusButton, PlusNavBar } from './balance-plus/navbar';
import type { NavTab } from './balance-plus/navbar';
import { RadialLayerV2 } from './balance-plus/RadialLayerV2';
import { usePlusGestureV2 } from './balance-plus/usePlusGestureV2';
import './balance-plus/theme.css';
import './BalancePrototypeStyle.css';
import './BalanceQuickAddV2.css';
import './BalanceFinal.css';

/*
 * UDS-038 · Balance Versión Final (Móvil + Web).
 * Consolida las decisiones aprobadas por Fabián:
 * - Estética del prototipo (UDS-036): Figtree, fondo plano #FFFFFF/#15171B, tarjetas sin borde #F5F6F8/#1D2025,
 *   rieles #ECEEF1/#25282E, acción primaria y + invertidos, acciones neutras, color reservado a macros UDS-018.
 * - Móvil: Navbar E (flotante corregida, 60 px con halo de 6 px, fila de 52 px con etiquetas y píldora activa)
 *   + Botón + v2 en modo Anillos (tap = comida ahora, hold = menú accesible, drag ↑ = peso, drag ↗ = dial de
 *   2 anillos acotado al día con imanes, aceleración de bordes y lectura central con etiqueta de fecha).
 * - Web: Paridad móvil (Diario + panel Registrar, Biblioteca, Resumen, Configuración) bajo los mismos tokens
 *   e incorporando veredicto y deltas rápidos de peso (3d/7d/30d) de UDS-033.
 */

type ViewFilter = 'both' | 'mobile' | 'web';
type MobileScreen = 'diary' | 'summary' | 'add';
type WebSection = 'diary' | 'library' | 'summary' | 'settings';

const Icon = ({ d, size = 19, width = 2 }: { d: string; size?: number; width?: number }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const I = {
  calendar: 'M4 9h16M8 3v4M16 3v4M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  back: 'M15 5l-7 7 7 7',
  search: 'M11 4.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM16 16l4 4',
  clock: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 7.5V12l3 2',
  diary: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8 9h8M8 13h8M8 17h5',
  library: 'M4 6h16M4 12h16M4 18h10',
  summary: 'M4 19h16M7 15v-4M12 15V7M17 15v-6',
  settings: 'M12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
};

const MACROS = [
  { key: 'p', name: 'Proteína', target: GOAL.p, color: 'var(--x-protein)' },
  { key: 'c', name: 'Carbohidratos', target: GOAL.c, color: 'var(--x-carbs)' },
  { key: 'f', name: 'Grasa', target: GOAL.f, color: 'var(--x-fat)' },
] as const;

const HABITUAL = ['08:00', '13:30', '20:00'].map(parseHour);

const WEIGHT_DELTAS = [
  { label: '3 días', value: '−0,2 kg' },
  { label: '7 días', value: '−0,6 kg' },
  { label: '30 días', value: '−1,8 kg' },
] as const;

const SOURCES: Record<string, Food[]> = {
  recent: RECENT,
  frequent: [F.avena, F.platano, F.pollo, F.porotos, F.cazuela],
  mine: [F.yogur, F.marraqueta],
};

const ALL_FOODS: (Food & { source: 'personal' | 'oficial' })[] = [
  { ...F.pollo, source: 'oficial' },
  { ...F.avena, source: 'oficial' },
  { ...F.marraqueta, source: 'personal' },
  { ...F.ensalada, source: 'oficial' },
  { ...F.platano, source: 'oficial' },
  { ...F.yogur, source: 'personal' },
  { ...F.porotos, source: 'oficial' },
  { ...F.cazuela, source: 'oficial' },
];

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

const dayTitle = (day: number) => {
  if (day === TODAY) return 'Hoy';
  if (day === TODAY - 1) return 'Ayer';
  if (day === TODAY + 1) return 'Mañana';
  return `${cap(WEEKDAY_NAMES[day - 9].slice(0, 3))} ${day} nov`;
};

const nowMin = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

function Seg<T extends string>({ label, value, onChange, items, className }: { label: string; value: T; onChange: (v: T) => void; items: [T, string][]; className?: string }) {
  return (
    <Tabs.Root value={value} onValueChange={(v) => onChange(v as T)}>
      <Tabs.List className={`bps-seg ${className ?? ''}`} aria-label={label}>
        {items.map(([v, l]) => <Tabs.Tab key={v} value={v}>{l}</Tabs.Tab>)}
      </Tabs.List>
    </Tabs.Root>
  );
}

function Meter({ value, max, color, thick }: { value: number; max: number; color?: string; thick?: boolean }) {
  return (
    <div aria-hidden="true" className={`bps-meter${thick ? ' is-thick' : ''}`}>
      <span style={{ width: pct(value, max), background: color }} />
    </div>
  );
}

function Macros({ t }: { t: { p: number; c: number; f: number } }) {
  return (
    <div className="bps-macros">
      {MACROS.map((m) => (
        <div key={m.key} className="bps-macro">
          <span className="bps-k">{m.name}</span>
          <span className="bps-macro-v">{t[m.key]}<small> / {m.target} g</small></span>
          <Meter value={t[m.key]} max={m.target} color={m.color} />
        </div>
      ))}
    </div>
  );
}

function mergeMeals(meals: Meal[], hour: string, foods: Food[]): Meal[] {
  const existing = meals.find((m) => m.hour === hour);
  if (existing) {
    return meals.map((m) => (m.hour === hour ? { ...m, foods: [...m.foods, ...foods] } : m));
  }
  return [...meals, { hour, foods }].sort((a, b) => a.hour.localeCompare(b.hour));
}

/* -------------------------------------------------------------------------- */
/* Mobile Final Prototype (Estética UDS-036 + Navbar E + Botón + v2 Anillos)  */
/* -------------------------------------------------------------------------- */

const INITIAL_LOGS: Record<number, Meal[]> = {
  ...LOGS,
  [TODAY]: [
    { hour: '08:00', foods: [F.avena, F.platano] },
    { hour: '10:30', foods: [F.yogur] },
    { hour: '13:00', foods: [F.pollo, F.ensalada] },
    { hour: '17:00', foods: [F.marraqueta] },
    { hour: '20:30', foods: [F.cazuela, F.ensalada] },
  ],
};

function summaryHistory(range: string, ritmo: boolean) {
  // Independent historical sample ending yesterday, with the same tail for all ranges.
  const history = [2040, 2120, 1960, 2280, 2010, 1930, 2140, 2160, 1910, 2010, 2080, 2250, 1940, 2000];
  const series = Array.from({ length: Number(range) }, (_, i) => {
    const ago = Number(range) - i - 1;
    return history[history.length - 1 - ago % history.length] + 20 * Math.floor(ago / history.length);
  });
  const average = ritmo ? Math.round(series.reduce((sum, x) => sum + x, 0) / series.length) : WEEK_AVG;
  const trend = ({ '7': '−0,6', '14': '−0,9', '30': '−1,8', '90': '−3,4' } as Record<string, string>)[range];
  const trendLabel = ritmo ? `${trend} kg en ${range} días` : WEIGHT.delta;

  return { series, average, trendLabel };
}

function MobilePrototype({ daily = false, ritmo, dark, onToggleDark }: { daily?: boolean; ritmo: boolean; dark:boolean; onToggleDark:(v:boolean)=>void }) {
  const phoneRef = useRef<HTMLDivElement>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  const timeRef = useRef<HTMLInputElement>(null);
  const diaryScrollRef = useRef<HTMLDivElement>(null);

  const [screen, setScreen] = useState<MobileScreen>('diary');
  const [day, setDay] = useState(TODAY);
  const [logs, setLogs] = useState<Record<number, Meal[]>>(daily ? LOGS : INITIAL_LOGS);
  const [isScrolled, setIsScrolled] = useState(false);
  const [targetHour, setTargetHour] = useState(() => fmtTime(nowMin()));
  const [source, setSource] = useState('recent');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Set<string>>(() => new Set(['Pollo con arroz']));
  const [range, setRange] = useState('7');
  const [sheet, setSheet] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = (msg: string) => {
    setToast(msg);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 1900);
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const syncDiaryScroll = () => {
    const scroller = diaryScrollRef.current;
    if (!scroller || screen !== 'diary') {
      setIsScrolled(false);
      return;
    }
    setIsScrolled(scroller.scrollTop > 2);
  };

  useEffect(() => {
    const scroller = diaryScrollRef.current;
    if (scroller) scroller.scrollTop = 0;
    setIsScrolled(false);
  }, [day, screen]);

  const meals = logs[day] ?? [];
  const mobile = useRitmoMobile({
    day, setDay, meals, dark, onToggleDark, logs,
    save: next => setLogs(cur => ({ ...cur, ...next })),
  });
  const explore = (page: Parameters<typeof mobile.open>[0]) => {
    setScreen('diary');
    mobile.open(page);
  };
  const t = totals(meals);
  const labelForDay = dayTitle(day);
  const magnets = magnetsFrom(meals.map((m) => parseHour(m.hour)), HABITUAL);

  const openAddAt = (hour: string) => {
    mobile.close();
    setTargetHour(hour);
    setPicked(new Set());
    setQuery('');
    setScreen('add');
  };

  const saveFoods = (items: Food[]) => {
    if (items.length === 0) return;
    setLogs((cur) => ({ ...cur, [day]: mergeMeals(cur[day] ?? [], targetHour, items) }));
    setScreen('diary');
    show(`${items.length === 1 ? '1 alimento' : `${items.length} alimentos`} · ${labelForDay} ${targetHour}`);
  };

  const g = usePlusGestureV2({
    containerRef: phoneRef,
    fabRef,
    dialMode: 'rings',
    nowMin,
    magnets: () => magnets,
    onTap: () => {
      const h = fmtTime(nowMin());
      openAddAt(h);
      show(`Registrar comida · ${labelForDay} ${h}`);
    },
    onAction: (id: V2Action) => {
      if (id === 'weight') {
        ritmo ? explore('weight') : show(`Peso registrado · ${labelForDay}`);
      } else {
        setSheet(fmtTime(Math.floor(nowMin() / 15) * 15));
      }
    },
    onDialRelease: (min) => {
      const h = fmtTime(min);
      openAddAt(h);
      show(`Comida · ${labelForDay} a las ${h}`);
    },
  });

  const filteredAdd = SOURCES[source].filter((f) => f.name.toLowerCase().includes(query.trim().toLowerCase()));
  const pickedKcal = Object.values(F).filter((f) => picked.has(f.name)).reduce((s, f) => s + f.kcal, 0);
  const { series, average, trendLabel } = summaryHistory(range, ritmo);
  const remaining = mobile.target - t.kcal;
  const showWeight = !ritmo || mobile.tracking;
  const scale = ritmo ? Math.min(92, 112 * mobile.target / Math.max(...series)) : 92;
  const currentTab: NavTab = mobile.page === 'measures' || mobile.page === 'weight'
    ? 'measures'
    : mobile.page && !['calendar', 'labels', 'batch', 'nutrition'].includes(mobile.page)
      ? 'profile'
      : screen === 'summary' ? 'summary' : 'diary';

  return (
    <div className="bf-mobile-grid">
      <div className="bps-board">
        <div className="bps-board-label">Balance Móvil · Interactúa con el diario y el botón +</div>
        <div ref={phoneRef} className={daily ? 'bps-phone bcr daily-phone' : 'bps-phone'} data-theme={dark ? 'dark' : 'light'} data-bar="E" >
          {mobile.view ?? (daily && screen === 'diary' ? (
            <DailyDiary key={day} day={day} logs={logs} selectDay={setDay} onAdd={openAddAt}
              target={mobile.target} showMacros={mobile.showMacros}
              onCalendar={() => explore('calendar')} onNutrition={() => explore('nutrition')}
              onEdit={(key, hour) => mobile.open('batch', key, hour)} />
          ) : daily && screen === 'add' ? (
            <DailyAdd hour={targetHour} dayLabel={labelForDay} onTime={() => setSheet(targetHour)}
              onSave={saveFoods} onBack={() => setScreen('diary')}
              onLabels={() => { setScreen('diary'); mobile.open('labels', undefined, targetHour); }} />
          ) : screen === 'diary' ? (
            <>
              <div className={`bf-diary-chrome${isScrolled ? ' is-scrolled' : ''}`}>
                <header className="bps-top">
                  <div>
                    <p className="bps-date">{cap(WEEKDAY_NAMES[day - 9])}, {day} de noviembre</p>
                    <div className={ritmo ? 'br-day-title' : undefined}>
                      <h2 className="bps-h1">{labelForDay}</h2>
                      {ritmo && <span className="bps-k" aria-live="polite">
                        {remaining === 0 ? 'Meta alcanzada' : (
                          <><b>{fmt(Math.abs(remaining))} kcal</b> {remaining > 0 ? 'disponibles' : 'sobre la meta'}</>
                        )}
                      </span>}
                    </div>
                  </div>
                  <button type="button" className="bps-round" aria-label={ritmo?'Calendario':'Volver a hoy'} onClick={() => ritmo?explore('calendar'):setDay(TODAY)}>
                    <Icon d={I.calendar} />
                  </button>
                </header>
                <nav aria-label="Semana" className="bps-week">
                  {WEEKDAYS.map((letter, i) => {
                    const n = 9 + i;
                    return (
                      <button
                        key={n}
                        type="button"
                        className={`bps-day${logs[n]?.length ? ' is-logged' : ''}${n > TODAY ? ' is-future' : ''}`}
                        aria-pressed={n === day}
                        aria-label={`${WEEKDAY_NAMES[i]} ${n} de noviembre`}
                        onClick={() => setDay(n)}
                      >
                        <span className="bps-day-l">{letter}</span>
                        <span className="bps-day-n">{n}</span>
                        <span aria-hidden="true" className="bps-dot" />
                      </button>
                    );
                  })}
                </nav>

                <section aria-label="Resumen del día" className="bf-diary-summary-bar">
                  <div className="bf-sm-grid" data-simple={ritmo && !mobile.showMacros ? true : undefined}>
                    <div className="bf-sm-cell is-kcal">
                      <span className="bf-sm-val">
                        <strong>{fmt(t.kcal)}</strong>
                        <small>/{fmt(mobile.target)}</small>
                      </span>
                      <span aria-hidden="true" className="bf-sm-bar">
                        <span style={{ width: pct(t.kcal, mobile.target), background: 'var(--x-ink)' }} />
                      </span>
                    </div>
                    <div className="bf-sm-cell">
                      <span className="bf-sm-val"><b>P</b> {t.p}g</span>
                      <span aria-hidden="true" className="bf-sm-bar">
                        <span style={{ width: pct(t.p, GOAL.p), background: 'var(--x-protein)' }} />
                      </span>
                    </div>
                    <div className="bf-sm-cell">
                      <span className="bf-sm-val"><b>C</b> {t.c}g</span>
                      <span aria-hidden="true" className="bf-sm-bar">
                        <span style={{ width: pct(t.c, GOAL.c), background: 'var(--x-carbs)' }} />
                      </span>
                    </div>
                    <div className="bf-sm-cell">
                      <span className="bf-sm-val"><b>G</b> {t.f}g</span>
                      <span aria-hidden="true" className="bf-sm-bar">
                        <span style={{ width: pct(t.f, GOAL.f), background: 'var(--x-fat)' }} />
                      </span>
                    </div>
                  </div>
                </section>
              </div>

              <div ref={diaryScrollRef} className="bps-scroll" onScroll={syncDiaryScroll}>
                <div className="bf-diary-body">
                  {ritmo ? <div className="br-tools"><h3 className="bps-h3">Comidas</h3>
                    <button onClick={()=>explore('nutrition')}>Nutrición</button>
                    <button onClick={()=>explore('batch')}>Seleccionar</button></div> :
                    <h3 className="bps-h3" style={{ marginTop: 6 }}>Comidas</h3>}
                  {meals.length === 0 ? (
                    <p className="bps-empty">{day > TODAY ? 'Este día todavía no llega.' : 'Sin registros este día. Toca + para registrar ahora o mantén para otra hora.'}</p>
                  ) : (
                    meals.map((m) => (
                      <section key={m.hour} aria-label={`Comidas de las ${m.hour}`} className="bps-group">
                        <div className="bps-group-h"><b>{m.hour}</b><span>{fmt(totals([m]).kcal)} kcal</span></div>
                        <ul className="bps-log">
                          {m.foods.map((f, idx) => (
                            <li key={`${f.name}-${idx}`}>
                              {ritmo ? <button className="bps-li-main br-item" onClick={()=>mobile.open('batch',m.hour+'-'+idx,m.hour)}><b>{f.name}</b><span>{f.portion}</span></button> :
                              <span className="bps-li-main"><b>{f.name}</b><span>{f.portion}</span></span>}
                              <span className="bps-li-v">{f.kcal}</span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    ))
                  )}
                </div>
              </div>
            </>
          ) : (
            <div ref={diaryScrollRef} className="bps-scroll">
              {screen === 'summary' && (
              <div className="bps-screen">
                <header className="bps-top">
                  <div>
                    <p className="bps-date">{ritmo ? `Hasta ayer · ${range} días` : `Últimos ${range} días`}</p>
                    <h2 className="bps-h1">Resumen</h2>
                  </div>
                  <Seg label="Periodo móvil" value={range} onChange={setRange} items={[['7', '7 d'], ['30', '30 d'], ['90', '90 d']]} />
                </header>
                <section className="bps-stats">
                  <div className="bps-card bps-stat"><span className="bps-k">Promedio</span><span className="bps-mid">{fmt(average)} <small>kcal</small></span></div>
                  {showWeight && <div className="bps-card bps-stat"><span className="bps-k">Peso</span><span className="bps-mid">{WEIGHT.now} <small>kg</small></span></div>}
                </section>
                {showWeight && <section className="bps-card bps-block">
                  <div className="bps-block-h"><b>Tendencia de peso</b><span className="bps-k">{trendLabel}</span></div>
                  <div className="bf-delta-row">
                    {WEIGHT_DELTAS.map((d) => (
                      <div key={d.label} className="bf-delta-pill">
                        <span>{d.label}</span>
                        <strong>{d.value}</strong>
                      </div>
                    ))}
                  </div>
                  <svg role="img" aria-label={`Tendencia de peso: ${trendLabel}`} viewBox="0 0 310 70" className="bps-trend">
                    <path d={WEIGHT.path} />
                    <circle cx={306} cy={54} r={5} />
                  </svg>
                </section>}
                <section className="bps-card bps-block">
                  <div className="bps-block-h"><b>Calorías</b><span className="bps-k">meta {fmt(mobile.target)}</span></div>
                  <div role="img" aria-label="Calorías por día frente a la meta" className="bps-chart" style={ritmo ? {gridTemplateColumns: `repeat(${range}, 1fr)`, gap: Number(range) > 7 ? 1 : 6} : undefined}>
                    <div aria-hidden="true" className="bps-goal" style={{ bottom: scale }} />
                    {(ritmo ? series : WEEK_KCAL).map((k, i) => (
                      <div key={i} className={`bps-bar${!k ? ' is-empty' : i === (ritmo ? series.length - 1 : 3) ? ' is-current' : ''}`} style={{ height: k ? Math.round((k / mobile.target) * scale) : 4 }} />
                    ))}
                  </div>
                  {ritmo ? <div className="bps-block-h bps-k"><span>Hace {range} días</span><span>Ayer</span></div> : <div aria-hidden="true" className="bps-axis">{WEEKDAYS.map((l) => <span key={l}>{l}</span>)}</div>}
                </section>
                <section className="bps-card bps-block">
                  <div className="bps-block-h"><b>Macros promedio</b></div>
                  <Macros t={WEEK_MACROS} />
                </section>
              </div>
            )}

            {screen === 'add' && (
              <div className="bps-screen">
                <header className="bps-top">
                  <button type="button" className="bps-round" aria-label="Volver al diario" onClick={() => setScreen('diary')}>
                    <Icon d={I.back} width={2.2} />
                  </button>
                  <button type="button" className="bps-pill" aria-label={`Cambiar hora, ${labelForDay} ${targetHour}`} onClick={() => setSheet(targetHour)}>
                    <Icon d={I.clock} size={16} width={2.2} />{labelForDay} · {targetHour}
                  </button>
                </header>
                <h2 className="bps-h1" style={{ marginBottom: 16 }}>Agregar</h2>
                <label className="bps-field">
                  <Icon d={I.search} size={18} width={2.2} />
                  <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar alimento" placeholder="Buscar alimento" />
                </label>
                <Seg label="Origen" value={source} onChange={setSource} className="is-chips" items={[['recent', 'Recientes'], ['frequent', 'Frecuentes'], ['mine', 'Mis alimentos']]} />
                {ritmo && <button className="bps-pill" onClick={()=>{setScreen('diary');mobile.open('labels',undefined,targetHour)}}>Biblioteca y etiquetas</button>}
                <ul className="bps-log bps-pick">
                  {filteredAdd.map((f) => {
                    const on = picked.has(f.name);
                    return (
                      <li key={f.name}>
                        <span className="bps-li-main"><b>{f.name}</b><span>{f.portion} · {f.kcal} kcal</span></span>
                        <button
                          type="button"
                          className={`bps-round is-sm${on ? ' is-on' : ''}`}
                          aria-pressed={on}
                          aria-label={`${on ? 'Quitar' : 'Agregar'} ${f.name}`}
                          onClick={() => setPicked((cur) => { const next = new Set(cur); if (next.has(f.name)) next.delete(f.name); else next.add(f.name); return next; })}
                        >
                          <Icon d={on ? I.check : I.plus} size={17} width={2.6} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            </div>
          ))}

          {screen === 'add' && !mobile.page ? daily ? null : (
            <footer className="bps-foot">
              <div aria-live="polite">
                <b>{picked.size} {picked.size === 1 ? 'alimento' : 'alimentos'}</b>
                <span className="bps-k">{fmt(pickedKcal)} kcal · {labelForDay} {targetHour}</span>
              </div>
              <button type="button" className="bps-primary" disabled={picked.size === 0} onClick={() => saveFoods(Object.values(F).filter(f => picked.has(f.name)))}>Guardar</button>
              <span aria-hidden="true" className="bpx-home" />
            </footer>
          ) : ['login','callback','logout'].includes(mobile.page ?? '') ? null : (
            <>
              <PlusNavBar
                current={currentTab}
                labels
                shape="float"
                onTab={(tab) => { mobile.close(); if (tab === 'diary' || tab === 'summary') setScreen(tab); else if (ritmo) explore(tab); else show(`Pestaña ${tab} · fuera de demo`); }}
              />
              <RadialLayerV2
                mode={g.mode}
                hot={g.hot}
                dial={g.dial}
                center={g.center}
                dialMode="rings"
                magnets={magnets}
                dayLabel={labelForDay}
                onDismiss={g.close}
                onPick={(id) => {
                  g.close();
                  if (id === 'time') setSheet(fmtTime(Math.floor(nowMin() / 15) * 15));
                  else ritmo ? explore('weight') : show(`Peso registrado · ${labelForDay}`);
                }}
              />
              <PlusButton
                buttonRef={fabRef}
                visual={g.visual}
                pressed={g.pressed}
                className="is-float"
                aria-label="Registrar comida ahora. Mantén para peso u otra hora; flecha arriba abre el menú"
                aria-expanded={g.mode === 'menu'}
                {...g.handlers}
              />
            </>
          )}

          <div role="status" className={`bps-toast${toast ? ' is-shown' : ''}`}>{toast}</div>

          <Dialog.Root open={sheet !== null} onOpenChange={(open) => { if (!open) setSheet(null); }} modal="trap-focus">
            <Dialog.Portal container={phoneRef}>
              <Dialog.Backdrop className="qv2-sheet-scrim" />
              <Dialog.Popup className="qv2-sheet" initialFocus={timeRef} finalFocus={fabRef}>
                <form onSubmit={(e) => { e.preventDefault(); const h = sheet || '12:00'; setSheet(null); openAddAt(h); }}>
                  <Dialog.Title className="qv2-sheet-title">¿A qué hora comiste?</Dialog.Title>
                  <Dialog.Description className="bps-k">{labelForDay} · de 00:00 a {daily ? '23:59' : '23:45'}.</Dialog.Description>
                  <label className="bps-field">
                    <input ref={timeRef} type="time" step={daily ? 60 : 900} min="00:00" max={daily ? "23:59" : "23:45"} value={sheet ?? ''} aria-label="Hora" onChange={(e) => setSheet(e.target.value)} />
                  </label>
                  <div className="qv2-sheet-row">
                    <Dialog.Close className="qv2-ghost">Cancelar</Dialog.Close>
                    <button type="submit" className="bps-primary">Elegir hora</button>
                  </div>
                </form>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </div>

      {ritmo ? <div onChangeCapture={()=>setScreen('diary')}>{mobile.selector}</div> : <aside className="bf-spec-card" aria-label="Decisiones consolidadas">
        <div>
          <h3>Decisiones cerradas</h3>
          <p className="bps-k" style={{ marginTop: 4 }}>Contrato visual y gestual para la implementación en Balance.</p>
        </div>
        <div className="bf-spec-pills">
          <span className="bf-spec-pill">Figtree única</span>
          <span className="bf-spec-pill">Tarjetas sin borde</span>
          <span className="bf-spec-pill">Navbar E flotante</span>
          <span className="bf-spec-pill">Dial · Anillos</span>
          <span className="bf-spec-pill">Macros UDS-018</span>
        </div>
        <dl className="bf-spec-list">
          <div><dt>Tocar + (&lt; 220 ms)</dt><dd>Abre Agregar directo para el día visible a la hora actual. Sin menú.</dd></div>
          <div><dt>Mantener + y soltar</dt><dd>Menú accesible con Peso y Comida a otra hora (abre selector 00:00–23:45).</dd></div>
          <div><dt>Mantener y deslizar ↑</dt><dd>Registra peso en el día seleccionado.</dd></div>
          <div><dt>Mantener y deslizar ↗</dt><dd>Dial de 2 anillos acotado al día: interior 15 min con imanes; exterior ±1 h conservando minutos. La lectura central muestra el día activo ({labelForDay}).</dd></div>
          <div><dt>Volver al +</dt><dd>Cancela el gesto sin registrar.</dd></div>
          <div><dt>Scroll del diario</dt><dd>Cabecera, calendario semanal y barra compacta de calorías + P · C · G fijos arriba; solo las comidas hacen scroll debajo, sin tarjeta gigante ni parpadeo.</dd></div>
        </dl>
      </aside>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Web Final Prototype (BAL-111 parity + Prototype tokens + UDS-033 summary)  */
/* -------------------------------------------------------------------------- */

function WebPrototype({ ritmo, dark, onToggleDark }: { ritmo: boolean; dark: boolean; onToggleDark: (v: boolean) => void }) {
  const [section, setSection] = useState<WebSection>('diary');
  const [day, setDay] = useState(TODAY);
  const [logs, setLogs] = useState<Record<number, Meal[]>>(LOGS);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [query, setQuery] = useState('');
  const [timeMode, setTimeMode] = useState<'now' | 'other'>('now');
  const [staged, setStaged] = useState<Set<string>>(() => new Set(['Pollo con arroz']));
  const [libFilter, setLibFilter] = useState<'all' | 'personal' | 'oficial'>('all');
  const [libSelected, setLibSelected] = useState<string>(ALL_FOODS[0].name);
  const [range, setRange] = useState('30');
  const [weightEnabled, setWeightEnabled] = useState(true);

  const frame = useRef<HTMLDivElement>(null);
  const [signedIn, setSignedIn] = useState(true);
  const [edit, setEdit] = useState<WebEdit | null>(null);
  const [library, setLibrary] = useState(ALL_FOODS);
  const [customTime, setCustomTime] = useState('19:30');
  const stagedFoods = (ritmo ? library : Object.values(F)).filter(food => staged.has(food.name));

  const meals = logs[day] ?? [];
  const t = totals(meals);
  const left = GOAL.kcal - t.kcal;
  const labelForDay = dayTitle(day);

  const toggleSel = (key: string) => {
    setSelectedIds((cur) => {
      const next = new Set(cur);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };

  const commitStaged = () => {
    const items = stagedFoods;
    if (items.length === 0) return;
    const hour = timeMode === 'now' ? fmtTime(nowMin()) : customTime;
    setLogs((cur) => ({ ...cur, [day]: mergeMeals(cur[day] ?? [], hour, items) }));
    setStaged(new Set());
  };

  const filteredLog = (ritmo ? library : RECENT).filter((f) => f.name.toLowerCase().includes(query.trim().toLowerCase()));
  const filteredLib = library.filter((f) => libFilter === 'all' || f.source === libFilter);
  const available = ritmo ? filteredLib : ALL_FOODS;
  const activeLibFood = available.find((f) => f.name === libSelected) ?? available[0];
  const finishEdit = () => {
    setSelectedIds(new Set());
    setEdit(null);
  };

  const updateFood = (next?: Food, hour = '') => {
    if (edit?.kind === 'entry') {
      const kept = meals.map(m => m.hour === edit.hour
        ? { ...m, foods: m.foods.filter((_, idx) => idx !== edit.index) }
        : m).filter(m => m.foods.length);
      setLogs({ ...logs, [day]: next ? mergeMeals(kept, hour, [next]) : kept });
    } else if (edit?.kind === 'food') {
      const original = edit.food?.name;
      const kept = library.filter(item => item.name !== original);
      setLibrary(next ? [{ ...next, source: 'personal' }, ...kept] : kept);
      if (original && staged.has(original)) {
        const updated = new Set(staged);
        updated.delete(original);
        if (next) updated.add(next.name);
        setStaged(updated);
      }
      setLibSelected(next?.name ?? kept[0].name);
      setLibFilter('all');
    }
    finishEdit();
  };

  const transfer = (target: number) => {
    let destination = logs[target] ?? [];
    const source = meals.map(m => {
      const chosen = (_: Food, idx: number) => selectedIds.has(`${m.hour}-${m.foods[idx].name}-${idx}`);
      const items = m.foods.filter(chosen);
      if (items.length) destination = mergeMeals(destination, m.hour, items);
      return { ...m, foods: m.foods.filter((food, idx) => !chosen(food, idx)) };
    });
    setLogs({ ...logs, [day]: edit?.kind === 'move' ? source.filter(m => m.foods.length) : meals, [target]: destination });
    setDay(target);
    finishEdit();
  };
  const scale = 120 - 28;
  const { series, average, trendLabel } = summaryHistory(range, ritmo);
  const showWeight = !ritmo || weightEnabled;

  const NAV: { id: WebSection; label: string; icon: string }[] = [
    { id: 'diary', label: 'Diario', icon: I.diary },
    { id: 'library', label: 'Biblioteca', icon: I.library },
    { id: 'summary', label: 'Resumen', icon: I.summary },
    { id: 'settings', label: 'Configuración', icon: I.settings },
  ];

  if (ritmo && !signedIn) return <WebAccess onLogin={() => { setSignedIn(true); setSection('diary'); }} />;

  return (
    <div className="bf-web-frame" ref={frame}>
      {edit && <WebEditor edit={edit} container={frame} day={day} names={library.map(f => f.name)}
        close={() => setEdit(null)} save={updateFood} transfer={transfer} remove={() => updateFood()} />}
      <nav className="bf-web-nav" aria-label="Navegación Balance Web">
        <div className="bf-web-brand">
          <strong>Balance</strong>
          <span className="bf-web-sync"><i aria-hidden="true" />Al día</span>
        </div>
        <div className="bf-web-links">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className="bf-web-link"
              aria-current={section === item.id ? 'page' : undefined}
              onClick={() => setSection(item.id)}
            >
              <Icon d={item.icon} size={18} />
              {item.label}
            </button>
          ))}
        </div>
        <div className="bf-web-nav-foot">
          <strong>Fabián</strong>
          <span>Meta {fmt(GOAL.kcal)} kcal · Sync activo</span>
        </div>
      </nav>

      <main className="bf-web-main">
        {section === 'diary' && (
          <>
            <header className="bf-web-head">
              <div>
                <p className="bps-date">{cap(WEEKDAY_NAMES[day - 9])}, {day} de noviembre</p>
                <h3>{labelForDay}</h3>
              </div>
              <button type="button" className="bps-pill" onClick={() => { setDay(TODAY); if (ritmo) finishEdit(); }}>
                <Icon d={I.calendar} size={15} />Ir a hoy
              </button>
            </header>

            <div className="bf-web-diary-grid">
              <div className="bf-web-col">
                <nav aria-label="Semana web" className="bps-week" style={{ marginBottom: 0 }}>
                  {WEEKDAYS.map((letter, i) => {
                    const n = 9 + i;
                    return (
                      <button
                        key={n}
                        type="button"
                        className={`bps-day${logs[n]?.length ? ' is-logged' : ''}${n > TODAY ? ' is-future' : ''}`}
                        aria-pressed={n === day}
                        onClick={() => { setDay(n); setSelectedIds(new Set()); }}
                      >
                        <span className="bps-day-l">{letter}</span>
                        <span className="bps-day-n">{n}</span>
                        <span aria-hidden="true" className="bps-dot" />
                      </button>
                    );
                  })}
                </nav>

                <section className="bps-card bps-today">
                  <div className="bps-kcal-row">
                    <div>
                      <span className="bps-big">{fmt(t.kcal)}</span>
                      <span className="bps-k">de {fmt(GOAL.kcal)} kcal</span>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span className="bps-mid">{fmt(Math.abs(left))}</span>
                      <span className="bps-k">{left >= 0 ? 'te quedan' : 'sobre la meta'}</span>
                    </div>
                  </div>
                  <Meter value={t.kcal} max={GOAL.kcal} thick />
                  <Macros t={t} />
                </section>

                {selectedIds.size > 0 && (
                  <div className="bf-sel-bar" role="region" aria-label="Acciones de selección">
                    <span>{selectedIds.size} seleccionados</span>
                    <div className="bf-sel-actions">
                      <button type="button" className="bf-sel-btn" onClick={() => ritmo ? setEdit({ kind: 'copy' }) : setSelectedIds(new Set())}>{ritmo ? 'Copiar' : 'Copiar a Hoy'}</button>
                      <button type="button" className="bf-sel-btn" onClick={() => ritmo ? setEdit({ kind: 'move' }) : setSelectedIds(new Set())}>Mover</button>
                      <button type="button" className="bf-sel-btn" onClick={() => setSelectedIds(new Set())}>Cancelar</button>
                    </div>
                  </div>
                )}

                {meals.length === 0 ? (
                  <p className="bps-empty">Sin comidas registradas este día. Usa el panel Registrar a la derecha.</p>
                ) : (
                  meals.map((m) => (
                    <section key={m.hour} className="bps-group" style={{ marginTop: 4 }}>
                      <div className="bps-group-h"><b>{m.hour}</b><span>{fmt(totals([m]).kcal)} kcal</span></div>
                      <ul className="bps-log">
                        {m.foods.map((f, idx) => {
                          const key = `${m.hour}-${f.name}-${idx}`;
                          const checked = selectedIds.has(key);
                          return (
                            <li key={key}>
                              <button type="button" className="bf-check" aria-pressed={checked} aria-label={`Seleccionar ${f.name}`} onClick={() => toggleSel(key)}>
                                {checked && <Icon d={I.check} size={13} width={2.8} />}
                              </button>
                              <span className="bps-li-main"><b>{f.name}</b><span>{f.portion} · P {f.p} · C {f.c} · G {f.f}</span></span>
                              <span className="bps-li-v">{f.kcal}</span>
                              {ritmo && <button className="br-edit" aria-label={`Editar ${f.name}`} onClick={() => setEdit({ kind: 'entry', food: f, hour: m.hour, index: idx })}>
                                <Icon d="M4 16 16 4l4 4L8 20H4zM13 7l4 4" size={16} />
                              </button>}
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ))
                )}
              </div>

              <aside className="bf-web-log-panel" aria-label="Panel registrar">
                <div className="bf-web-panel-head">
                  <b>{ritmo ? 'Registrar comida' : `Registrar en ${labelForDay}`}</b>
                  <Seg label="Hora web" value={timeMode} onChange={setTimeMode} items={[['now', 'Ahora'], ['other', ritmo ? 'Otra hora' : '19:30']]} />
                </div>
                {ritmo && timeMode === 'other' && <label className="br-time">Hora del registro<input type="time" value={customTime} onChange={event => setCustomTime(event.target.value)} /></label>}
                <label className="bps-field">
                  <Icon d={I.search} size={17} width={2.2} />
                  <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar alimento" aria-label="Buscar alimento en web" />
                </label>
                {ritmo && !filteredLog.length && <p className="bps-k">Sin resultados. Puedes crear el alimento en Biblioteca.</p>}
                <ul className="bps-log bps-pick">
                  {filteredLog.map((f) => {
                    const on = staged.has(f.name);
                    return (
                      <li key={f.name}>
                        <span className="bps-li-main"><b>{f.name}</b><span>{f.portion} · {f.kcal} kcal</span></span>
                        <button
                          type="button"
                          className={`bps-round is-sm${on ? ' is-on' : ''}`}
                          aria-pressed={on}
                          aria-label={`${on ? 'Quitar' : 'Agregar'} ${f.name}`}
                          onClick={() => setStaged((cur) => { const next = new Set(cur); if (next.has(f.name)) next.delete(f.name); else next.add(f.name); return next; })}
                        >
                          <Icon d={on ? I.check : I.plus} size={16} width={2.6} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <div className="bf-web-panel-foot">
                  <div>
                    <b style={{ display: 'block', fontSize: 14 }}>{staged.size} {ritmo && staged.size === 1 ? 'seleccionado' : 'seleccionados'}</b>
                    <span className="bps-k">{fmt(stagedFoods.reduce((s, f) => s + f.kcal, 0))} kcal</span>
                  </div>
                  <button type="button" className="bps-primary" disabled={staged.size === 0 || (timeMode === 'other' && !customTime)} onClick={commitStaged}>Registrar</button>
                </div>
              </aside>
            </div>
          </>
        )}

        {section === 'library' && (
          <>
            <header className="bf-web-head">
              <div>
                <p className="bps-date">Catálogo personal y oficial</p>
                <h3>Biblioteca</h3>
              </div>
              <Seg label="Filtro biblioteca" value={libFilter} onChange={setLibFilter} items={[['all', 'Todos'], ['personal', 'Mis alimentos'], ['oficial', 'Oficial']]} />
            </header>
            {ritmo && <div><button className="bps-pill" onClick={() => setEdit({ kind: 'food' })}><Icon d={I.plus} size={16} />Nuevo alimento</button></div>}
            <div className="bf-lib-grid">
              <div>
                {!filteredLib.length && <p className="bps-k">Todavía no tienes alimentos personales.</p>}
                {filteredLib.map((f) => (
                  <button
                    key={f.name}
                    type="button"
                    className="bf-lib-row"
                    aria-current={activeLibFood.name === f.name ? 'true' : undefined}
                    onClick={() => setLibSelected(f.name)}
                  >
                    <span className="bps-li-main"><b>{f.name}</b><span>{f.portion} · {f.source === 'personal' ? 'Personal' : 'Oficial'}</span></span>
                    <span className="bf-lib-macros">
                      <span style={{ color: 'var(--x-protein)' }}>P {f.p}</span>
                      <span style={{ color: 'var(--x-carbs)' }}>C {f.c}</span>
                      <span style={{ color: 'var(--x-fat)' }}>G {f.f}</span>
                    </span>
                    <span className="bps-li-v">{f.kcal}</span>
                  </button>
                ))}
              </div>
              {activeLibFood && <aside className="bps-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <span className="bps-k">{activeLibFood.source === 'personal' ? 'Alimento personal' : 'Catálogo oficial'}</span>
                  <h4 style={{ margin: '4px 0 0', fontSize: 20, fontWeight: 800 }}>{activeLibFood.name}</h4>
                  <span className="bps-k">{activeLibFood.portion}</span>
                </div>
                <span className="bps-big">{activeLibFood.kcal} <small style={{ fontSize: 15, fontWeight: 600, color: 'var(--x-muted)' }}>kcal</small></span>
                <Macros t={activeLibFood} />
                {ritmo && <>
                  <button className="bps-primary" onClick={() => {
                    setStaged(new Set([...staged, activeLibFood.name]));
                    setQuery('');
                    setSection('diary');
                  }}>Agregar al registro</button>
                  {activeLibFood.source === 'personal' && <button className="bps-pill" onClick={() => setEdit({ kind: 'food', food: activeLibFood })}>Editar alimento</button>}
                </>}
              </aside>}
            </div>
          </>
        )}

        {section === 'summary' && (
          <>
            <header className="bf-web-head">
              <div>
                <p className="bps-date">{ritmo ? `Últimos ${range} días completos · hasta ayer` : 'Balance energético y tendencia'}</p>
                <h3>Resumen</h3>
              </div>
              <Seg label="Periodo web" value={range} onChange={setRange} items={[['7', '7 d'], ['14', '14 d'], ['30', '30 d'], ['90', '90 d']]} />
            </header>

            <section className="bf-verdict" aria-label="Veredicto del periodo">
              <div>
                <strong>{ritmo ? `Promedio de ${fmt(GOAL.kcal - average)} kcal por debajo de la meta diaria` : 'En ritmo de déficit suave (−150 kcal/día)'}</strong>
                <span>Promedio de {fmt(average)} kcal frente a meta de {fmt(GOAL.kcal)} kcal{showWeight && ' · tendencia estable a la baja'}.</span>
              </div>
              {showWeight && <div className="bf-delta-row" style={{ minWidth: 260 }}>
                {WEIGHT_DELTAS.map((d) => (
                  <div key={d.label} className="bf-delta-pill">
                    <span>{d.label}</span>
                    <strong>{d.value}</strong>
                  </div>
                ))}
              </div>}
            </section>

            <section className="bf-web-kpis" data-weight={showWeight}>
              <div className="bps-card bps-stat"><span className="bps-k">Promedio diario</span><span className="bps-mid">{fmt(average)} <small>kcal</small></span></div>
              {showWeight && <div className="bps-card bps-stat"><span className="bps-k">Peso tendencia</span><span className="bps-mid">{WEIGHT.now} <small>kg</small></span></div>}
              <div className="bps-card bps-stat"><span className="bps-k">{ritmo ? 'Dentro de la meta' : 'Adherencia'}</span><span className="bps-mid">{ritmo ? `${series.filter(k => k <= GOAL.kcal).length} / ${range}` : '6 / 7'} <small>días</small></span></div>
            </section>

            <section className="bf-web-charts" data-weight={showWeight}>
              <div className="bps-card bps-block" style={{ marginBottom: 0 }}>
                <div className="bps-block-h"><b>Calorías vs meta</b><span className="bps-k">meta {fmt(GOAL.kcal)}</span></div>
                <div role="img" aria-label="Calorías por día en web" className="bps-chart" style={ritmo ? { gridTemplateColumns: `repeat(${range}, 1fr)`, gap: Number(range) > 14 ? 1 : 5 } : undefined}>
                  <div aria-hidden="true" className="bps-goal" style={{ bottom: scale }} />
                  {(ritmo ? series : WEEK_KCAL).map((k, i) => (
                    <div key={i} className={`bps-bar${!k ? ' is-empty' : i === (ritmo ? series.length - 1 : 3) ? ' is-current' : ''}`} style={{ height: k ? Math.round((k / GOAL.kcal) * scale) : 4 }} />
                  ))}
                </div>
                {ritmo ? <div className="bps-block-h bps-k"><span>Hace {range} días</span><span>Ayer</span></div> :
                  <div aria-hidden="true" className="bps-axis">{WEEKDAYS.map((l) => <span key={l}>{l}</span>)}</div>}
              </div>
              <div className="bps-card bps-block" style={{ marginBottom: 0 }}>
                {showWeight && <><div className="bps-block-h"><b>Tendencia de peso</b><span className="bps-k">{trendLabel}</span></div>
                <svg role="img" aria-label={`Tendencia de peso web: ${trendLabel}`} viewBox="0 0 310 70" className="bps-trend" style={{ height: 112 }}>
                  <path d={WEIGHT.path} />
                  <circle cx={306} cy={54} r={5} />
                </svg></>}
                {ritmo && <b>Promedios diarios</b>}
                <Macros t={WEEK_MACROS} />
              </div>
            </section>
          </>
        )}

        {section === 'settings' && (
          <>
            <header className="bf-web-head">
              <div>
                <p className="bps-date">Preferencias sincronizadas con móvil</p>
                <h3>Configuración</h3>
              </div>
            </header>
            <div className="bf-settings-list">
              <section className="bps-card" style={{ padding: 20 }}>
                <b style={{ display: 'block', marginBottom: 10 }}>Metas diarias</b>
                <div className="bf-setting-row"><span>Calorías objetivo</span><strong>{fmt(GOAL.kcal)} kcal</strong></div>
                <div className="bf-setting-row"><span>Proteína</span><strong style={{ color: 'var(--x-protein)' }}>{GOAL.p} g</strong></div>
                <div className="bf-setting-row"><span>Carbohidratos</span><strong style={{ color: 'var(--x-carbs)' }}>{GOAL.c} g</strong></div>
                <div className="bf-setting-row"><span>Grasa</span><strong style={{ color: 'var(--x-fat)' }}>{GOAL.f} g</strong></div>
              </section>
              <section className="bps-card" style={{ padding: 20 }}>
                <b style={{ display: 'block', marginBottom: 10 }}>Apariencia y seguimiento</b>
                <div className="bf-setting-row">
                  <span>Tema oscuro</span>
                  <Switch.Root className="qv2-switch-root" checked={dark} onCheckedChange={onToggleDark} aria-label="Tema oscuro en configuración">
                    <Switch.Thumb className="qv2-switch-thumb" />
                  </Switch.Root>
                </div>
                <div className="bf-setting-row">
                  <span>Seguimiento de peso</span>
                  <Switch.Root className="qv2-switch-root" checked={weightEnabled} onCheckedChange={setWeightEnabled} aria-label="Seguimiento de peso">
                    <Switch.Thumb className="qv2-switch-thumb" />
                  </Switch.Root>
                </div>
                <div className="bf-setting-row">
                  <span>Sesión</span>
                  {ritmo ? <button className="bps-pill" onClick={() => setSignedIn(false)}>Cerrar sesión</button> : <span className="bps-k">OIDC activo</span>}
                </div>
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Root consolidated mockup                                                   */
/* -------------------------------------------------------------------------- */

export function BalanceDaily() {
  const [dark, setDark] = useState(false);
  return (
    <div className="bps bf-root" data-ritmo data-daily="">
      <div className="bps-toolbar">
        <div className="bps-toolbar-title">
          <strong>Balance · Evolución móvil</strong>
          <span>Datos de ejemplo · Android Daily</span>
        </div>
        <label className="qv2-switch">
          <Switch.Root className="qv2-switch-root" checked={dark} onCheckedChange={setDark}>
            <Switch.Thumb className="qv2-switch-thumb" />
          </Switch.Root>
          Tema oscuro
        </label>
      </div>
      <div className="bpx bps-band bf-stage" data-style="balance" data-theme={dark ? 'dark' : 'light'} data-actions="neutral">
        <MobilePrototype daily ritmo dark={dark} onToggleDark={setDark} />
      </div>
    </div>
  );
}

export function BalanceRitmo() {
  return <BalanceFinal ritmo />;
}

export function BalanceFinal({ ritmo = false }: { ritmo?: boolean } = {}) {
  const [view, setView] = useState<ViewFilter>('both');
  const [dark, setDark] = useState(false);

  return (
    <div className="bps bf-root" data-ritmo={ritmo || undefined}>
      <div className="bps-toolbar">
        <div className="bps-toolbar-title">
          <strong>Balance · {ritmo ? 'Ritmo' : 'Versión final'} (Móvil + Web)</strong>
          <span>{ritmo ? 'Diario, mediciones, alimentos y cuenta en móvil y escritorio.' : 'Estética del prototipo (Figtree, fondo liso, tarjetas sin borde) · Navbar E · Botón + v2 en modo Anillos · Web alineada con deltas de peso.'}</span>
        </div>
        <div className="bf-toolbar-controls">
          <Seg label="Vista" value={view} onChange={setView} items={[['both', 'Móvil + Web'], ['mobile', 'Solo Móvil'], ['web', 'Solo Web']]} />
          <label className="qv2-switch">
            <Switch.Root className="qv2-switch-root" checked={dark} onCheckedChange={setDark}>
              <Switch.Thumb className="qv2-switch-thumb" />
            </Switch.Root>
            Tema oscuro
          </label>
        </div>
      </div>

      <div className="bpx bps-band bf-stage" data-style="proto" data-theme={dark ? 'dark' : 'light'} data-actions="neutral">
        {(view === 'both' || view === 'mobile') && (
          <section className="bf-section" aria-label="Balance Móvil">
            <div className="bf-section-head">
              <h2>Balance Móvil</h2>
              <p>{ritmo ? "Explora las pantallas y sus estados con datos de ejemplo." : "Navbar E flotante · Botón + v2 (Anillos + etiqueta de fecha en lectura central) · Diario, Resumen y Agregar"}</p>
            </div>
            <MobilePrototype ritmo={ritmo} dark={dark} onToggleDark={setDark} />
          </section>
        )}

        {(view === 'both' || view === 'web') && (
          <section className="bf-section" aria-label="Balance Web">
            <div className="bf-section-head">
              <h2>Balance Web</h2>
              <p>{ritmo ? "Diario, biblioteca, resumen y configuración" : "Paridad móvil (BAL-111/114) con los mismos tokens del prototipo + veredicto y deltas 3d/7d/30d de UDS-033"}</p>
            </div>
            <WebPrototype ritmo={ritmo} dark={dark} onToggleDark={setDark} />
          </section>
        )}
      </div>
    </div>
  );
}

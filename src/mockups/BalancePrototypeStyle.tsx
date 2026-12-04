import { useRef, useState } from 'react';
import type { RefObject } from 'react';
import { Tabs } from '@base-ui/react/tabs';
import { F, GOAL, LOGS, RECENT, TODAY, WEEKDAYS, WEEKDAY_NAMES, WEEK_AVG, WEEK_KCAL, WEEK_MACROS, WEIGHT, fmt, pct, totals } from './balance-plus/data';
import type { Food } from './balance-plus/data';
import { PlusButton, PlusNavBar } from './balance-plus/navbar';
import type { NavTab } from './balance-plus/navbar';
import { fmtTime } from './balance-plus/gesture';
import type { PlusAction } from './balance-plus/gesture';
import { RadialLayer } from './balance-plus/RadialLayer';
import { usePlusGesture } from './balance-plus/usePlusGesture';
import './balance-plus/theme.css';
import './BalancePrototypeStyle.css';

/*
 * UDS-036 · Pantallas de Balance con la estética del prototipo del botón + (docs/balance-quick-add-radial/DESIGN.md).
 * Cada franja es un .bpx con data-style="proto": todo color sale de --x-* (tokens de DESIGN.md) y de los
 * macros UDS-018 que theme.css ya define por tema. El riel de los medidores usa --x-line.
 */

type Screen = 'diary' | 'summary' | 'add';
type Bar = 'D' | 'E';
type Actions = 'neutral' | 'own';
type Theme = 'light' | 'dark';

const Icon = ({ d, size = 20, width = 2 }: { d: string; size?: number; width?: number }) => (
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
};

const MACROS = [
  { key: 'p', name: 'Proteína', target: GOAL.p, color: 'var(--x-protein)' },
  { key: 'c', name: 'Carbohidratos', target: GOAL.c, color: 'var(--x-carbs)' },
  { key: 'f', name: 'Grasa', target: GOAL.f, color: 'var(--x-fat)' },
] as const;

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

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

function DiaryScreen({ day, setDay }: { day: number; setDay: (d: number) => void }) {
  const meals = LOGS[day] ?? [];
  const t = totals(meals);
  const weekday = WEEKDAY_NAMES[day - 9];
  const left = GOAL.kcal - t.kcal;
  return (
    <div className="bps-screen">
      <header className="bps-top">
        <div>
          <p className="bps-date">{cap(weekday)}, {day} de noviembre</p>
          <h2 className="bps-h1">{day === TODAY ? 'Hoy' : day === TODAY - 1 ? 'Ayer' : cap(weekday)}</h2>
        </div>
        <button type="button" className="bps-round" aria-label="Elegir fecha"><Icon d={I.calendar} /></button>
      </header>
      <nav aria-label="Semana" className="bps-week">
        {WEEKDAYS.map((letter, i) => {
          const n = 9 + i;
          return (
            <button key={n} type="button" className={`bps-day${LOGS[n] ? ' is-logged' : ''}${n > TODAY ? ' is-future' : ''}`} aria-pressed={n === day} aria-label={`${WEEKDAY_NAMES[i]} ${n} de noviembre`} onClick={() => setDay(n)}>
              <span className="bps-day-l">{letter}</span>
              <span className="bps-day-n">{n}</span>
              <span aria-hidden="true" className="bps-dot" />
            </button>
          );
        })}
      </nav>
      <section aria-label="Resumen del día" className="bps-card bps-today">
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
      <h3 className="bps-h3">Comidas</h3>
      {meals.length === 0 ? (
        <p className="bps-empty">{day > TODAY ? 'Este día todavía no llega.' : 'Sin registros este día. Usa el + para empezar.'}</p>
      ) : (
        meals.map((m) => (
          <section key={m.hour} aria-label={`Comidas de las ${m.hour}`} className="bps-group">
            <div className="bps-group-h"><b>{m.hour}</b><span>{fmt(totals([m]).kcal)} kcal</span></div>
            <ul className="bps-log">
              {m.foods.map((f) => (
                <li key={f.name}>
                  <span className="bps-li-main"><b>{f.name}</b><span>{f.portion}</span></span>
                  <span className="bps-li-v">{f.kcal}</span>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

function Seg<T extends string>({ label, value, onChange, items, className }: { label: string; value: T; onChange: (v: T) => void; items: [T, string][]; className?: string }) {
  return (
    <Tabs.Root value={value} onValueChange={(v) => onChange(v as T)}>
      <Tabs.List className={`bps-seg ${className ?? ''}`} aria-label={label}>
        {items.map(([v, l]) => <Tabs.Tab key={v} value={v}>{l}</Tabs.Tab>)}
      </Tabs.List>
    </Tabs.Root>
  );
}

function SummaryScreen() {
  const [range, setRange] = useState('7');
  const scale = 120 - 28;
  return (
    <div className="bps-screen">
      <header className="bps-top">
        <div>
          <p className="bps-date">Últimos 7 días</p>
          <h2 className="bps-h1">Resumen</h2>
        </div>
        <Seg label="Periodo" value={range} onChange={setRange} items={[['7', '7 d'], ['30', '30 d'], ['90', '90 d']]} />
      </header>
      <section className="bps-stats">
        <div className="bps-card bps-stat"><span className="bps-k">Promedio</span><span className="bps-mid">{fmt(WEEK_AVG)} <small>kcal</small></span></div>
        <div className="bps-card bps-stat"><span className="bps-k">Peso</span><span className="bps-mid">{WEIGHT.now} <small>kg</small></span></div>
      </section>
      <section className="bps-card bps-block">
        <div className="bps-block-h"><b>Calorías</b><span className="bps-k">meta {fmt(GOAL.kcal)}</span></div>
        <div role="img" aria-label="Calorías por día frente a la meta" className="bps-chart">
          <div aria-hidden="true" className="bps-goal" style={{ bottom: scale }} />
          {WEEK_KCAL.map((k, i) => (
            <div key={i} className={`bps-bar${!k ? ' is-empty' : i === 3 ? ' is-current' : ''}`} style={{ height: k ? Math.round((k / GOAL.kcal) * scale) : 4 }} />
          ))}
        </div>
        <div aria-hidden="true" className="bps-axis">{WEEKDAYS.map((l) => <span key={l}>{l}</span>)}</div>
      </section>
      <section className="bps-card bps-block">
        <div className="bps-block-h"><b>Peso</b><span className="bps-k">{WEIGHT.delta}</span></div>
        <svg role="img" aria-label={`Tendencia de peso: ${WEIGHT.delta}`} viewBox="0 0 310 70" className="bps-trend">
          <path d={WEIGHT.path} />
          <circle cx={306} cy={54} r={5} />
        </svg>
      </section>
      <section className="bps-card bps-block">
        <div className="bps-block-h"><b>Macros promedio</b></div>
        <Macros t={WEEK_MACROS} />
      </section>
    </div>
  );
}

const SOURCES: Record<string, Food[]> = {
  recent: RECENT,
  frequent: [F.avena, F.platano, F.pollo, F.porotos, F.cazuela],
  mine: [F.yogur, F.marraqueta],
};

function AddScreen({ onBack }: { onBack: () => void }) {
  const [source, setSource] = useState('recent');
  const [picked, setPicked] = useState<Set<string>>(() => new Set(['Pollo con arroz', 'Ensalada chilena']));
  const all = Object.values(F);
  const toggle = (name: string) => setPicked((cur) => {
    const next = new Set(cur);
    if (next.has(name)) next.delete(name); else next.add(name);
    return next;
  });
  const kcal = all.filter((f) => picked.has(f.name)).reduce((s, f) => s + f.kcal, 0);
  return (
    <>
      <div className="bps-screen">
        <header className="bps-top">
          <button type="button" className="bps-round" aria-label="Volver al diario" onClick={onBack}><Icon d={I.back} width={2.2} /></button>
          <button type="button" className="bps-pill" aria-label="Cambiar hora, ahora 13:00"><Icon d={I.clock} size={16} width={2.2} />Hoy · 13:00</button>
        </header>
        <h2 className="bps-h1" style={{ marginBottom: 16 }}>Agregar</h2>
        <label className="bps-field">
          <Icon d={I.search} size={18} width={2.2} />
          <input type="search" aria-label="Buscar alimento" placeholder="Buscar alimento" />
        </label>
        <Seg label="Origen" value={source} onChange={setSource} className="is-chips" items={[['recent', 'Recientes'], ['frequent', 'Frecuentes'], ['mine', 'Mis alimentos']]} />
        <ul className="bps-log bps-pick">
          {SOURCES[source].map((f) => {
            const on = picked.has(f.name);
            return (
              <li key={f.name}>
                <span className="bps-li-main"><b>{f.name}</b><span>{f.portion} · {f.kcal} kcal</span></span>
                <button type="button" className={`bps-round is-sm${on ? ' is-on' : ''}`} aria-pressed={on} aria-label={`${on ? 'Quitar' : 'Agregar'} ${f.name}`} onClick={() => toggle(f.name)}>
                  <Icon d={on ? I.check : I.plus} size={17} width={2.6} />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <footer className="bps-foot">
        <div aria-live="polite">
          <b>{picked.size} {picked.size === 1 ? 'alimento' : 'alimentos'}</b>
          <span className="bps-k">{fmt(kcal)} kcal a las 13:00</span>
        </div>
        <button type="button" className="bps-primary" disabled={picked.size === 0} onClick={onBack}>Guardar</button>
        <span aria-hidden="true" className="bpx-home" />
      </footer>
    </>
  );
}

const ACTION_TOAST: Record<PlusAction, string> = { now: 'Comida ahora', weight: 'Registrar peso', time: 'Comida a otra hora' };

function Chrome({ bar, screen, setScreen, phoneRef }: { bar: Bar; screen: Screen; setScreen: (s: Screen) => void; phoneRef: RefObject<HTMLDivElement | null> }) {
  const fabRef = useRef<HTMLButtonElement>(null);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = (msg: string) => {
    setToast(msg);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 1800);
  };
  const act = (id: PlusAction) => {
    if (id === 'now') setScreen('add');
    else show(`${ACTION_TOAST[id]} · se abre su hoja`);
  };
  const g = usePlusGesture({
    containerRef: phoneRef, fabRef, nowMin: () => 13 * 60,
    onTap: () => g.openMenu(), onAction: act, onDialRelease: (min) => show(`Comida a las ${fmtTime(min)}`),
  });
  const current: NavTab = screen === 'summary' ? 'summary' : 'diary';
  return (
    <>
      <PlusNavBar current={current} labels shape="float" onTab={(t) => { if (t === 'diary' || t === 'summary') setScreen(t); }} />
      <RadialLayer mode={g.mode} hot={g.hot} dial={g.dial} center={g.center} onDismiss={g.close} onPick={(id) => { g.close(); act(id); }} />
      <PlusButton
        buttonRef={fabRef} visual={g.visual} pressed={g.pressed} aria-label="Agregar registro" aria-expanded={g.mode === 'menu'}
        className={bar === 'D' ? 'is-docked' : 'is-float'} {...g.handlers}
      />
      <div role="status" className={`bps-toast${toast ? ' is-shown' : ''}`}>{toast}</div>
    </>
  );
}

function Phone({ start, bar, label }: { start: Screen; bar: Bar; label: string }) {
  const phoneRef = useRef<HTMLDivElement>(null);
  const [screen, setScreen] = useState<Screen>(start);
  const [day, setDay] = useState(TODAY);
  return (
    <div className="bps-board">
      <div className="bps-board-label">{label}</div>
      <div ref={phoneRef} className="bps-phone" data-bar={bar}>
        <div className="bps-scroll">
          {screen === 'diary' && <DiaryScreen day={day} setDay={setDay} />}
          {screen === 'summary' && <SummaryScreen />}
          {screen === 'add' && <AddScreen onBack={() => setScreen('diary')} />}
        </div>
        {screen !== 'add' && <Chrome bar={bar} screen={screen} setScreen={setScreen} phoneRef={phoneRef} />}
      </div>
    </div>
  );
}

function Band({ theme, bar, actions }: { theme: Theme; bar: Bar; actions: Actions }) {
  return (
    <section className="bpx bps-band" data-style="proto" data-theme={theme} data-actions={actions} aria-label={theme === 'light' ? 'Tema claro' : 'Tema oscuro'}>
      <h2 className="bps-band-h">{theme === 'light' ? 'Claro' : 'Oscuro'}</h2>
      <div className="bps-row">
        <Phone start="diary" bar={bar} label="Diario" />
        <Phone start="summary" bar={bar} label="Resumen" />
        <Phone start="add" bar={bar} label="Agregar" />
      </div>
    </section>
  );
}

export function BalancePrototypeStyle() {
  const [bar, setBar] = useState<Bar>('E');
  const [actions, setActions] = useState<Actions>('neutral');
  return (
    <div className="bps">
      <div className="bps-toolbar">
        <div className="bps-toolbar-title">
          <strong>Balance · estética del prototipo</strong>
          <span>Diario, Resumen y Agregar con los tokens de DESIGN.md (Figtree, fondo liso, + de color opuesto). Claro y oscuro a la vez.</span>
        </div>
        <Seg label="Barra" value={bar} onChange={setBar} items={[['E', 'E · + flotante'], ['D', 'D · + integrado']]} />
        <Seg label="Colores de acción" value={actions} onChange={setActions} items={[['neutral', 'Neutros'], ['own', 'Propios']]} />
      </div>
      <Band theme="light" bar={bar} actions={actions} />
      <Band theme="dark" bar={bar} actions={actions} />
    </div>
  );
}

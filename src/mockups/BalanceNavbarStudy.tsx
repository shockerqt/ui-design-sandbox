import { useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { Switch } from '@base-ui/react/switch';
import { Tabs } from '@base-ui/react/tabs';
import { GOAL, LOGS, RECENT, TODAY, WEEKDAYS, WEEKDAY_NAMES, WEEK_AVG, WEEK_KCAL, WEEK_MACROS, WEIGHT, fmt, pct, totals } from './balance-plus/data';
import type { Meal } from './balance-plus/data';
import { PlusButton, PlusNavBar } from './balance-plus/navbar';
import type { NavTab } from './balance-plus/navbar';
import type { PlusAction } from './balance-plus/gesture';
import { RadialLayer } from './balance-plus/RadialLayer';
import { usePlusGesture } from './balance-plus/usePlusGesture';
import './BalanceCleanRedesign.css';
import './balance-plus/theme.css';
import './BalanceNavbarStudy.css';

/*
 * UDS-034 · Estudio de navbar. Tres teléfonos con el mismo contenido Balance (UDS-018, clases bcr-*):
 * A = .bcr-tabbar vigente, B = navbar exacta del prototipo, C = forma del prototipo con tokens de Balance.
 * UDS-036: D = barra de A con el gesto del prototipo, E = + flotante corregido (sobresale 12 px, etiquetas, recorte).
 */

type Screen = 'diary' | 'summary' | 'add';
type Variant = 'A' | 'B' | 'C' | 'D' | 'E';
type PlusVariant = Exclude<Variant, 'A'>;
type Palette = 'default' | 'own' | 'macros' | 'neutral';

const VARIANTS: { id: Variant; title: string; note: string }[] = [
  { id: 'A', title: 'A · Actual', note: 'Barra .bcr-tabbar de UDS-018, con etiquetas y + integrado.' },
  { id: 'B', title: 'B · Prototipo', note: 'Navbar exacta del prototipo: Figtree, + negro de 64 px que sobresale.' },
  { id: 'C', title: 'C · Adaptada', note: 'Forma y medidas del prototipo con tokens --b-* de Balance.' },
  { id: 'D', title: 'D · Híbrida', note: 'Barra de A, con etiquetas y + integrado, más el menú y gesto del prototipo.' },
  { id: 'E', title: 'E · Flotante corregida', note: '+ circular que sobresale 12 px, etiquetas, recorte de la línea y pestaña activa.' },
];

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
  diary: 'M6 4h12a1 1 0 0 1 1 1v15l-3-2-2 2-2-2-2 2-2-2-3 2V5a1 1 0 0 1 1-1zM9 9h6M9 13h6',
  trend: 'M4 18l5-6 4 3 7-9',
  bars: 'M6 20V11M12 20V5M18 20v-6',
  user: 'M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 20c1.5-4 4.5-6 8-6s6.5 2 8 6',
  search: 'M11 4.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM16 16l4 4',
};

const MACROS = [
  { key: 'p', name: 'Proteína', target: GOAL.p, color: 'var(--b-protein)' },
  { key: 'c', name: 'Carbohidratos', target: GOAL.c, color: 'var(--b-carbs)' },
  { key: 'f', name: 'Grasa', target: GOAL.f, color: 'var(--b-fat)' },
] as const;

/* Variante A: copia mínima de TabBar de BalanceCleanRedesign.tsx (no exportado). */
function CurrentTabBar({ current, onNavigate }: { current: Screen; onNavigate: (s: Screen) => void }) {
  const tab = (id: Screen | null, label: string, icon: string) => (
    <button type="button" className="bcr-tab" aria-current={id && current === id ? 'page' : undefined} onClick={() => id && onNavigate(id)}>
      <Icon d={icon} size={22} />
      {label}
    </button>
  );
  return (
    <nav aria-label="Secciones" className="bcr-tabbar">
      {tab('diary', 'Diario', I.diary)}
      {tab(null, 'Mediciones', I.trend)}
      <button type="button" className="bcr-tab-add" aria-label="Agregar alimento" onClick={() => onNavigate('add')}>
        <Icon d={I.plus} size={24} width={2.4} />
      </button>
      {tab('summary', 'Resumen', I.bars)}
      {tab(null, 'Perfil', I.user)}
    </nav>
  );
}

/* Variante D: la misma .bcr-tabbar de A; el + es el PlusButton del gesto, en la fila (clase is-inline). */
function HybridTabBar({ current, onTab, plus }: { current: NavTab; onTab: (t: NavTab) => void; plus: ReactNode }) {
  const tab = (id: NavTab, label: string, icon: string) => (
    <button type="button" className="bcr-tab" aria-current={current === id ? 'page' : undefined} onClick={() => onTab(id)}>
      <Icon d={icon} size={22} />
      {label}
    </button>
  );
  return (
    <nav aria-label="Secciones" className="bcr-tabbar">
      {tab('diary', 'Diario', I.diary)}
      {tab('measures', 'Mediciones', I.trend)}
      {plus}
      {tab('summary', 'Resumen', I.bars)}
      {tab('profile', 'Perfil', I.user)}
    </nav>
  );
}

function MacroBars({ t }: { t: { p: number; c: number; f: number } }) {
  return (
    <div className="bcr-macros">
      {MACROS.map((m) => (
        <div key={m.key} className="bcr-macro">
          <div className="quiet" style={{ fontSize: 12 }}>{m.name}</div>
          <div style={{ fontWeight: 600 }}>{t[m.key]} <span className="quiet" style={{ fontWeight: 400, fontSize: 13 }}>/ {m.target} g</span></div>
          <div aria-hidden="true" className="bcr-meter is-thin"><span style={{ width: pct(t[m.key], m.target), background: m.color }} /></div>
        </div>
      ))}
    </div>
  );
}

function DiaryScreen({ day, setDay }: { day: number; setDay: (d: number) => void }) {
  const meals: Meal[] = LOGS[day] ?? [];
  const t = totals(meals);
  const weekday = WEEKDAY_NAMES[day - 9];
  const left = GOAL.kcal - t.kcal;
  return (
    <>
      <header className="bcr-header">
        <div className="bcr-header-title">
          <h2 className="bcr-h1">{day === TODAY ? 'Hoy' : day === TODAY - 1 ? 'Ayer' : `${weekday[0].toUpperCase()}${weekday.slice(1)}`}</h2>
          <div className="bcr-sub">{weekday} {day} de noviembre</div>
        </div>
        <button type="button" className="bcr-icon-btn" aria-label="Elegir fecha"><Icon d={I.calendar} /></button>
      </header>
      <nav aria-label="Semana" className="bcr-week">
        {WEEKDAYS.map((letter, i) => {
          const n = 9 + i;
          const cls = ['bcr-day', LOGS[n] ? 'is-logged' : '', n > TODAY ? 'is-future' : ''].join(' ');
          return (
            <button key={n} type="button" className={cls} aria-pressed={n === day} aria-label={`${WEEKDAY_NAMES[i]} ${n} de noviembre`} onClick={() => setDay(n)}>
              <span className="bcr-day-letter">{letter}</span>
              <span className="bcr-day-num">{n}</span>
              <span aria-hidden="true" className="bcr-day-mark" />
            </button>
          );
        })}
      </nav>
      <section aria-label="Resumen del día" className="bcr-card bcr-summary">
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
        <MacroBars t={t} />
      </section>
      <div className="bcr-scroll bns-scroll">
        {meals.length === 0 ? (
          <div className="bcr-card bcr-empty">
            <div style={{ fontWeight: 600 }}>{day > TODAY ? 'Este día todavía no llega' : 'Sin registros este día'}</div>
            <div className="quiet" style={{ fontSize: 14 }}>Agrega lo que comiste con el botón +.</div>
          </div>
        ) : (
          meals.map((m) => (
            <section key={m.hour} aria-label={`Comidas de las ${m.hour}`}>
              <div className="bcr-group-head">
                <span className="bcr-group-hour">{m.hour}</span>
                <span className="quiet" style={{ fontSize: 13, marginRight: 'auto' }}>{fmt(totals([m]).kcal)} kcal</span>
              </div>
              <div className="bcr-list">
                {m.foods.map((f) => (
                  <div key={f.name} className="bcr-row">
                    <div className="bcr-row-main">
                      <div className="bcr-row-name">{f.name}</div>
                      <div className="bcr-row-meta">{f.portion}</div>
                    </div>
                    <div style={{ fontWeight: 600 }}>{f.kcal}</div>
                  </div>
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </>
  );
}

function SummaryScreen() {
  const cols = { gridTemplateColumns: `repeat(${WEEK_KCAL.length}, minmax(0, 1fr))` };
  const scale = 120 - 32;
  return (
    <>
      <header style={{ padding: '16px 20px 12px' }}>
        <h2 className="bcr-h1">Resumen</h2>
        <div className="bcr-sub">Últimos 7 días</div>
      </header>
      <div className="bcr-scroll bns-scroll" style={{ paddingTop: 0 }}>
        <section className="bcr-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <div style={{ fontWeight: 600 }}>Calorías</div>
            <div className="quiet" style={{ fontSize: 13 }}>meta {fmt(GOAL.kcal)}</div>
          </div>
          <div><span className="bcr-display" style={{ fontWeight: 700, fontSize: 32 }}>{fmt(WEEK_AVG)}</span> <span className="quiet" style={{ fontSize: 13 }}>kcal por día registrado</span></div>
          <div role="img" aria-label="Calorías por día frente a la meta" className="bcr-chart" style={{ ...cols, height: 120 }}>
            <div aria-hidden="true" className="bcr-chart-goal" style={{ bottom: scale }} />
            {WEEK_KCAL.map((k, i) => (
              <div key={i} className={`bcr-bar ${!k ? 'is-empty' : i === 3 ? 'is-current' : ''}`} style={{ height: k ? Math.round((k / GOAL.kcal) * scale) : 4 }} />
            ))}
          </div>
          <div aria-hidden="true" className="bcr-axis" style={cols}>{WEEKDAYS.map((l) => <span key={l}>{l}</span>)}</div>
        </section>
        <section className="bcr-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <div style={{ fontWeight: 600 }}>Peso</div>
            <div className="quiet" style={{ fontSize: 13 }}>{WEIGHT.delta}</div>
          </div>
          <div><span className="bcr-display" style={{ fontWeight: 700, fontSize: 32 }}>{WEIGHT.now}</span> <span className="quiet" style={{ fontSize: 13 }}>kg hoy</span></div>
          <svg role="img" aria-label={`Tendencia de peso: ${WEIGHT.delta}`} viewBox="0 0 310 70" style={{ width: '100%', height: 70, display: 'block' }}>
            <path d={WEIGHT.path} fill="none" stroke="var(--b-protein)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={306} cy={54} r={5} fill="var(--b-protein)" />
          </svg>
        </section>
        <section className="bcr-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontWeight: 600 }}>Macros promedio</div>
          <MacroBars t={WEEK_MACROS} />
        </section>
      </div>
    </>
  );
}

function AddScreen({ onBack }: { onBack: () => void }) {
  const [picked, setPicked] = useState<Set<string>>(() => new Set(['Pollo con arroz']));
  const toggle = (name: string) => setPicked((cur) => {
    const next = new Set(cur);
    if (next.has(name)) next.delete(name); else next.add(name);
    return next;
  });
  const kcal = RECENT.filter((f) => picked.has(f.name)).reduce((s, f) => s + f.kcal, 0);
  return (
    <>
      <header className="bcr-header" style={{ paddingBottom: 12 }}>
        <button type="button" className="bcr-icon-btn" aria-label="Volver al diario" onClick={onBack}><Icon d={I.back} width={2.2} /></button>
        <div className="bcr-header-title">
          <div className="bcr-display" style={{ fontWeight: 700, fontSize: 22, lineHeight: 1.1 }}>Agregar</div>
          <div className="quiet" style={{ fontSize: 13 }}>Hoy · 13:00</div>
        </div>
      </header>
      <div style={{ padding: '0 20px 4px' }}>
        <div className="bcr-search">
          <span className="quiet" style={{ display: 'inline-flex' }}><Icon d={I.search} size={18} width={2.2} /></span>
          <input type="search" aria-label="Buscar alimento" placeholder="Buscar alimento" />
        </div>
      </div>
      <div className="bcr-scroll bns-scroll" style={{ gap: 6 }}>
        <div className="quiet" style={{ fontSize: 13, fontWeight: 500 }}>Recientes</div>
        <div className="bcr-list">
          {RECENT.map((f) => {
            const on = picked.has(f.name);
            return (
              <div key={f.name} className="bcr-row" style={{ minHeight: 60 }}>
                <div className="bcr-row-main">
                  <div className="bcr-row-name" style={{ fontWeight: on ? 600 : 500 }}>{f.name}</div>
                  <div className="bcr-row-meta">{f.portion} · {f.kcal} kcal</div>
                </div>
                <button type="button" className={`bcr-icon-btn ${on ? 'is-solid' : 'is-outline'}`} aria-label={`${on ? 'Quitar' : 'Agregar'} ${f.name}`} onClick={() => toggle(f.name)}>
                  <Icon d={on ? I.check : I.plus} size={18} width={2.6} />
                </button>
              </div>
            );
          })}
        </div>
        <div className="bns-add-total" aria-live="polite">
          <span><b>{picked.size}</b> {picked.size === 1 ? 'alimento' : 'alimentos'} · {fmt(kcal)} kcal</span>
          <button type="button" className="bcr-primary" disabled={picked.size === 0} onClick={onBack}>Guardar</button>
        </div>
      </div>
    </>
  );
}

const ACTION_TOAST: Record<PlusAction, string> = { now: 'Comida ahora', weight: 'Registrar peso', time: 'Comida a otra hora' };

function PlusChrome({ variant, screen, setScreen, dark, labels, palette, phoneRef }: {
  variant: PlusVariant; screen: Screen; setScreen: (s: Screen) => void; dark: boolean; labels: boolean; palette: Palette; phoneRef: RefObject<HTMLDivElement | null>;
}) {
  const fabRef = useRef<HTMLButtonElement>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1700);
  };
  const act = (id: PlusAction) => {
    if (id === 'now') setScreen('add');
    else show(`${ACTION_TOAST[id]} · se abre su hoja`);
  };
  const g = usePlusGesture({ containerRef: phoneRef, fabRef, nowMin: () => 13 * 60, tapOnly: true, onTap: () => g.openMenu(), onAction: act, onDialRelease: () => undefined });
  const actions = palette === 'default' ? (variant === 'B' ? 'own' : 'neutral') : palette;
  const current: NavTab = screen === 'summary' ? 'summary' : 'diary';
  const onTab = (t: NavTab) => { if (t === 'diary' || t === 'summary') setScreen(t); };
  const plus = (
    <PlusButton
      buttonRef={fabRef} visual={g.visual} pressed={g.pressed} aria-label="Agregar registro" aria-expanded={g.mode === 'menu'}
      className={variant === 'D' ? 'is-inline' : variant === 'E' ? 'is-float' : undefined} {...g.handlers}
    />
  );
  return (
    <div className="bpx bpx-layer" data-style={variant === 'B' ? 'proto' : 'balance'} data-theme={dark ? 'dark' : 'light'} data-actions={actions}>
      {variant === 'D'
        ? <HybridTabBar current={current} onTab={onTab} plus={plus} />
        : <PlusNavBar current={current} labels={variant === 'E' || labels} shape={variant === 'E' ? 'float' : 'proto'} onTab={onTab} />}
      <RadialLayer mode={g.mode} hot={g.hot} dial={g.dial} center={g.center} onDismiss={g.close} onPick={(id) => { g.close(); act(id); }} />
      {variant !== 'D' && plus}
      <div role="status" className={`bns-toast${toast ? ' is-shown' : ''}`}>{toast}</div>
    </div>
  );
}

function StudyPhone({ variant, screen, setScreen, day, setDay, dark, labels, palette }: {
  variant: Variant; screen: Screen; setScreen: (s: Screen) => void; day: number; setDay: (d: number) => void; dark: boolean; labels: boolean; palette: Palette;
}) {
  const phoneRef = useRef<HTMLDivElement>(null);
  const info = VARIANTS.find((v) => v.id === variant)!;
  return (
    <div className="bcr-board bns-board" data-variant={variant}>
      <div className="bns-board-head">
        <strong>{info.title}</strong>
        <span className="bcr-board-label">{info.note}</span>
      </div>
      <div ref={phoneRef} className="bcr-phone bns-phone">
        {screen === 'diary' && <DiaryScreen day={day} setDay={setDay} />}
        {screen === 'summary' && <SummaryScreen />}
        {screen === 'add' && <AddScreen onBack={() => setScreen('diary')} />}
        {variant === 'A'
          ? <CurrentTabBar current={screen} onNavigate={setScreen} />
          : <PlusChrome variant={variant} screen={screen} setScreen={setScreen} dark={dark} labels={labels} palette={palette} phoneRef={phoneRef} />}
      </div>
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="bcr-switch">
      <Switch.Root className="bcr-switch-root" checked={checked} onCheckedChange={(v) => onChange(v)}>
        <Switch.Thumb className="bcr-switch-thumb" />
      </Switch.Root>
      {label}
    </label>
  );
}

function Seg<T extends string>({ label, value, onChange, items }: { label: string; value: T; onChange: (v: T) => void; items: [T, string][] }) {
  return (
    <Tabs.Root value={value} onValueChange={(v) => onChange(v as T)}>
      <Tabs.List className="bcr-seg" aria-label={label}>
        {items.map(([v, l]) => <Tabs.Tab key={v} value={v}>{l}</Tabs.Tab>)}
      </Tabs.List>
    </Tabs.Root>
  );
}

const CLASHES: [string, string, string][] = [
  ['Navbar', '84 px, solo íconos de 24 px, + de 64 px que sobresale', '.bcr-tabbar con etiquetas y + integrado (60 × 52, radio 18)'],
  ['Fondo de pantalla', '#FFFFFF / #15171B', '--b-ground #F7F7F5 / #101113'],
  ['Tipografía', 'Solo Figtree', 'Bricolage Grotesque (títulos, números) + Inter'],
  ['Colores de acción', 'peso #5B6CFF · comida #E8971A · otra hora #17A673', 'proteína #2F5BEA · carbohidratos #B97A00 · grasa #C2336B'],
];

export function BalanceNavbarStudy() {
  const [dark, setDark] = useState(false);
  const [labels, setLabels] = useState(false);
  const [palette, setPalette] = useState<Palette>('default');
  const [screen, setScreen] = useState<Screen>('diary');
  const [day, setDay] = useState(TODAY);
  const phone = (variant: Variant): ReactNode => (
    <StudyPhone key={variant} variant={variant} screen={screen} setScreen={setScreen} day={day} setDay={setDay} dark={dark} labels={labels} palette={palette} />
  );
  return (
    <div className="bcr bns" data-theme={dark ? 'dark' : 'light'}>
      <div className="bcr-toolbar">
        <div className="bcr-toolbar-title">
          <strong>Balance · estudio de navbar</strong>
          <span>¿La navbar del prototipo encaja con el resto de Balance? Mismo contenido UDS-018, cinco barras.</span>
        </div>
        <Seg label="Pantalla" value={screen} onChange={setScreen} items={[['diary', 'Diario'], ['summary', 'Resumen'], ['add', 'Agregar']]} />
        <Seg label="Colores de acción" value={palette} onChange={setPalette} items={[['default', 'Por variante'], ['own', 'Propios'], ['macros', 'Macros'], ['neutral', 'Neutros']]} />
        <Toggle label="Etiquetas en B y C (D y E siempre)" checked={labels} onChange={setLabels} />
        <Toggle label="Tema oscuro" checked={dark} onChange={setDark} />
      </div>
      <div className="bcr-canvas">{(['A', 'B', 'C', 'D', 'E'] as Variant[]).map(phone)}</div>
      <section className="bns-notes" aria-label="Choques y decisión">
        <h2 className="bcr-h1" style={{ fontSize: 24 }}>Choques con Balance</h2>
        <table className="bns-table">
          <thead><tr><th scope="col">Aspecto</th><th scope="col">Prototipo (B)</th><th scope="col">Balance UDS-018 (A)</th></tr></thead>
          <tbody>{CLASHES.map(([k, b, a]) => <tr key={k}><th scope="row">{k}</th><td>{b}</td><td>{a}</td></tr>)}</tbody>
        </table>
        <p className="quiet">
          El riesgo principal es el color: el azul de peso y el ámbar de comida se confunden con proteína y carbohidratos, que en Balance
          siempre significan macros. Por eso C usa por defecto acciones neutras, distinguidas por ícono y etiqueta. En el menú del +
          de B y C, «Comida ahora» abre Agregar; peso y otra hora solo avisan (el gesto completo está en /m/balance-quick-add-radial).
        </p>
        <h2 className="bcr-h1" style={{ fontSize: 24, marginTop: 12 }}>Por qué B y C no convencieron (UDS-036)</h2>
        <ul className="quiet" style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6, maxWidth: '80ch' }}>
          <li>La estética del prototipo está en toda la pantalla (Figtree, fondo liso, título grande, aire), no en la barra. Ver /m/balance-prototype-style.</li>
          <li>Barra de 84 px con íconos arriba: unos 44 px vacíos debajo, se ve pesada.</li>
          <li>El + queda 20 px sobre la fila de íconos y la línea superior lo cruza por detrás.</li>
          <li>El círculo que sobresale no comparte el lenguaje de rectángulos redondeados de Balance.</li>
          <li>La pestaña activa solo se distingue por el color.</li>
        </ul>
        <p className="quiet" style={{ maxWidth: '80ch' }}>
          D conserva la barra de A y le suma el menú y el gesto: el gesto no necesita que el + sobresalga. E mantiene el + circular,
          pero lo baja a 12 px, centra la fila con etiquetas, recorta la línea con un halo del color de la barra y marca la pestaña activa con una píldora.
        </p>
        <p><strong>Decisión pendiente (Fabián):</strong> entre D y E (B y C quedan como referencia). Recomendación del agente en docs/balance-navbar-study.md.</p>
      </section>
    </div>
  );
}

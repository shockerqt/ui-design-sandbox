import React, { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Popover } from '@base-ui/react/popover';
import { CalendarDays, Maximize2 } from 'lucide-react';
import './BalanceFixedDiary.css';

/**
 * Diario de Balance con cabecera de alto fijo (UDS-042, BAL-123).
 *
 * El calendario tiene alto constante y el resumen es el primer elemento de la
 * lista, asi que nada cambia de tamaño al desplazar ni al cambiar de dia.
 * Se comparan dos densidades: aireada (108 px) y compacta (78 px).
 * Valida diseño e interaccion. No mide el rendimiento de React Native.
 */

type Food = { name: string; portion: string; kcal: number; p: number; c: number; f: number };
type Group = { hour: string; foods: Food[] };
type Day = { index: number; date: number; groups: Group[]; total: Omit<Food, 'name' | 'portion'>; count: number };

const FIRST_DATE = 7; // lunes 7 de diciembre de 2026
const TODAY = 10; // jueves 17
const DAY_COUNT = 21;
const TARGET = { kcal: 2200, p: 150, c: 220, f: 65 };
type Density = 'airy' | 'compact';
/** Alto del resumen menos el de la barra: a esa distancia solo asoma lo que ella tapa. */
const COMPACT_AT: Record<Density, number> = { airy: 208 - 40, compact: 188 - 30 };

const LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const HOURS = ['08:00', '11:00', '13:30', '17:00', '20:30'];
const HOURS_FULL = ['07:00', '08:00', '10:00', '11:00', '13:00', '14:00', '16:00', '18:00', '20:00', '22:00'];
const FOODS: Food[] = [
  { name: 'Yogur natural', portion: '170 g', kcal: 104, p: 9, c: 8, f: 4 },
  { name: 'Avena', portion: '40 g', kcal: 152, p: 5, c: 26, f: 3 },
  { name: 'Plátano', portion: '1 unidad', kcal: 105, p: 1, c: 27, f: 0 },
  { name: 'Pan integral', portion: '2 rebanadas', kcal: 160, p: 7, c: 28, f: 2 },
  { name: 'Palta', portion: '50 g', kcal: 80, p: 1, c: 4, f: 7 },
  { name: 'Pechuga de pollo a la plancha', portion: '150 g', kcal: 248, p: 46, c: 0, f: 5 },
  { name: 'Arroz blanco cocido', portion: '150 g', kcal: 195, p: 4, c: 42, f: 0 },
  { name: 'Ensalada de tomate y cebolla', portion: '120 g', kcal: 36, p: 1, c: 7, f: 0 },
  { name: 'Aceite de oliva', portion: '1 cucharadita', kcal: 40, p: 0, c: 0, f: 5 },
  { name: 'Manzana', portion: '1 unidad', kcal: 95, p: 0, c: 25, f: 0 },
  { name: 'Almendras', portion: '20 g', kcal: 116, p: 4, c: 4, f: 10 },
  { name: 'Lentejas guisadas', portion: '200 g', kcal: 230, p: 16, c: 36, f: 3 },
];

const fmt = (value: number) => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const sum = (foods: Food[]) =>
  foods.reduce((t, x) => ({ kcal: t.kcal + x.kcal, p: t.p + x.p, c: t.c + x.c, f: t.f + x.f }), { kcal: 0, p: 0, c: 0, f: 0 });

function buildDay(index: number): Day {
  const loaded = index === TODAY - 1; // ayer: 100 alimentos en 10 horas
  const empty = index > TODAY || index === TODAY - 4;
  const count = empty ? 0 : loaded ? 100 : index === TODAY ? 13 : 12 + (index % 5);
  const hours = loaded ? HOURS_FULL : HOURS;
  const groups = hours.map((hour, h) => ({
    hour,
    foods: Array.from({ length: count }, (_, i) => i)
      .filter((i) => Math.floor((i * hours.length) / count) === h)
      .map((i) => {
        const food = FOODS[(i * 5 + index) % FOODS.length];
        // El dia cargado usa porciones chicas para que el total sea creible.
        return loaded ? { ...food, portion: 'Porción chica', kcal: Math.round(food.kcal / 6), p: Math.round(food.p / 6), c: Math.round(food.c / 6), f: Math.round(food.f / 6) } : food;
      }),
  }));
  return { index, date: FIRST_DATE + index, groups: groups.filter((g) => g.foods.length), total: sum(groups.flatMap((g) => g.foods)), count };
}
const DAYS = Array.from({ length: DAY_COUNT }, (_, i) => buildDay(i));
const WEEKS = [0, 1, 2].map((w) => DAYS.slice(w * 7, w * 7 + 7));

const dayName = (index: number) =>
  index === TODAY ? 'Hoy' : index === TODAY - 1 ? 'Ayer' : index === TODAY + 1 ? 'Mañana' : WEEKDAYS[index % 7];
const dayLabel = (day: Day) => `${WEEKDAYS[day.index % 7]} ${day.date} de diciembre${day.count ? ', con registros' : ''}`;

const Bar: React.FC<{ value: number; height: number; color?: string }> = ({ value, height, color = 'var(--bfd-ink)' }) => (
  <span className="bfd-bar" style={{ height }}>
    <span style={{ width: `${Math.min(100, value * 100)}%`, background: color }} />
  </span>
);

const Summary: React.FC<{ day: Day }> = ({ day }) => {
  const { total } = day;
  const left = TARGET.kcal - total.kcal;
  const macros = [
    { name: 'Proteína', value: total.p, target: TARGET.p, color: 'var(--bfd-protein)' },
    { name: 'Carbohidratos', value: total.c, target: TARGET.c, color: 'var(--bfd-carbs)' },
    { name: 'Grasa', value: total.f, target: TARGET.f, color: 'var(--bfd-fat)' },
  ];
  return (
    <div className="bfd-summary">
      <div className="bfd-card bfd-summary-card">
        <div className="bfd-kcal">
          <div>
            <strong>{fmt(total.kcal)}</strong>
            <small>de {fmt(TARGET.kcal)} kcal</small>
          </div>
          <div className="bfd-left">
            <b>{fmt(Math.abs(left))}</b>
            <small>{left < 0 ? 'sobre la meta' : 'te quedan'}</small>
          </div>
        </div>
        <Bar value={total.kcal / TARGET.kcal} height={10} />
        <div className="bfd-macros">
          {macros.map((m) => (
            <div key={m.name}>
              <span>{m.name}</span>
              <b>
                {fmt(m.value)} <small>/ {m.target} g</small>
              </b>
              <Bar value={m.value / m.target} height={6} color={m.color} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/** Una pagina por dia. Sigue montada al salir, y por eso conserva su posicion. */
const DayPage = memo(function DayPage({ day, active, density, register }: {
  day: Day; active: boolean; density: Density; register: (index: number, node: HTMLDivElement | null) => void;
}) {
  const [compact, setCompact] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => setCompact((list.current?.scrollTop ?? 0) >= COMPACT_AT[density]), [density]);
  return (
    <section className="bfd-page" aria-hidden={!active} aria-label={dayLabel(day)}>
      <div className="bfd-compact" data-shown={compact} aria-hidden={!compact}>
        <span>
          {fmt(day.total.kcal)} / {fmt(TARGET.kcal)} kcal
        </span>
        <Bar value={day.total.kcal / TARGET.kcal} height={3} />
      </div>
      <div
        className="bfd-list"
        ref={(node) => {
          list.current = node;
          register(day.index, node);
        }}
        tabIndex={active ? 0 : -1}
        // Solo cambia el estado al cruzar el umbral, no en cada evento.
        onScroll={(event) => setCompact(event.currentTarget.scrollTop >= COMPACT_AT[density])}
      >
        <Summary day={day} />
        {!day.count && (
          <div className="bfd-card bfd-empty">
            <b>{day.index > TODAY ? 'Este día todavía no llega' : 'Sin registros este día'}</b>
          </div>
        )}
        {day.groups.map((group) => (
          <div className="bfd-group" key={group.hour}>
            <h3>
              {group.hour} <small>{fmt(sum(group.foods).kcal)} kcal</small>
            </h3>
            <ul className="bfd-card">
              {group.foods.map((food, i) => (
                <li key={i}>
                  <span className="bfd-food">
                    <span>{food.name}</span>
                    <small>
                      {food.portion} · {food.p}P · {food.c}C · {food.f}G
                    </small>
                  </span>
                  <b>{fmt(food.kcal)}</b>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
});

const Diary: React.FC<{ scheme: string; density: Density; container: React.RefObject<HTMLDivElement | null> }> = ({ scheme, density, container }) => {
  const [active, setActive] = useState(TODAY);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const pager = useRef<HTMLDivElement>(null);
  const weeks = useRef<HTMLDivElement>(null);
  const lists = useRef(new Map<number, HTMLDivElement>());
  const activeRef = useRef(active);
  activeRef.current = active;
  const target = useRef(active); // destino pedido, para no perder pulsaciones seguidas

  const register = useCallback((index: number, node: HTMLDivElement | null) => {
    if (node) lists.current.set(index, node);
    else lists.current.delete(index);
  }, []);
  const showWeek = useCallback((index: number, behavior: ScrollBehavior) => {
    const strip = weeks.current;
    if (strip) strip.scrollTo({ left: Math.floor(index / 7) * strip.clientWidth, behavior });
  }, []);
  const go = useCallback((next: number) => {
    const node = pager.current;
    const index = Math.max(0, Math.min(DAY_COUNT - 1, next));
    if (!node) return;
    target.current = index;
    const near = Math.abs(index - activeRef.current) <= 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    node.scrollTo({ left: index * node.clientWidth, behavior: near ? 'smooth' : 'instant' });
    showWeek(index, near ? 'smooth' : 'instant');
  }, [showWeek]);

  // Posicion inicial, y la misma pagina si cambia el ancho.
  useLayoutEffect(() => {
    const node = pager.current;
    if (!node) return;
    const place = () => {
      node.scrollTo({ left: activeRef.current * node.clientWidth, behavior: 'instant' });
      showWeek(activeRef.current, 'instant');
    };
    const observer = new ResizeObserver(place);
    place();
    observer.observe(node);
    return () => observer.disconnect();
  }, [showWeek]);
  useEffect(() => {
    showWeek(active, 'smooth');
    // El foco no puede quedarse en la lista de un dia oculto.
    const list = lists.current.get(active);
    if (document.activeElement?.matches('.bfd-list') && document.activeElement !== list) list?.focus({ preventScroll: true });
  }, [active, showWeek]);

  const day = DAYS[active];
  return (
    <div
      className="bfd-diary"
      onKeyDown={(event) => {
        if (calendarOpen || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
        event.preventDefault();
        go(target.current + (event.key === 'ArrowRight' ? 1 : -1));
      }}
    >
      <header className="bfd-header">
        <div className="bfd-title-row">
          <button
            className="bfd-title"
            aria-label={`${dayName(active)}, ${dayLabel(day)}. ${active === TODAY ? 'Ir arriba' : 'Ir a hoy'}`}
            onClick={() => {
              if (active !== TODAY) return go(TODAY);
              showWeek(TODAY, 'smooth');
              lists.current.get(TODAY)?.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            {dayName(active)} · {day.date} dic
          </button>
          <Popover.Root open={calendarOpen} onOpenChange={setCalendarOpen}>
            <Popover.Trigger className="bfd-calendar" aria-label="Elegir fecha">
              <CalendarDays size={18} />
            </Popover.Trigger>
            {/* Dentro del mockup: en pantalla completa, lo que cuelga de body no se ve. */}
            <Popover.Portal container={container}>
              <Popover.Positioner side="bottom" align="end" sideOffset={6} style={{ zIndex: 20 }}>
                <Popover.Popup className="bfd-tokens bfd-popup" data-scheme={scheme}>
                  <Popover.Title className="bfd-popup-title">Diciembre 2026</Popover.Title>
                  <div className="bfd-popup-grid">
                    {DAYS.map((item) => (
                      <button
                        key={item.index}
                        aria-label={dayLabel(item)}
                        aria-pressed={item.index === active}
                        onClick={() => {
                          go(item.index);
                          setCalendarOpen(false);
                        }}
                      >
                        {item.date}
                      </button>
                    ))}
                  </div>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
        <div className="bfd-weeks" ref={weeks}>
          {WEEKS.map((week, w) => (
            <div className="bfd-week" key={w}>
              {week.map((item, i) => (
                <button
                  key={item.index}
                  className="bfd-day"
                  aria-label={dayLabel(item)}
                  aria-pressed={item.index === active}
                  data-future={item.index > TODAY}
                  data-logged={item.count > 0}
                  onClick={() => go(item.index)}
                >
                  <span>{LETTERS[i]}</span>
                  <b>{item.date}</b>
                </button>
              ))}
            </div>
          ))}
        </div>
      </header>
      <div
        className="bfd-pager"
        ref={pager}
        onScrollEnd={(event) => {
          // Se lee del paginador: `active` puede no haberse renderizado todavia.
          const node = event.currentTarget;
          if (event.target === node && node.clientWidth) target.current = Math.round(node.scrollLeft / node.clientWidth);
        }}
        onScroll={(event) => {
          const node = event.currentTarget;
          if (event.target !== node || !node.clientWidth) return;
          setActive(Math.max(0, Math.min(DAY_COUNT - 1, Math.round(node.scrollLeft / node.clientWidth))));
        }}
      >
        {DAYS.map((item) => (
          <DayPage key={item.index} day={item} active={item.index === active} density={density} register={register} />
        ))}
      </div>
    </div>
  );
};

export const BalanceFixedDiary: React.FC = () => {
  const root = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const [scheme, setScheme] = useState<'light' | 'dark'>(() => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

  const [density, setDensity] = useState<Density>('airy');

  // El riel del visor cambia de alto en movil, asi que se mide lo que queda.
  useLayoutEffect(() => {
    const fit = () => {
      const node = root.current;
      if (node) node.style.setProperty('--bfd-top', `${document.fullscreenElement ? 0 : Math.max(0, node.getBoundingClientRect().top)}px`);
    };
    fit();
    const observer = new ResizeObserver(fit);
    const rail = document.querySelector('.rail'); // se parte en varias filas al cargar las fuentes
    if (rail) observer.observe(rail);
    addEventListener('resize', fit);
    document.addEventListener('fullscreenchange', fit);
    return () => {
      observer.disconnect();
      removeEventListener('resize', fit);
      document.removeEventListener('fullscreenchange', fit);
    };
  }, []);

  return (
    <div className="bfd bfd-tokens" data-scheme={scheme} data-density={density} ref={root}>
      <aside className="bfd-notes">
        <h2>Cabecera de alto fijo</h2>
        <p>Desplaza la lista, cambia de día y vuelve. Cada día conserva su posición.</p>
        <p>Ayer tiene 100 alimentos y el domingo 13 está vacío. Con el teclado, usa las flechas izquierda y derecha.</p>
        <button onClick={() => setScheme(scheme === 'dark' ? 'light' : 'dark')}>{scheme === 'dark' ? 'Tema claro' : 'Tema oscuro'}</button>
      </aside>
      <div className="bfd-phone">
        <Diary scheme={scheme} density={density} container={overlay} />
      </div>
      <div className="bfd-overlay" ref={overlay} />
      <button className="bfd-density" onClick={() => setDensity(density === 'airy' ? 'compact' : 'airy')}>
        {density === 'airy' ? 'Aireada' : 'Compacta'} <span>· cambiar</span>
      </button>
      {document.fullscreenEnabled && (
        <button className="bfd-fullscreen" aria-label="Pantalla completa" onClick={() => void root.current?.requestFullscreen().catch(() => undefined)}>
          <Maximize2 size={18} />
        </button>
      )}
    </div>
  );
};

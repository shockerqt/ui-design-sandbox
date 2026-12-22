import { santiagoDate } from './BalanceFoodModel';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import {
  BalanceSecondaryViews,
  CurrentProfile,
  SECONDARY_SCREENS,
  type ReviewState,
  type SecondaryScreen,
} from './BalanceSecondaryViews';
import { MeasurementView, dayOffset, dayISO } from './BalanceMeasurementViews';
import { FoodRegistrationView, type FoodRegistrationContext } from './BalanceFoodRegistration';
import { SAMPLE_FOODS } from './BalanceLogWireframes';
import { GOAL, TODAY, totals, type Meal } from './balance-plus/data';
import './BalanceRitmo.css';

const reference = dayOffset('2026-11-12');
export type Extra =
  SecondaryScreen | 'profile' | 'measures' | 'weight' | 'nutrition' | 'batch' | 'calendar' | 'labels';
const destinations: [Extra, string][] = [
  ['calendar', 'Calendario'],
  ['nutrition', 'Detalle nutricional'],
  ['batch', 'Editar y seleccionar comidas'],
  ['labels', 'Registro desde etiqueta'],
  ['measures', 'Mediciones'],
  ['weight', 'Registrar peso'],
  ['profile', 'Perfil'],
  ...SECONDARY_SCREENS,
];

export function useRitmoMobile({
  day,
  setDay,
  meals,
  logs,
  save,
  dark,
  onToggleDark,
}: {
  day: number;
  setDay: (day: number) => void;
  meals: Meal[];
  logs: Record<number, Meal[]>;
  save: (updates: Record<number, Meal[]>) => void;
  dark: boolean;
  onToggleDark: (dark: boolean) => void;
}) {
  const [page, setPage] = useState<Extra | null>(null);
  const [state, setState] = useState<ReviewState>('ready');
  const [target, setTarget] = useState(GOAL.kcal);
  const [showMacros, setShowMacros] = useState(true);
  const goals = { ...GOAL, kcal: target };
  const [tracking, setTracking] = useState(true);
  const [weights, setWeights] = useState<Record<number, string>>({
    [reference - 1]: '78.4',
    [reference - 4]: '78.8',
  });
  const [date, setDate] = useState(reference);
  const [confirm, setConfirm] = useState(false);
  const [context, setContext] = useState<FoodRegistrationContext>({
    day: reference,
    time: '13:00',
    method: 'labels',
  });
  const [selected, select] = useState<string[]>([]);
  const [time, setTime] = useState('13:00');
  const [destination, setDestination] = useState(day);
  const [copy, setCopy] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [palette, setPalette] = useState('forest');
  const offset = reference + day - TODAY;
  const open = (next: Extra | null, item?: string, hour = '13:00') => {
    setState('ready');
    setPage(next);
    setConfirm(false);
    if (next === 'batch') {
      setDestination(day);
      setCopy(false);
      select(item ? [item] : []);
      setTime(hour);
      setQuantity(1);
    }
    if (next === 'labels') setContext({ day: offset, time: hour, method: 'labels' });
    if (next === 'measures' || next === 'weight') setDate(offset);
  };
  const close = () => open(null);
  const themeClass = 'blw-android blw-android-' + (dark ? 'dark' : 'light');
  const prefs = { showWeight: tracking, onWeight: setTracking, onOpen: open };
  const selector = (
    <aside className="bf-spec-card br-selector">
      <h3>Explorar Balance</h3>
      <label>
        Destino secundario
        <select value={page ?? ''} onChange={(e) => open((e.target.value as Extra) || null)}>
          <option value="">Volver al diario</option>
          {destinations.map(([id, title]) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </select>
      </label>
      {SECONDARY_SCREENS.some(([id]) => id === page) && (
        <label>
          Estado de revisión
          <select value={state} onChange={(e) => setState(e.target.value as ReviewState)}>
            <option value="ready">Normal</option>
            <option value="loading">Cargando</option>
            <option value="empty">Vacío</option>
            <option value="error">Error</option>
            <option value="missing">No disponible</option>
            <option value="saving">Guardando</option>
          </select>
        </label>
      )}
      <p>Toca + para registrar ahora. Mantén pulsado para elegir otra hora o registrar peso.</p>
      <p>Toca un alimento para ajustar su cantidad o seleccionar varias comidas.</p>
      <small>Datos de ejemplo · Semana del 9 al 15 de noviembre</small>
    </aside>
  );
  const entries = meals.flatMap((m) =>
    m.foods.map((food, i) => ({ id: m.hour + '-' + i, food, hour: m.hour })),
  );
  function apply(remove: boolean) {
    const target = remove ? day : destination;
    const updates: Record<number, Meal[]> = { [day]: [] };
    if (target !== day) updates[target] = (logs[target] ?? []).map((m) => ({ ...m, foods: [...m.foods] }));
    const push = (date: number, hour: string, food: Meal['foods'][number]) => {
      let group = updates[date].find((m) => m.hour === hour);
      if (!group) {
        group = { hour, foods: [] };
        updates[date].push(group);
      }
      group.foods.push(food);
    };
    for (const { id, food, hour } of entries) {
      if (!selected.includes(id)) {
        push(day, hour, food);
        continue;
      }
      if (remove) continue;
      if (copy) push(day, hour, food);
      const scaled = { ...food };
      if (quantity !== 1) {
        scaled.portion = quantity + ' × ' + food.portion;
        for (const k of ['kcal', 'p', 'c', 'f'] as const) scaled[k] = Math.round(food[k] * quantity);
      }
      push(target, time, scaled);
    }
    Object.values(updates).forEach((list) => list.sort((a, b) => a.hour.localeCompare(b.hour)));
    save(updates);
    setDay(target);
    close();
  }
  const values = totals(meals);
  function render() {
    switch (page) {
      case null:
        return null;
      case 'profile':
        return <CurrentProfile {...prefs} />;
      case 'measures':
        return tracking ? (
          <>
            <MeasurementView
              currentOnly
              offset={date}
              onDate={setDate}
              kind="weight"
              onKind={() => {}}
              weights={weights}
              body={{}}
              onRegister={() => setPage('weight')}
            />
            <button className="bps-pill br-today" onClick={() => setDate(reference)}>
              Volver al 12 nov
            </button>
          </>
        ) : (
          <div className="br-form">
            Seguimiento desactivado
            <button className="bps-primary" onClick={() => open('profile')}>
              Activar en Perfil
            </button>
          </div>
        );
      case 'weight':
        return (
          <form
            key={date}
            className="br-form"
            onSubmit={(e) => {
              e.preventDefault();
              setWeights({ ...weights, [date]: String(new FormData(e.currentTarget).get('kg')) });
              setTracking(true);
              setPage('measures');
            }}
          >
            <label>
              Fecha
              <input
                type="date"
                value={dayISO(date)}
                max={santiagoDate()}
                min="2000-01-01"
                onChange={(e) => {
                  if (e.target.value) {
                    setDate(dayOffset(e.target.value));
                    setConfirm(false);
                  }
                }}
              />
            </label>
            <label>
              Peso en kg
              <input
                name="kg"
                type="number"
                required
                min="1"
                max="500"
                step=".1"
                defaultValue={weights[date]}
              />
            </label>
            <button className="bps-primary">Guardar peso</button>
            {weights[date] && (
              <button
                type="button"
                className="bps-pill"
                onClick={() => {
                  if (!confirm) return setConfirm(true);
                  const next = { ...weights };
                  delete next[date];
                  setWeights(next);
                  setPage('measures');
                  setConfirm(false);
                }}
              >
                {confirm ? 'Confirmar eliminación' : 'Eliminar peso'}
              </button>
            )}
          </form>
        );
      case 'calendar':
        return (
          <div className="br-form">
            <label>
              Fecha del diario
              <input
                type="date"
                min="2026-11-09"
                max="2026-11-15"
                value={dayISO(offset)}
                onChange={(e) => {
                  const n = dayOffset(e.target.value) - reference + TODAY;
                  if (n >= 9 && n <= 15) setDay(n);
                }}
              />
            </label>
            <small>Semana de ejemplo del 9 al 15 de noviembre.</small>
            <button className="bps-primary" onClick={close}>
              Ver día
            </button>
            <button
              className="bps-pill"
              onClick={() => {
                setDay(TODAY);
                close();
              }}
            >
              Volver a hoy
            </button>
          </div>
        );
      case 'nutrition':
        return (
          <div className="br-form">
            {(['kcal', 'p', 'c', 'f'] as const).map((k, i) => (
              <div className="bps-card" key={k}>
                {['Energía', 'Proteína', 'Carbohidratos', 'Grasa'][i]}
                <h3>
                  {values[k]} / {goals[k]} {i ? 'g' : 'kcal'}
                </h3>
                <progress
                  aria-label={['Energía', 'Proteína', 'Carbohidratos', 'Grasa'][i]}
                  style={{
                    accentColor: ['var(--x-ink)', 'var(--x-protein)', 'var(--x-carbs)', 'var(--x-fat)'][i],
                  }}
                  max={goals[k]}
                  value={values[k]}
                />
              </div>
            ))}
            Fibra · Sin información
          </div>
        );
      case 'batch':
        return (
          <form
            className="br-form"
            onSubmit={(e) => {
              e.preventDefault();
              apply(false);
            }}
          >
            {!entries.length && <p>No hay comidas registradas este día.</p>}
            {entries.map(({ id, food, hour }) => (
              <label key={id} className="br-entry">
                <input
                  type="checkbox"
                  checked={selected.includes(id)}
                  onChange={(e) => {
                    select(e.target.checked ? [...selected, id] : selected.filter((key) => key !== id));
                    setConfirm(false);
                  }}
                />
                {food.name} · {hour}
                <small>{food.portion}</small>
              </label>
            ))}
            {selected.length > 0 && (
              <>
                <label>
                  Multiplicar porciones por
                  <input
                    type="number"
                    min=".1"
                    max="20"
                    step=".1"
                    required
                    value={quantity || ''}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                  />
                </label>
                <label>
                  Acción
                  <select value={copy ? 'copy' : 'move'} onChange={(e) => setCopy(e.target.value === 'copy')}>
                    <option value="move">Editar o mover</option>
                    <option value="copy">Copiar</option>
                  </select>
                </label>
                <label>
                  Fecha de destino
                  <select value={destination} onChange={(e) => setDestination(Number(e.target.value))}>
                    {[9, 10, 11, 12, 13, 14, 15].map((n) => (
                      <option key={n} value={n}>
                        {n} de noviembre
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Hora de destino
                  <input type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
                </label>
                <button className="bps-primary">Guardar cambios</button>
                <button
                  className="bps-pill"
                  type="button"
                  onClick={() => (confirm ? apply(true) : setConfirm(true))}
                >
                  {confirm ? 'Confirmar eliminación' : 'Eliminar selección'}
                </button>
              </>
            )}
          </form>
        );
      case 'labels':
        return (
          <>
            {Math.abs(context.day - reference) > 3 && (
              <p role="alert">Elige un día entre el 9 y el 15 de noviembre de 2026.</p>
            )}
            <FoodRegistrationView
              themeClass={themeClass}
              foods={SAMPLE_FOODS}
              context={context}
              onContext={setContext}
              onBack={close}
              onAdd={(food) => {
                if (Math.abs(context.day - reference) > 3) return;
                const target = TODAY + context.day - reference;
                const updated = (logs[target] ?? []).map((m) => ({ ...m, foods: [...m.foods] }));
                let meal = updated.find((m) => m.hour === context.time);
                if (!meal) {
                  meal = { hour: context.time, foods: [] };
                  updated.push(meal);
                }
                meal.foods.push({
                  name: food.name,
                  portion: food.portion,
                  kcal: food.calories,
                  p: food.protein,
                  c: food.carbs,
                  f: food.fat,
                });
                save({ [target]: updated.sort((a, b) => a.hour.localeCompare(b.hour)) });
                setDay(target);
                close();
              }}
            />
          </>
        );
      default:
        return (
          <BalanceSecondaryViews
            diarySettings={
              <form className="blw-secondary-card" onSubmit={event => {
                event.preventDefault();
                setTarget(Number(new FormData(event.currentTarget).get('target')));
                close();
              }}>
                <h3>Diario</h3>
                <label className="blw-preference-row">Mostrar macronutrientes
                  <input type="checkbox" checked={showMacros} onChange={e => setShowMacros(e.target.checked)} />
                </label>
                <label className="blw-field">Meta diaria (kcal)
                  <input name="target" type="number" required min={1} max={99999} defaultValue={target} />
                </label>
                <button className="bps-primary" disabled={state !== 'ready'}>Guardar meta</button>
              </form>
            }
            {...prefs}
            screen={page}
            appearance={dark ? 'dark' : 'light'}
            onAppearance={(v) => onToggleDark(v === 'dark')}
            palette={palette}
            onPalette={setPalette}
            onComplete={close}
            onBack={() => open(page === 'food' || page === 'new-food' ? 'library' : 'profile')}
            foods={SAMPLE_FOODS}
            state={state}
            onState={setState}
            themeClass={themeClass}
          />
        );
    }
  }
  const custom = ['nutrition', 'batch', 'calendar', 'weight'].includes(page ?? '');
  const view = page && (
    <div className={themeClass + ' br-view blw-current-scope'}>
      {custom && (
        <header className="blw-add-header">
          <button aria-label="Volver" onClick={() => (page === 'weight' ? setPage('measures') : close())}>
            <ArrowLeft size={22} aria-hidden="true" />
          </button>
          <h2>{destinations.find(([id]) => id === page)?.[1]}</h2>
        </header>
      )}
      {render()}
    </div>
  );
  return { tracking, target, showMacros, page, view, selector, open, close };
}

import { useState } from 'react';
import { Tabs } from '@base-ui/react/tabs';
import { ArrowLeft, Clock, Search, Check, Plus } from 'lucide-react';
import { F, RECENT, fmt, type Food } from './balance-plus/data';
import './BalanceCleanRedesign.css';
import './BalanceDailyAdd.css';

type Props = {
  hour: string;
  dayLabel: string;
  onTime: () => void;
  onBack: () => void;
  onSave: (foods: Food[]) => void;
  onLabels: () => void;
};
const sources: Record<string, Food[]> = {
  Recientes: RECENT,
  Frecuentes: [F.avena, F.platano, F.pollo, F.porotos, F.cazuela],
  'Mis alimentos': [F.yogur, F.avena, F.marraqueta],
};
const gramsPerPortion = new Map<Food, number>([
  [F.avena, 250],
  [F.platano, 100],
  [F.pollo, 400],
  [F.ensalada, 150],
  [F.marraqueta, 120],
  [F.yogur, 125],
  [F.porotos, 350],
  [F.cazuela, 450],
]);
type Entry = { grams: boolean; amount: string };
const numberOf = (entry: Entry) => Number(entry.amount.replace(',', '.'));
const normalize = (s: string) => s.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
function scale(food: Food, entry: Entry): Food | null {
  const amount = numberOf(entry);
  if (!Number.isFinite(amount) || amount <= 0 || amount > (entry.grams ? 10000 : 100)) return null;
  const ratio = entry.grams ? amount / gramsPerPortion.get(food)! : amount;
  const portion = entry.grams
    ? fmt(amount) + ' g'
    : amount === 1
      ? food.portion
      : fmt(amount) + ' × ' + food.portion;
  const result = { ...food, portion };
  for (const key of ['kcal', 'p', 'c', 'f'] as const) result[key] = Math.round(food[key] * ratio);
  return result;
}

export function DailyAdd({ hour, dayLabel, onTime, onBack, onSave, onLabels }: Props) {
  const [source, setSource] = useState('Recientes');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(new Map<Food, Entry>());
  const list = query.trim()
    ? Object.values(F).filter((f) => normalize(f.name).includes(normalize(query)))
    : sources[source];
  const chosen = Array.from(selected, ([food, entry]) => scale(food, entry)).filter((f): f is Food => !!f);
  const invalid = chosen.length !== selected.size;
  const update = (food: Food, value?: Entry) =>
    setSelected((prev) => {
      const next = new Map(prev);
      if (value) next.set(food, value);
      else next.delete(food);
      return next;
    });
  return (
    <div className="bda">
      <header className="bcr-header">
        <button type="button" className="bcr-icon-btn" aria-label="Volver al diario" onClick={onBack}>
          <ArrowLeft size={20} />
        </button>
        <div className="bcr-header-title">
          <h2 className="bcr-display">Agregar</h2>
          <div className="quiet">{dayLabel}</div>
        </div>
        <button
          type="button"
          className="bcr-icon-btn bda-hour"
          onClick={onTime}
          aria-label={'Cambiar hora, ' + hour}
        >
          <Clock size={16} />
          {hour}
        </button>
      </header>
      <div className="bda-controls">
        <label className="bcr-search">
          <Search size={18} />
          <input
            type="search"
            aria-label="Buscar alimento"
            placeholder="Buscar alimento"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <Tabs.Root
          value={source}
          onValueChange={(v) => {
            setSource(String(v));
            setQuery('');
          }}
        >
          <Tabs.List className="bcr-chips" aria-label="Origen">
            {Object.keys(sources).map((key) => (
              <Tabs.Tab key={key} value={key} className="bcr-chip" onClick={() => setQuery('')}>
                {key}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs.Root>
      </div>
      <div className="bcr-scroll" key={source}>
        <div className="bcr-list">
          {!list.length && <div className="bcr-row quiet">Sin resultados para «{query}»</div>}
          {list.map((food) => {
            const entry = selected.get(food);
            const preview = entry ? scale(food, entry) : food;
            const grams = gramsPerPortion.get(food)!;
            const amount = entry ? numberOf(entry) || 0 : 1;
            const step = entry?.grams ? 10 : 0.5;
            const unit = food.portion.slice(2);
            const change = (n: number, asGrams = !!entry?.grams) =>
              update(food, { grams: asGrams, amount: String(Number(n.toFixed(4))) });
            return (
              <div key={food.name} className="bcr-row">
                <div className="bcr-row-main">
                  <div className="bcr-row-name">{food.name}</div>
                  <div className="bcr-row-meta">
                    {preview
                      ? preview.portion + ' · ' + preview.kcal + ' kcal · ' + preview.p + ' g proteína'
                      : 'Revisa la cantidad'}
                  </div>
                </div>
                <button
                  type="button"
                  className={'bcr-icon-btn ' + (entry ? 'is-solid' : 'is-outline')}
                  aria-label={(entry ? 'Quitar ' : 'Agregar ') + food.name}
                  aria-pressed={!!entry}
                  onClick={() => update(food, entry ? undefined : { grams: false, amount: '1' })}
                >
                  {entry ? <Check size={18} /> : <Plus size={18} />}
                </button>
                {entry && (
                  <div className="bcr-qty">
                    <div className="bcr-stepper">
                      <button
                        type="button"
                        disabled={amount <= step}
                        aria-label={'Menos ' + food.name}
                        onClick={() => change(amount - step)}
                      >
                        −
                      </button>
                      <input
                        inputMode="decimal"
                        aria-label={'Cantidad de ' + food.name}
                        aria-invalid={!preview}
                        value={entry.amount}
                        onChange={(e) => {
                          if (/^\d{0,5}([.,]\d{0,4})?$/.test(e.target.value))
                            update(food, { ...entry, amount: e.target.value });
                        }}
                      />
                      <button
                        type="button"
                        aria-label={'Más ' + food.name}
                        onClick={() => change(amount + step)}
                      >
                        +
                      </button>
                    </div>
                    <div className="bcr-unit" role="group" aria-label={'Unidad de ' + food.name}>
                      <button
                        type="button"
                        aria-pressed={!entry.grams}
                        onClick={() => {
                          if (entry.grams) change(amount / grams, false);
                        }}
                      >
                        {unit}
                      </button>
                      <button
                        type="button"
                        aria-pressed={entry.grams}
                        onClick={() => {
                          if (!entry.grams) change(amount * grams, true);
                        }}
                      >
                        gramos
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <button type="button" className="bda-labels" onClick={onLabels}>
          Crear alimento desde etiqueta
        </button>
      </div>
      <footer className="bcr-footer">
        <div aria-live="polite">
          <strong>
            {selected.size} {selected.size === 1 ? 'alimento' : 'alimentos'}
          </strong>
          <div className="quiet">
            {invalid
              ? 'Revisa las cantidades'
              : fmt(chosen.reduce((n, f) => n + f.kcal, 0)) + ' kcal a las ' + hour}
          </div>
        </div>
        <button
          type="button"
          className="bcr-primary"
          disabled={!chosen.length || invalid}
          onClick={() => onSave(chosen)}
        >
          Guardar
        </button>
      </footer>
    </div>
  );
}

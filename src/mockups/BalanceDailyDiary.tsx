import { useState } from 'react';
import { CalendarDays, Plus } from 'lucide-react';
import { DaySummary } from './BalanceCleanRedesign';
import { TODAY, WEEKDAYS, WEEKDAY_NAMES, fmt, pct, totals, type Meal } from './balance-plus/data';
import './BalanceDailyDiary.css';

type Props = {
  day: number;
  logs: Record<number, Meal[]>;
  target: number;
  showMacros: boolean;
  selectDay: (day: number) => void;
  onCalendar: () => void;
  onNutrition: () => void;
  onAdd: (hour: string) => void;
  onEdit: (key: string, hour: string) => void;
};

export function DailyDiary({
  day,
  logs,
  target,
  showMacros,
  selectDay,
  onCalendar,
  onNutrition,
  onAdd,
  onEdit,
}: Props) {
  const [compact, setCompact] = useState(false);
  const meals = logs[day] ?? [];
  const t = totals(meals);
  const weekday = WEEKDAY_NAMES[day - 9];
  const title = day === TODAY ? 'Hoy' : day === TODAY - 1 ? 'Ayer' : day === TODAY + 1 ? 'Mañana' : weekday;
  return (
    <div
      className="bps-scroll daily-scroll"
      onScroll={(event) => {
        const card = event.currentTarget.querySelector('.bcr-summary');
        setCompact(event.currentTarget.scrollTop >= (card?.clientHeight ?? 180) - 26);
      }}
    >
      <div className="daily-sticky">
        <header className="bcr-header">
          <div className="bcr-header-title">
            <h2 className="bcr-h1">{title}</h2>
            <div className="bcr-sub">
              {weekday} {day} de noviembre
            </div>
          </div>
          <button className="bcr-icon-btn" aria-label="Calendario" onClick={onCalendar}>
            <CalendarDays size={20} />
          </button>
        </header>
        <nav className="bcr-week" aria-label="Semana">
          {WEEKDAYS.map((letter, i) => {
            const n = 9 + i;
            return (
              <button
                key={n}
                aria-pressed={n === day}
                aria-label={WEEKDAY_NAMES[i] + ' ' + n + ' de noviembre'}
                className={['bcr-day', logs[n]?.length && 'is-logged', n > TODAY && 'is-future']
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => selectDay(n)}
              >
                <span className="bcr-day-letter">{letter}</span>
                <span className="bcr-day-num">{n}</span>
                <span className="bcr-day-mark" />
              </button>
            );
          })}
        </nav>
        {compact && (
          <button className="daily-compact" onClick={onNutrition}>
            {fmt(t.kcal)} / {fmt(target)} kcal
            <span className="bcr-meter">
              <span style={{ width: pct(t.kcal, target) }} />
            </span>
          </button>
        )}
      </div>
      <div className="daily-budget">
        <DaySummary t={t} target={target} />
        <button aria-label="Detalle nutricional" onClick={onNutrition} />
      </div>
      <div className="daily-meals">
        {!meals.length && (
          <div className="bcr-card bcr-empty">Sin registros este día. Toca + para agregar.</div>
        )}
        {meals.map((m) => {
          const group = totals([m]);
          return (
            <section key={m.hour}>
              <div className="bcr-group-head">
                <b className="bcr-group-hour">{m.hour}</b>
                <span className="daily-group-total quiet">
                  <span>{fmt(group.kcal)} kcal</span>
                  {showMacros && (
                    <span>
                      P {group.p} · C {group.c} · G {group.f}
                    </span>
                  )}
                </span>
                <button
                  className="bcr-icon-btn is-outline"
                  aria-label={'Agregar a las ' + m.hour}
                  onClick={() => onAdd(m.hour)}
                >
                  <Plus size={16} />
                </button>
              </div>
              <div className="bcr-list">
                {m.foods.map((food, i) => (
                  <button className="bcr-row" key={i} onClick={() => onEdit(m.hour + '-' + i, m.hour)}>
                    <span className="bcr-row-main">
                      <span className="bcr-row-name">{food.name}</span>
                      <span className="bcr-row-meta">
                        {food.portion}
                        {showMacros && ` · ${food.p}P · ${food.c}C · ${food.f}G`}
                      </span>
                    </span>
                    <b>{fmt(food.kcal)}</b>
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

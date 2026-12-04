import { useEffect, useRef, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { Switch } from '@base-ui/react/switch';
import { LOGS, TODAY, totals } from './balance-plus/data';
import { fmtTime } from './balance-plus/gesture';
import { magnetsFrom, parseHour } from './balance-plus/dial2';
import type { DialMode, V2Action } from './balance-plus/dial2';
import { ActionIcon, PlusButton, PlusNavBar } from './balance-plus/navbar';
import { RadialLayerV2 } from './balance-plus/RadialLayerV2';
import { usePlusGestureV2 } from './balance-plus/usePlusGestureV2';
import './balance-plus/theme.css';
import './BalancePrototypeStyle.css';
import './BalanceQuickAddV2.css';

/*
 * UDS-037 · Botón + v2. Dos teléfonos con el mismo gesto y dos diales:
 * Anillos (exterior relativo, 1 h por 15°) y Absoluto (exterior = día fijo, 00:00 a 23:45).
 * Pantalla y barra con la estética del prototipo (UDS-036, clases bps-* y barra E).
 */

type Entry = { id: number; type: 'meal' | 'weight'; min: number; text: string; fresh?: boolean };

/** Horarios habituales de comida (imanes además de lo registrado hoy). */
const HABITUAL = ['08:00', '13:30', '20:00'].map(parseHour);

const seed = (): Entry[] => (LOGS[TODAY] ?? []).map((m, i) => ({
  id: i, type: 'meal', min: parseHour(m.hour), text: `${m.foods.map((f) => f.name).join(', ')} · ${totals([m]).kcal} kcal`,
}));

const nowMin = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

const MODES: Record<DialMode, { title: string; note: string }> = {
  rings: { title: 'Anillos', note: 'Exterior relativo: 1 h por marca, conserva los minutos.' },
  absolute: { title: 'Absoluto', note: 'Exterior = el día fijo: izquierda 00:00, arriba 12:00, derecha 23:45.' },
};

function Phone({ dialMode }: { dialMode: DialMode }) {
  const phoneRef = useRef<HTMLDivElement>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  const [entries, setEntries] = useState<Entry[]>(seed);
  const [toast, setToast] = useState<string | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = (msg: string) => {
    setToast(msg);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 1900);
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const timeRef = useRef<HTMLInputElement>(null);
  const add = (type: Entry['type'], min: number, text: string) => {
    setEntries((cur) => [...cur.map((e) => ({ ...e, fresh: false })), { id: Date.now(), type, min, text, fresh: true }]);
  };
  const meals = entries.filter((e) => e.type === 'meal');
  const magnets = magnetsFrom(meals.map((e) => e.min), HABITUAL);

  const g = usePlusGestureV2({
    containerRef: phoneRef, fabRef, dialMode, nowMin, magnets: () => magnets,
    onTap: () => {
      const m = nowMin();
      add('meal', m, 'Comida ahora · sin detalle');
      show(`Comida registrada a las ${fmtTime(m)}`);
    },
    onAction: (id: V2Action) => {
      if (id === 'weight') { add('weight', nowMin(), '78,2 kg'); show('Peso registrado'); }
      else setSheet(fmtTime(Math.floor(nowMin() / 15) * 15));
    },
    onDialRelease: (min) => {
      add('meal', min, 'Comida · sin detalle');
      show(`Comida registrada a las ${fmtTime(min)}`);
    },
  });

  const sorted = [...entries].sort((a, b) => b.min - a.min);
  return (
    <div className="bps-board">
      <div className="qv2-head"><strong>{MODES[dialMode].title}</strong><span>{MODES[dialMode].note}</span></div>
      <div ref={phoneRef} className="bps-phone" data-bar="E">
        <div className="bps-scroll">
          <div className="bps-screen">
            <header className="bps-top">
              <div><p className="bps-date">Jueves, 12 de noviembre</p><h2 className="bps-h1">Hoy</h2></div>
            </header>
            <section className="bps-stats">
              <div className="bps-card bps-stat"><span className="bps-k">Comidas</span><span className="bps-mid">{meals.length}</span></div>
              <div className="bps-card bps-stat"><span className="bps-k">Peso</span><span className="bps-mid">{entries.some((e) => e.type === 'weight') ? '78,2' : '—'} <small>kg</small></span></div>
            </section>
            <h3 className="bps-h3">Registros</h3>
            <ul className="bps-log">
              {sorted.map((e) => (
                <li key={e.id} className={e.fresh ? 'qv2-fresh' : undefined}>
                  <span className="qv2-ic"><ActionIcon id={e.type === 'weight' ? 'weight' : 'now'} /></span>
                  <span className="bps-li-main"><b>{e.type === 'weight' ? 'Peso' : 'Comida'}</b><span>{e.text}</span></span>
                  <span className="bps-li-v">{fmtTime(e.min)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <PlusNavBar current="diary" labels shape="float" />
        <RadialLayerV2 mode={g.mode} hot={g.hot} dial={g.dial} center={g.center} dialMode={dialMode} magnets={magnets} onDismiss={g.close} onPick={(id) => { g.close(); if (id === 'time') setSheet(fmtTime(Math.floor(nowMin() / 15) * 15)); else { add('weight', nowMin(), '78,2 kg'); show('Peso registrado'); } }} />
        <PlusButton
          buttonRef={fabRef} visual={g.visual} pressed={g.pressed} className="is-float"
          aria-label="Registrar comida ahora. Mantén para peso u otra hora; flecha arriba abre el menú" aria-expanded={g.mode === 'menu'} {...g.handlers}
        />
        <div role="status" className={`bps-toast${toast ? ' is-shown' : ''}`}>{toast}</div>
        {/* Hoja «otra hora» del menú: Base UI Dialog contiene el foco y lo devuelve al + al cerrar. */}
        <Dialog.Root open={sheet !== null} onOpenChange={(open) => { if (!open) setSheet(null); }} modal="trap-focus">
          <Dialog.Portal container={phoneRef}>
            <Dialog.Backdrop className="qv2-sheet-scrim" />
            <Dialog.Popup className="qv2-sheet" initialFocus={timeRef} finalFocus={fabRef}>
              <form onSubmit={(e) => { e.preventDefault(); const m = parseHour(sheet || '12:00'); add('meal', m, 'Comida · sin detalle'); setSheet(null); show(`Comida registrada a las ${fmtTime(m)}`); }}>
                <Dialog.Title className="qv2-sheet-title">¿A qué hora comiste?</Dialog.Title>
                <Dialog.Description className="bps-k">Solo hoy, de 00:00 a 23:45.</Dialog.Description>
                <label className="bps-field">
                  <input ref={timeRef} type="time" step={900} min="00:00" max="23:45" value={sheet ?? ''} aria-label="Hora" onChange={(e) => setSheet(e.target.value)} />
                </label>
                <div className="qv2-sheet-row">
                  <Dialog.Close className="qv2-ghost">Cancelar</Dialog.Close>
                  <button type="submit" className="bps-primary">Guardar comida</button>
                </div>
              </form>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </div>
  );
}

const HOWTO: [string, string][] = [
  ['Tocar', 'Registra una comida a la hora actual. Sin menú.'],
  ['Mantener y soltar', 'Sin mover el dedo: abre el menú con Peso y Comida a otra hora (vía accesible).'],
  ['Mantener ↑', 'Peso.'],
  ['Mantener ↗', 'Sigue arrastrando y aparece el dial. Solo cubre hoy: 00:00 a 23:45.'],
  ['Anillo interior', '15 min por marca. Se pega a las horas que ya registraste y a las habituales (08:00, 13:30, 20:00).'],
  ['Anillo exterior', 'Aleja el dedo: en Anillos salta de a 1 h; en Absoluto cada posición es una hora fija del día.'],
  ['Bordes', 'Deja el dedo en el borde: avanza solo y acelera (15 min, luego 30 min, luego 1 h).'],
  ['Volver al +', 'Cancela.'],
];

export function BalanceQuickAddV2() {
  const [dark, setDark] = useState(false);
  return (
    <div className="bps qv2">
      <div className="bps-toolbar">
        <div className="bps-toolbar-title">
          <strong>Balance · botón + v2</strong>
          <span>Toque = comida ahora. Dial acotado a hoy, con dos anillos para ir rápido. Compara Anillos y Absoluto.</span>
        </div>
        <label className="qv2-switch">
          <Switch.Root className="qv2-switch-root" checked={dark} onCheckedChange={(v) => setDark(v)}><Switch.Thumb className="qv2-switch-thumb" /></Switch.Root>
          Tema oscuro
        </label>
      </div>
      <section className="bpx bps-band" data-style="proto" data-theme={dark ? 'dark' : 'light'} data-actions="neutral">
        <div className="qv2-layout">
          <aside className="qv2-notes" aria-label="Cómo se usa">
            <dl>{HOWTO.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          </aside>
          <Phone dialMode="rings" />
          <Phone dialMode="absolute" />
        </div>
      </section>
    </div>
  );
}

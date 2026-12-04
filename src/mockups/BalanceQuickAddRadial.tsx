import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { Switch } from '@base-ui/react/switch';
import { Tabs } from '@base-ui/react/tabs';
import { OPTS, anchorFor, dayName, dayOf, duration, fmtTime, predict, relativeLabel } from './balance-plus/gesture';
import type { PlusAction } from './balance-plus/gesture';
import { ActionIcon, PlusButton, PlusNavBar } from './balance-plus/navbar';
import { RadialLayer, actionColor } from './balance-plus/RadialLayer';
import { usePlusGesture } from './balance-plus/usePlusGesture';
import './balance-plus/theme.css';
import './BalanceQuickAddRadial.css';

/*
 * UDS-034 · Botón + gestual de Balance, portado de docs/balance-quick-add-radial/boton-gestual.html.
 * Toque: menú (o acción predicha en Mágico). Mantener o arrastrar: gesto. "Otra hora" lleva al dial.
 */

type Style = 'proto' | 'balance';
type Palette = 'default' | 'own' | 'macros' | 'neutral';
type TapMode = 'menu' | 'magic';
type Entry = { id: number; type: 'weight' | 'meal'; source: PlusAction; min: number; text: string; val?: number };
type Sheet = { kind: 'weight' } | { kind: 'meal'; min: number; source: PlusAction } | { kind: 'time' };

const nowMin = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};
const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
const LABEL: Record<PlusAction, string> = Object.fromEntries(OPTS.map((o) => [o.id, o.label])) as Record<PlusAction, string>;

export function BalanceQuickAddRadial() {
  const [style, setStyle] = useState<Style>('proto');
  const [dark, setDark] = useState(false);
  const [palette, setPalette] = useState<Palette>('default');
  const [tapMode, setTapMode] = useState<TapMode>('menu');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [fresh, setFresh] = useState<number | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [hintGone, setHintGone] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const nextId = useRef(1);

  const hasWeightToday = entries.some((e) => e.type === 'weight' && dayOf(e.min) === 0);
  const predicted = predict(new Date().getHours(), hasWeightToday);
  const lastWeight = [...entries].reverse().find((e) => e.type === 'weight')?.val ?? 72.4;

  const show = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1700);
  };
  const act = (id: PlusAction) => {
    if (id === 'weight') setSheet({ kind: 'weight' });
    else if (id === 'now') setSheet({ kind: 'meal', min: nowMin(), source: 'now' });
    else setSheet({ kind: 'time' });
  };
  const add = (e: Omit<Entry, 'id'>) => {
    const id = nextId.current++;
    setEntries((cur) => [...cur, { ...e, id }]);
    setFresh(id);
  };

  const g = usePlusGesture({
    containerRef: phoneRef,
    fabRef,
    nowMin,
    onTap: () => (tapMode === 'magic' ? act(predicted) : g.openMenu()),
    onAction: act,
    onDialRelease: (min) => setSheet({ kind: 'meal', min, source: 'time' }),
    onGestureStart: () => setHintGone(true),
  });

  const actions = palette === 'default' ? (style === 'proto' ? 'own' : 'neutral') : palette;
  const magic = tapMode === 'magic' && g.mode === 'idle' ? predicted : null;
  const sorted = [...entries].sort((a, b) => b.min - a.min);
  const weightText = [...entries].reverse().find((e) => e.type === 'weight')?.text ?? '—';
  const mealsToday = entries.filter((e) => e.type === 'meal' && dayOf(e.min) === 0).length;
  const today = new Date().toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });

  const saveWeight = (ev?: FormEvent) => {
    ev?.preventDefault();
    const v = parseFloat(String(inputRef.current?.value ?? '').replace(',', '.'));
    if (!(v > 0)) { inputRef.current?.focus(); return; }
    add({ type: 'weight', source: 'weight', min: nowMin(), val: v, text: `${v.toFixed(1).replace('.', ',')} kg` });
    setSheet(null);
    show('Peso guardado');
  };
  const saveMeal = (min: number, source: PlusAction, ev?: FormEvent) => {
    ev?.preventDefault();
    add({ type: 'meal', source, min, text: inputRef.current?.value.trim() || 'Sin descripción' });
    setSheet(null);
    show('Comida guardada');
  };

  return (
    <div className="bpx bqr" data-style={style} data-theme={dark ? 'dark' : 'light'} data-actions={actions}>
      <div className="bqr-toolbar">
        <div className="bqr-toolbar-title">
          <strong>Balance · botón + gestual</strong>
          <span>Prototipo de Fabián portado a React. Estilo B es el prototipo exacto; C usa los tokens de Balance.</span>
        </div>
        <Seg label="Estilo" value={style} onChange={setStyle} items={[['proto', 'B · Prototipo'], ['balance', 'C · Balance']]} />
        <Seg label="Colores de acción" value={palette} onChange={setPalette} items={[['default', 'Por estilo'], ['own', 'Propios'], ['macros', 'Macros'], ['neutral', 'Neutros']]} />
        <label className="bqr-switch">
          <Switch.Root className="bqr-switch-root" checked={dark} onCheckedChange={(v) => setDark(v)}>
            <Switch.Thumb className="bqr-switch-thumb" />
          </Switch.Root>
          Tema oscuro
        </label>
      </div>

      <div className="bqr-stage">
        <aside className="bqr-notes">
          <h1>Botón + gestual</h1>
          <p>Registrar peso y comidas sin pasar por menús. Funciona con mouse o con el dedo.</p>
          <dl>
            <dt>Tocar</dt><dd>Abre el menú con las tres acciones.</dd>
            <dt><i className="bqr-swatch" style={{ background: 'var(--x-weight)' }} />Mantener ↑</dt><dd>Registrar peso.</dd>
            <dt><i className="bqr-swatch" style={{ background: 'var(--x-now)' }} />Mantener ↖</dt><dd>Comida en la hora actual.</dd>
            <dt><i className="bqr-swatch" style={{ background: 'var(--x-time)' }} />Mantener ↗</dt><dd>Sigue arrastrando y aparece un dial: a la izquierda es más temprano, a la derecha más tarde. Cada marca son 15 minutos y en los bordes la hora avanza sola.</dd>
            <dt>Volver al +</dt><dd>En el dial, cancela el gesto.</dd>
            <dt>Mágico</dt><dd>El toque hace la acción más probable según la hora y lo que ya registraste hoy.</dd>
          </dl>
        </aside>

        <div ref={phoneRef} className={`bqr-phone${sheet ? ' is-sheeted' : ''}`}>
          <div className="bqr-screen">
            <header className="bqr-top">
              <div>
                <p className="bqr-date">{today}</p>
                <h2 className="bqr-title">Hoy</h2>
              </div>
              <div className="bqr-seg" role="group" aria-label="Qué hace el toque">
                <button type="button" aria-pressed={tapMode === 'menu'} onClick={() => setTapMode('menu')}>Menú</button>
                <button type="button" aria-pressed={tapMode === 'magic'} onClick={() => setTapMode('magic')}>Mágico</button>
              </div>
            </header>
            <section className="bqr-stats">
              <div className="bqr-stat"><span className="k">Peso</span><span className="v">{weightText}</span></div>
              <div className="bqr-stat"><span className="k">Comidas</span><span className="v">{mealsToday}</span></div>
            </section>
            <h3 className="bqr-h3">Registros</h3>
            <ul className="bqr-log">
              {sorted.map((e) => (
                <li key={e.id} className={e.id === fresh ? 'is-new' : undefined} data-source={e.source} style={{ ['--bqr-flash' as string]: actionColor(e.source) }}>
                  <span className="bqr-ic" style={{ background: actionColor(e.source) }}><ActionIcon id={e.source} /></span>
                  <span className="bqr-li-main"><b>{e.type === 'weight' ? 'Peso' : 'Comida'}</b><span>{e.text}</span></span>
                  <span className="bqr-li-time">{fmtTime(e.min)}{dayOf(e.min) !== 0 && <small>{dayName(e.min)}</small>}</span>
                </li>
              ))}
            </ul>
            {entries.length === 0 && <p className="bqr-empty">Aún no hay registros. Usa el + para empezar.</p>}
          </div>

          <div className="bqr-nav"><PlusNavBar current="diary" labels={false} /></div>

          <RadialLayer mode={g.mode} hot={g.hot} dial={g.dial} center={g.center} onDismiss={g.close} onPick={(id) => { g.close(); act(id); }} />
          <div className={`bqr-hint${hintGone ? ' is-gone' : ''}`}>Mantén presionado y desliza</div>
          <div className={`bqr-predict${magic && hintGone && !sheet ? ' is-shown' : ''}`}>Toca: {LABEL[predicted]}</div>
          <PlusButton
            buttonRef={fabRef}
            visual={g.visual}
            pressed={g.pressed}
            magic={magic}
            aria-label={tapMode === 'magic' ? `Toque: ${LABEL[predicted]}. Mantén para más opciones` : 'Agregar registro'}
            aria-expanded={g.mode === 'menu'}
            {...g.handlers}
          />
          <div role="status" className={`bqr-toast${toast ? ' is-shown' : ''}`}>{toast}</div>

          <Dialog.Root open={sheet !== null} onOpenChange={(open) => { if (!open) setSheet(null); }} modal="trap-focus">
            <Dialog.Portal container={phoneRef}>
              <Dialog.Backdrop className="bqr-backdrop" />
              <Dialog.Popup className="bqr-sheet" initialFocus={inputRef} finalFocus={fabRef}>
                <div className="bqr-grab" aria-hidden="true" />
                {sheet?.kind === 'weight' && (
                  <form onSubmit={saveWeight}>
                    <Dialog.Title className="bqr-sheet-title">Registrar peso</Dialog.Title>
                    <Dialog.Description className="bqr-sheet-sub">Hoy a las {fmtTime(nowMin())}</Dialog.Description>
                    <label className="bqr-field">
                      <input ref={inputRef} type="number" inputMode="decimal" step="0.1" min="20" max="400" defaultValue={lastWeight.toFixed(1)} aria-label="Peso en kilos" />
                      <span>kg</span>
                    </label>
                    <SheetButtons primary="Guardar peso" />
                  </form>
                )}
                {sheet?.kind === 'meal' && (
                  <form key={`${sheet.min}-${sheet.source}`} onSubmit={(ev) => saveMeal(sheet.min, sheet.source, ev)}>
                    <Dialog.Title className="bqr-sheet-title">Registrar comida</Dialog.Title>
                    <Dialog.Description className="bqr-sheet-sub">
                      {dayOf(sheet.min) === 0 ? 'Hoy' : cap(dayName(sheet.min))} a las {fmtTime(sheet.min)} · {relativeLabel(sheet.min, nowMin())}
                    </Dialog.Description>
                    <label className="bqr-field">
                      <input ref={inputRef} type="text" placeholder="¿Qué comiste?" aria-label="Qué comiste" autoFocus />
                    </label>
                    <SheetButtons primary="Guardar comida" />
                  </form>
                )}
                {sheet?.kind === 'time' && (
                  <form onSubmit={(ev) => {
                    ev.preventDefault();
                    const [h, m] = (inputRef.current?.value || '12:00').split(':').map(Number);
                    setSheet({ kind: 'meal', min: h * 60 + m, source: 'time' });
                  }}>
                    <Dialog.Title className="bqr-sheet-title">¿A qué hora comiste?</Dialog.Title>
                    <Dialog.Description className="bqr-sheet-sub">Elige un atajo o una hora exacta.</Dialog.Description>
                    <div className="bqr-chips">
                      {[15, 30, 60, 120].map((x) => (
                        <button key={x} type="button" onClick={() => setSheet({ kind: 'meal', min: nowMin() - x, source: 'time' })}>Hace {duration(x)}</button>
                      ))}
                    </div>
                    <label className="bqr-field">
                      <input ref={inputRef} type="time" step={900} defaultValue={fmtTime(anchorFor(nowMin()))} aria-label="Hora exacta" />
                    </label>
                    <SheetButtons primary="Continuar" />
                  </form>
                )}
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </div>
    </div>
  );
}

function SheetButtons({ primary }: { primary: string }) {
  return (
    <div className="bqr-row">
      <Dialog.Close className="bqr-ghost">Cancelar</Dialog.Close>
      <button type="submit" className="bqr-primary">{primary}</button>
    </div>
  );
}

function Seg<T extends string>({ label, value, onChange, items }: { label: string; value: T; onChange: (v: T) => void; items: [T, string][] }) {
  return (
    <Tabs.Root value={value} onValueChange={(v) => onChange(v as T)}>
      <Tabs.List className="bqr-tabs" aria-label={label}>
        {items.map(([v, l]) => <Tabs.Tab key={v} value={v}>{l}</Tabs.Tab>)}
      </Tabs.List>
    </Tabs.Root>
  );
}

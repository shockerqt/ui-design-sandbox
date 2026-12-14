import { useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import type { Food } from './balance-plus/data';
import { fmt, WEEKDAY_NAMES } from './balance-plus/data';

export type WebEdit =
  | { kind: 'entry'; food: Food; hour: string; index: number }
  | { kind: 'food'; food?: Food }
  | { kind: 'copy' | 'move' };

export function WebAccess({ onLogin }: { onLogin: () => void }) {
  const [pending, setPending] = useState(false);
  return (
    <section className="bf-web-frame br-access">
      <div>
        <strong>Balance</strong>
        <h3>{pending ? 'Confirma tu cuenta' : 'Vuelve a tu diario'}</h3>
        <p>{pending ? 'Fabián · Cuenta de ejemplo' : 'Consulta tus comidas, tu biblioteca y tus tendencias en un solo lugar.'}</p>
        <button className="bps-primary" onClick={() => pending ? onLogin() : setPending(true)}>
          {pending ? 'Continuar como Fabián' : 'Iniciar sesión'}
        </button>
        {pending && <button className="bps-pill" onClick={() => setPending(false)}>Cancelar</button>}
        <small className="bps-k">Acceso simulado · Tus datos de ejemplo se conservan durante esta sesión.</small>
      </div>
    </section>
  );
}

const metrics = [['kcal', 'Energía (kcal)'], ['p', 'Proteína (g)'], ['c', 'Carbohidratos (g)'], ['f', 'Grasa (g)']] as const;

export function WebEditor({ edit, container, day, names, close, save, transfer, remove }: {
  edit: WebEdit;
  container: React.RefObject<HTMLDivElement | null>;
  day: number;
  names: string[];
  close: () => void;
  save: (food: Food, hour: string) => void;
  transfer: (target: number) => void;
  remove: () => void;
}) {
  const [quantity, setQuantity] = useState('1');
  const [confirm, setConfirm] = useState(false);
  const food = 'food' in edit ? edit.food : undefined;
  const title = edit.kind === 'entry' ? 'Editar registro' : edit.kind === 'food' ? food ? 'Editar alimento' : 'Nuevo alimento' : edit.kind === 'move' ? 'Mover registros' : 'Copiar registros';
  const factor = Number(quantity);
  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) close(); }}>
      <Dialog.Portal container={container}>
        <Dialog.Backdrop className="br-shade" />
        <Dialog.Popup className="br-dialog">
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>{food?.name ?? (edit.kind === 'food' ? 'Guarda los valores de una porción en tu biblioteca.' : 'Elige un día de esta semana. Se conservarán las horas.')}</Dialog.Description>
          <form onSubmit={event => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            if (edit.kind === 'entry') {
              const { portion, kcal, p, c, f } = edit.food;
              const scaled = (value: number) => Math.round(value * factor);
              save({ ...edit.food, portion: factor === 1 ? portion : `${fmt(factor)} × ${portion}`, kcal: scaled(kcal), p: scaled(p), c: scaled(c), f: scaled(f) }, String(data.get('hour')));
            } else if (edit.kind === 'food') {
              save({ name: String(data.get('name')).trim(), portion: String(data.get('portion')).trim(), kcal: Number(data.get('kcal')), p: Number(data.get('p')), c: Number(data.get('c')), f: Number(data.get('f')) }, '');
            } else transfer(Number(data.get('target')));
          }}>
            {edit.kind === 'entry' ? <>
              <div className="br-fields">
                <label>Hora<input name="hour" type="time" required defaultValue={edit.hour} /></label>
                <label>Porciones<input type="number" required min=".01" max="100" step=".01" value={quantity} onChange={event => setQuantity(event.target.value)} /></label>
              </div>
              <output className="bf-setting-row"><span>{edit.food.portion}</span><b>{fmt(Math.round(edit.food.kcal * factor))} kcal</b></output>
            </> : edit.kind === 'food' ? <>
              <label>Nombre<input name="name" defaultValue={food?.name} maxLength={60} required pattern=".*\S.*" onChange={event => {
                const key = event.target.value.trim().toLowerCase();
                event.target.setCustomValidity(names.some(name => name !== food?.name && name.toLowerCase() === key) ? 'Ya existe ese alimento.' : '');
              }} /></label>
              <label>Porción<input name="portion" defaultValue={food?.portion} placeholder="1 taza" maxLength={40} required pattern=".*\S.*" /></label>
              <div className="br-fields">
                {metrics.map(([key, label]) => <label key={key}>{label}<input name={key} type="number" min={0} max={9999} required defaultValue={food?.[key]} /></label>)}
              </div>
            </> : <label>Día de destino<select name="target">{WEEKDAY_NAMES.map((name, i) => day !== i + 9 && <option key={name} value={i + 9}>{name} {i + 9} de noviembre</option>)}</select></label>}
            <div className="br-actions">
              {food && <button type="button" className="bps-pill" onClick={() => confirm ? remove() : setConfirm(true)}>{confirm ? 'Confirmar eliminación' : 'Eliminar'}</button>}
              <Dialog.Close className="bps-pill" type="button">Cancelar</Dialog.Close>
              <button className="bps-primary" type="submit">{edit.kind === 'move' ? 'Mover' : edit.kind === 'copy' ? 'Copiar' : 'Guardar'}</button>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

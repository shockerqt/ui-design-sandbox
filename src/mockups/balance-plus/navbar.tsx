import type { HTMLAttributes, ReactNode, Ref } from 'react';
import type { PlusAction } from './gesture';
import './navbar.css';

/* Íconos de trazo 2 en caja 24, como el prototipo. Heredan currentColor. */
const SVG = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const ActionIcon = ({ id }: { id: PlusAction }) => (
  <svg aria-hidden="true" {...SVG}>
    {id === 'weight' && <><rect x="3.5" y="4" width="17" height="16" rx="4" /><path d="M8.5 10a4.6 4.6 0 0 1 7 0" /><path d="M12 10l1.4-1.8" /></>}
    {id === 'now' && <><path d="M7 3v18M4.5 3v5a2.5 2.5 0 0 0 5 0V3" /><path d="M18 21V3c-2.2 1.4-3 4-3 7.5h3" /></>}
    {id === 'time' && <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>}
  </svg>
);

export type NavTab = 'diary' | 'measures' | 'summary' | 'profile';

const TAB_ICONS: Record<NavTab, ReactNode> = {
  diary: <path d="M5 4h9a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4z" />,
  measures: <path d="M4 18l5-6 4 3 7-9" />,
  summary: <path d="M5 20V10M12 20V4M19 20v-7" />,
  profile: <><circle cx="12" cy="8" r="4" /><path d="M4 20c1.5-4 5-5 8-5s6.5 1 8 5" /></>,
};

export const TAB_LABELS: Record<NavTab, string> = { diary: 'Diario', measures: 'Mediciones', summary: 'Resumen', profile: 'Perfil' };

/* Diario legible para la forma float (UDS-036): hoja con renglones en vez del libro del prototipo. */
const DIARY_FLOAT = <><path d="M6 3.5h12a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z" /><path d="M9 8.5h6M9 12h6M9 15.5h3.5" /></>;

/**
 * proto: barra de 84 px del prototipo, hueco de 84 px para el + (UDS-034, variante B).
 * float: fila de 52 px centrada con etiquetas, píldora en la pestaña activa y zona segura con
 * indicador de inicio; el + flota 12 px sobre la línea (UDS-036, variante E).
 */
export type NavShape = 'proto' | 'float';

export function PlusNavBar({ current, labels, onTab, shape = 'proto' }: { current: NavTab; labels: boolean; onTab?: (tab: NavTab) => void; shape?: NavShape }) {
  /* proto conserva el marcado exacto de UDS-034 (SVG hijo directo); solo float envuelve el ícono para la píldora. */
  const tab = (id: NavTab) => (
    <button key={id} type="button" className="bpx-tab" aria-current={current === id ? 'page' : undefined} aria-label={labels ? undefined : TAB_LABELS[id]} onClick={() => onTab?.(id)}>
      {shape === 'float'
        ? <span aria-hidden="true" className="bpx-tab-ic"><svg aria-hidden="true" {...SVG}>{id === 'diary' ? DIARY_FLOAT : TAB_ICONS[id]}</svg></span>
        : <svg aria-hidden="true" {...SVG}>{TAB_ICONS[id]}</svg>}
      {labels && <span className="bpx-tab-label">{TAB_LABELS[id]}</span>}
    </button>
  );
  return (
    <nav aria-label="Secciones" className="bpx-tabbar" data-shape={shape === 'float' ? 'float' : undefined} data-labels={labels ? 'on' : 'off'}>
      {tab('diary')}
      {tab('measures')}
      <span aria-hidden="true" />
      {tab('summary')}
      {tab('profile')}
      {shape === 'float' && <span aria-hidden="true" className="bpx-home" />}
    </nav>
  );
}

export type PlusVisual = 'idle' | 'x' | 'cancel';

type PlusButtonProps = Omit<HTMLAttributes<HTMLButtonElement>, 'children'> & {
  visual: PlusVisual;
  pressed?: boolean;
  magic?: PlusAction | null;
  buttonRef?: Ref<HTMLButtonElement>;
};

/** Botón + de 64 px que sobresale de la barra; rota a × con el menú y se vuelve rojo al cancelar. */
export function PlusButton({ visual, pressed, magic, buttonRef, className, ...rest }: PlusButtonProps) {
  const cls = ['bpx-fab', pressed ? 'is-down' : '', visual !== 'idle' ? 'is-x' : '', visual === 'cancel' ? 'is-cancel' : '', magic ? 'is-magic' : '', className ?? '']
    .filter(Boolean)
    .join(' ');
  return (
    <button ref={buttonRef} type="button" className={cls} {...rest}>
      <span aria-hidden="true" className="bpx-plus" />
      <span aria-hidden="true" className="bpx-magic-ic">{magic && <ActionIcon id={magic} />}</span>
    </button>
  );
}

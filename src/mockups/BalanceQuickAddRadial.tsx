/*
 * UDS-035 · Botón + gestual de Balance. Se sirve el HTML original de Fabián
 * (docs/balance-quick-add-radial/boton-gestual.html) con cambios mínimos en
 * public/balance-boton-gestual.html: toque = comida ahora, radial con peso y otra hora,
 * dial acelerado por distancia y acotado a hoy. El port a React de UDS-034 se descartó
 * porque se sentía peor que el original.
 */
const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
export const QUICK_ADD_SRC = `${base}balance-boton-gestual.html`;

export function BalanceQuickAddRadial() {
  return (
    <iframe
      title="Balance · botón + gestual"
      src={QUICK_ADD_SRC}
      allow="vibrate"
      style={{ display: 'block', width: '100%', height: 'calc(100vh - 48px)', border: 0, background: '#E7EAEE' }}
    />
  );
}

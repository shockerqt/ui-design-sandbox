# Balance · Botón + gestual

UDS-034. `/m/balance-quick-add-radial` porta a React el prototipo
`docs/balance-quick-add-radial/boton-gestual.html` y su guía `DESIGN.md` (copias exactas,
sha256 `4bff6d97…86f4bb9` y `dcfe85ab…656d7dc`). Ante diferencias manda el HTML.
Es la referencia para reemplazar `QuickAddDock` en Balance
(`apps/mobile/src/components/meal/quick-add-dock.tsx`, `apps/mobile/src/lib/quick-add-gesture.ts`).

## Código

- `src/mockups/balance-plus/gesture.ts`: constantes y funciones puras (probadas en
  `scripts/balance-wireframes-contracts.test.tsx`).
- `usePlusGesture.ts`: un solo pointer capturado por el + (mouse y touch).
- `RadialLayer.tsx`: scrim, opciones, dial SVG y lectura de hora.
- `navbar.tsx`: `PlusNavBar` y `PlusButton`, compartidos con `/m/balance-navbar-study`.
- Hojas: Base UI `Dialog` con `Portal container` en el teléfono y `modal="trap-focus"`.

Controles del mockup: estilo B (prototipo) o C (tokens de Balance), tema, colores de acción y
Menú/Mágico.

## Comportamiento

| Paso | Regla |
| --- | --- |
| Toque | Menú radial con las tres opciones; el + rota 45° a ×. Scrim negro 50 %. Foco en Peso. |
| Entrar al gesto | Mantener 220 ms, o mover más de 10 px. |
| Opciones | Comida ahora 150°, Peso 90°, Otra hora 30°; círculos de 58 a 112 px del centro. |
| Selección | Zona muerta 42 px; gana la opción más cercana con diferencia estricta menor a 32°. Ángulos sin envolver: los límites reales son 60° y 120° entre opciones, −2° y 182° en los bordes. |
| Dial | Con «Otra hora» seleccionada y distancia mayor a 98 px (R − 14). Semicírculo r = 112, scrim 78 %. |
| Hora del dial | `anchor = floor(ahora / 15) · 15`; `valor = anchor + round(−(ángulo − ángulo de entrada) / 15) · 15`. A la izquierda más temprano. Bajo el + el ángulo se pega al borde de su lado. |
| Autoavance | Ángulo mayor a 166° o menor a 14°: ±15 min cada 170 ms. |
| Cancelar | Solo en el dial: a menos de 46 px del centro, + rojo y scrim rojizo; soltar no registra. En el radial, volver a la zona muerta solo quita la selección. |
| Soltar | Radial: abre la hoja de la opción. Dial: abre la hoja de comida con esa hora. |

Háptica (`navigator.vibrate`, ms): entrar al gesto 10, entrar a una opción 8, entrar al dial
14, cada 15 min 5, hora en punto 12, cancelar 22.

Modo Mágico: el toque ejecuta la acción predicha (peso antes de las 12 si no hay peso hoy;
comida en 7–10, 12–15 y 19–22; si no, otra hora). El + muestra su ícono y su `aria-label`
pasa a «Toque: acción. Mantén para más opciones». El gesto sigue disponible.

## Hojas

- Peso: campo kg prellenado con el último peso (72,4 si no hay).
- Comida: día, hora y tiempo relativo; campo «¿Qué comiste?».
- Otra hora (desde el menú): chips Hace 15 min / 30 min / 1 h / 2 h y hora exacta en pasos de 15.
- Botones «Cancelar» y primario. Guardar agrega al historial con un destello.

Diferencia con el HTML: el historial pinta cada registro con el color e ícono de la acción
de origen (peso, comida ahora, otra hora), siguiendo el principio de `DESIGN.md` de que cada
acción repite su color en el historial. El HTML pinta toda comida con el color de «ahora».

## Accesibilidad

El menú por toque es la vía accesible; el gesto es un atajo. Foco visible en el + y las
opciones, Escape cierra el menú, y con `prefers-reduced-motion` no hay rotación, escala ni
deslizamiento de hojas.

## Decisión BAL-095

BAL-095 pide que el toque registre comida «ahora» sin menú. El mockup usa por defecto
Menú, como el prototipo, y deja Mágico conmutable. La recomendación es adoptar Menú y
actualizar BAL-095 en una tarea aparte del repo `balance`; no se cambia desde UDS-034.

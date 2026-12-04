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

Controles del mockup: estilo B (prototipo) o C (tokens de Balance), tema y colores de acción.

UDS-035 (revisión de Fabián): el toque registra comida ahora y el radial ya no repite esa
opción. Peso es secundario. Se eliminaron el selector Menú/Mágico y la predicción.

## Comportamiento

| Paso | Regla |
| --- | --- |
| Toque | Abre «Registrar comida» con la hora actual. Teclado: Enter o Espacio. |
| Entrar al gesto | Mantener 220 ms, o mover más de 10 px. |
| Opciones | Peso 135° (↖) y Comida a otra hora 45° (↗); círculos de 58 a 112 px del centro. El + rota 45° a ×. |
| Selección | Zona muerta 42 px desde el centro del +; gana la opción más cercana con diferencia estricta menor a 45°. Peso cubre (90°, 180°) y Otra hora (0°, 90°); 90° exacto y los bordes no seleccionan. |
| Menú | Mantener y soltar sin salir de la zona muerta (distancia máxima al centro del + ≤ 42 px) deja abiertas las dos opciones para tocarlas, con scrim 50 % y foco en Peso. Teclado: Flecha arriba. Si el dedo salió y volvió sin elegir, se cancela. |
| Dial | Con «Otra hora» seleccionada y distancia mayor a 98 px (R − 14). Semicírculo r = 112, scrim 78 %. |
| Hora del dial | Al entrar, la escala se ancla en `floor(ahora / 15) · 15` y el ángulo de entrada. La hora t está en `origen + (minutos de origen − t) / minutos por grado`. A la izquierda más temprano. Bajo el + el ángulo se pega al borde de su lado. |
| Autoavance | Ángulo mayor a 166° o menor a 14°: ±15 min cada 170 ms. |
| Velocidad (UDS-035) | El dial es una escala anclada: la perilla sigue al dedo y la hora bajo ella se redondea al paso. Tres zonas según la distancia al centro del +: hasta 150 px 1 min/° y paso 15; hasta 230 px 2 min/° y paso 30; más lejos 4 min/° y paso 1 h, con histéresis de 12 px. Al cambiar de zona la escala se re-ancla en la perilla, así la hora no salta. En el borde el autoavance sube de 15 a 30 min por tick a los 600 ms y a 60 min a los 1,5 s. La lectura muestra el paso y tres barras de velocidad. |
| Solo hoy | El rango va de 00:00 a 23:45. En el tope la perilla se detiene en una marca fija («Inicio/Fin del día»), vibra y el autoavance para; al girar de vuelta la hora retrocede de inmediato. |
| Cancelar | Solo en el dial: a menos de 46 px del centro, + rojo y scrim rojizo; soltar no registra. En el radial, volver a la zona muerta solo quita la selección. |
| Soltar | Radial: abre la hoja de la opción. Dial: abre la hoja de comida con esa hora. |

Háptica (`navigator.vibrate`, ms): entrar al gesto 10, entrar a una opción 8, entrar al dial
14, cada 15 min 5, hora en punto 12, cancelar 22.

`aria-label` del +: «Registrar comida ahora. Mantén para peso u otra hora». Hint inicial:
«Toca para comida · mantén para más».

## Hojas

- Peso: campo kg prellenado con el último peso (72,4 si no hay).
- Comida: día, hora y tiempo relativo; campo «¿Qué comiste?».
- Otra hora (desde el menú): chips Hace 15 min / 30 min / 1 h / 2 h y hora exacta en pasos de 15.
- Botones «Cancelar» y primario. Guardar agrega al historial con un destello.

Diferencia con el HTML: el historial pinta cada registro con el color e ícono de la acción
de origen (peso, comida ahora, otra hora), siguiendo el principio de `DESIGN.md` de que cada
acción repite su color en el historial. El HTML pinta toda comida con el color de «ahora».

## Accesibilidad

El toque y Enter registran comida; mantener y soltar, o Flecha arriba, abren el menú de peso y otra hora, que es la vía accesible sin arrastrar; el arrastre es un atajo. Foco visible en el + y las
opciones, Escape cierra el menú, y con `prefers-reduced-motion` no hay rotación, escala ni
deslizamiento de hojas.

## Decisión BAL-095

Fabián eligió el toque = comida ahora (UDS-035), que es lo que pide BAL-095. No hace falta
actualizar BAL-095; la implementación en `balance` toma este comportamiento.

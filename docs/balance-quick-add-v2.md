# Balance · Botón + v2

UDS-037. `/m/balance-quick-add-v2` itera el gesto de UDS-034 con las decisiones de Fabián del 2026-12-04, y
compara dos versiones del dial lado a lado. La lógica de UDS-034 (`gesture.ts`, `usePlusGesture.ts` y
`RadialLayer.tsx`) no se toca: el v2 vive en `balance-plus/dial2.ts`, `usePlusGestureV2.ts` y `RadialLayerV2.tsx`.

## Comportamiento

| Gesto | Resultado |
| --- | --- |
| Tocar (soltar antes de 220 ms) | Comida a la hora actual. Sin menú: es lo que pide BAL-095. |
| Mantener 220 ms y soltar sin mover | Menú con Peso y Comida a otra hora. Es la vía accesible; «otra hora» abre una hoja con un selector de hora (00:00 a 23:45). |
| Teclado | Enter o Espacio = comida ahora. Flecha arriba = menú. Escape cierra. |
| Mantener y deslizar ↑ (90°) | Peso. |
| Mantener y deslizar ↗ (30°) y seguir | Dial. «Comida ahora» ya no está en el abanico porque es el toque. |
| Volver a menos de 46 px del + | Cancela. |

## Dial del día

- **Topes**: 00:00 a 23:45 de hoy, incluidas horas futuras. Al llegar a un tope, el indicador se detiene, se
  dibuja un muro y la zona fuera del día se oscurece. Hay una vibración de 30 ms y el avance automático se apaga
  hacia ese lado.
- **Anillo fino** (r 112): 15 min por cada 15°. Arranca en la hora actual, redondeada a 15 min.
- **Anillo exterior** (r 178): se activa al alejar el dedo a más de 153 px y se suelta a menos de 137 px. Esa
  histéresis evita que parpadee en la frontera. Cambiar de anillo no hace saltar el valor, salvo en Absoluto,
  donde el anillo exterior fija la hora.
  - **Anillos**: 1 h por cada 15°, conservando los minutos (08:15 → 09:15 → 10:15).
  - **Absoluto**: 180° = 00:00, 90° = 12:00 y 0° = 23:45, en pasos de 15. Cada posición es siempre la misma
    hora, así que se puede memorizar.
- **Imanes** (solo en el anillo fino): las horas de las comidas ya registradas hoy, más los horarios habituales
  08:00, 13:30 y 20:00. A ±12 min de un imán, el valor se pega a él con una vibración de 12 ms y el punto se
  ilumina.
- **Avance del borde** (a menos de 14° de un borde, cada 170 ms): 15 min durante el primer segundo, 30 min
  hasta los 2 s y luego 1 h. En el anillo de horas avanza siempre de a 1 h. En Absoluto no aplica al anillo
  exterior, porque ahí el borde ya es el tope del día.

## Ejemplo

Son las 22:00 y se registra el desayuno de las 08:15. En Anillos: mantener, deslizar ↗, alejar el dedo,
girar a la izquierda 14 marcas (08:00), volver al anillo fino y girar una marca a la derecha. En Absoluto:
mantener, deslizar ↗, alejar el dedo hasta el ángulo de las 8 (unos 120°), volver al anillo fino y ajustar.

## Pendiente de decidir

Anillos o Absoluto, tras probarlos en el celular. Luego, la adopción en Balance va en una tarea del repo
`balance`, junto con BAL-095.

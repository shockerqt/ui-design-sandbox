# Guía de diseño: app de registro de peso y comidas

Referencia visual e interactiva: `design/boton-gestual.html` (abrir en el navegador o en el celular).
Esta guía resume lo que hay que replicar. Si hay diferencias, manda el HTML.

## Principios

- App clara y silenciosa; el único elemento con peso visual fuerte es el botón + central.
- El + es del color opuesto al fondo: negro sobre app clara, blanco sobre app oscura.
- Cada acción tiene un color propio que se repite en el menú, el gesto y los íconos del historial.
- Los gestos son atajos; todo debe poder hacerse también con toques.
- Textos en español, en minúscula inicial (sentence case), verbos claros: "Guardar peso", "Guardar comida".

## Tokens

| Token      | Claro     | Oscuro    | Uso                                  |
|------------|-----------|-----------|--------------------------------------|
| app        | #FFFFFF   | #15171B   | Fondo de la app y de las hojas       |
| app-ink    | #16181D   | #F1F2F4   | Texto principal                      |
| muted      | #6B7280   | #9AA1AC   | Texto secundario, íconos inactivos   |
| card       | #F5F6F8   | #1D2025   | Tarjetas, campos, controles          |
| line       | #ECEEF1   | #25282E   | Separadores                          |
| fab        | #000000   | #FFFFFF   | Botón + y botón primario             |
| fab-ink    | #FFFFFF   | #000000   | Contenido sobre fab                  |
| weight     | #5B6CFF   | igual     | Acción peso                          |
| now        | #E8971A   | igual     | Acción comida ahora / comidas        |
| time       | #17A673   | igual     | Acción comida a otra hora            |
| cancel     | #E5484D   | igual     | Estado cancelar del gesto            |

Scrim sobre la app: negro al 50 % (menú), 78 % (dial), rojizo al cancelar.

## Tipografía

- Familia única: Figtree (Google Fonts), pesos 400 a 800.
- Título de pantalla: 34, peso 800, tracking -2 %.
- Números destacados (estadísticas): 24, peso 800, cifras tabulares.
- Hora del dial: 64, peso 800, cifras tabulares.
- Cuerpo: 15; secundario: 13.5 a 14.5.

## Forma y espaciado

- Margen lateral de pantalla: 22.
- Radios: tarjetas 18, campos y botones 16, hojas 26 arriba, íconos del historial 12, chips y controles segmentados en píldora.
- Botón +: 64 de diámetro, centrado sobre la barra inferior (84 de alto), sombra 0 8 22 al 28 %.
- Opciones del gesto: círculos de 58, a 112 del centro del +.

## Botón + (comportamiento)

- Toque: abre menú radial con las tres opciones (el + rota 45° y se vuelve ×).
- Mantener 220 ms o arrastrar más de 10 px: modo gesto.
  - Arriba (90°): registrar peso.
  - Arriba izquierda (150°): comida ahora.
  - Arriba derecha (30°): comida a otra hora.
  - Tolerancia ±32°, zona muerta de 42 px alrededor del +.
- Al pasar de ~100 px sobre "comida a otra hora" se abre el dial:
  - Semicírculo de radio 112 centrado en el +.
  - Girar a la izquierda = más temprano, a la derecha = más tarde; 1° = 1 minuto, saltos de 15 min.
  - A menos de 14° de cada borde la hora avanza sola cada 170 ms.
  - Hora grande arriba, con texto relativo ("hace 45 min", "ayer").
  - Volver a menos de 46 px del + = cancelar (+ en rojo).
- Háptica: suave al entrar a cada opción y en cada marca de 15 min, más fuerte en horas en punto y al cancelar.
- Modo mágico (opcional): el toque ejecuta la acción más probable según la hora y lo registrado hoy; el ícono del + muestra esa acción. El gesto sigue disponible.

## Hojas inferiores

- Peso: campo numérico con "kg", prellenado con el último peso.
- Comida: subtítulo con día, hora y tiempo relativo; campo "¿Qué comiste?".
- Comida a otra hora (desde menú): chips "Hace 15 min / 30 min / 1 h / 2 h" y selector de hora exacta.
- Botones: "Cancelar" (card) y acción primaria (fab).

## Accesibilidad

- El menú por toque es la vía accesible; el gesto es un atajo.
- Foco visible, respetar reducción de movimiento, etiquetas para lector de pantalla en el +.

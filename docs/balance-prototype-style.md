# Balance · Estética del prototipo

UDS-036. `/m/balance-prototype-style` muestra Diario, Resumen y Agregar de Balance con el sistema visual del
prototipo del botón + (`docs/balance-quick-add-radial/DESIGN.md` y `boton-gestual.html`). Hay dos franjas, una
clara y una oscura, con los tres teléfonos cada una. Los datos son los de `balance-plus/data.ts`, los mismos del
estudio de navbar.

## Por qué un mockup aparte

En UDS-034 se injertó solo la barra del prototipo bajo el contenido UDS-018, y no se vio como el prototipo. Lo
que gustó está en la pantalla completa: Figtree, fondo blanco liso, título grande, tarjetas sin borde y aire. Este
mockup prueba esa estética en las pantallas reales de Balance.

## Tokens

Cada franja es un `.bpx` con `data-style="proto"`. Todo color sale de `--x-*` en `balance-plus/theme.css`, que
copia la tabla de `DESIGN.md`:

| Uso | Token | Claro / oscuro |
| --- | --- | --- |
| Pantalla, barra, pie | `--x-app` / `--x-bar` | `#FFFFFF` / `#15171B` |
| Texto | `--x-ink` | `#16181D` / `#F1F2F4` |
| Secundario, ejes | `--x-muted` | `#6B7280` / `#9AA1AC` |
| Tarjetas, campos, píldoras | `--x-card` | `#F5F6F8` / `#1D2025` |
| Separadores y riel de medidores | `--x-line` | `#ECEEF1` / `#25282E` |
| +, día elegido, chip activo, primario | `--x-fab` / `--x-fab-ink` | negro y blanco, invertidos en oscuro |
| Macros | `--x-protein` `--x-carbs` `--x-fat` | tonos UDS-018 de cada tema |

`DESIGN.md` no define un riel para medidores: se usa `line`. El fondo exterior al teléfono es el `--page` del
prototipo (`#E7EAEE` / `#0D0F12`).

## Reglas aplicadas

- Figtree única. Título 34/800 con tracking −2 %, cifras destacadas 40 y 24 en 800 tabulares, cuerpo 15 y
  secundario 13–14,5.
- Margen lateral de 22, tarjetas `card` sin borde con radio 18, campos con radio 16, controles en píldora.
- El registro de comidas sigue el `#log` del prototipo: filas separadas por `line`, sin cajas.
- El color queda para los macros. La tendencia de peso va en tinta, no en azul de proteína, y las acciones del +
  son neutras por defecto. «Propios» muestra la paleta del prototipo para compararla.
- Agregar oculta la barra y usa un pie con el botón primario, como una hoja.

## Barra y botón +

Las dos barras usan `PlusNavBar shape="float"`: una fila de 52 px con etiquetas, una píldora en la pestaña activa
y una zona segura de 28 px con indicador de inicio.

- **E · + flotante** (por defecto): círculo de 60 que sobresale 12 px, con un halo de 6 px del color de la barra
  que recorta la línea superior.
- **D · + integrado**: rectángulo de 60 × 52 con radio 18, en la fila.

El gesto es el de UDS-034, sin cambios: el toque abre el menú, mantener abre el radial y «otra hora» abre el dial.
«Comida ahora» abre Agregar; peso y el dial muestran un aviso con la hora elegida.

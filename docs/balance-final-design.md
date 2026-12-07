# Balance · Diseño Final Consolidado (Móvil + Web)

**Tarea canónica:** `UDS-038`
**Mockup interactivo:** `/m/balance-final` (`src/mockups/BalanceFinal.tsx`)
**Fecha de consolidación:** 2026-12-07

Este documento consolida las decisiones finales aprobadas sobre las exploraciones previas (`UDS-033`, `UDS-034`, `UDS-036` y `UDS-037`) como fuente de verdad de diseño para los tickets de implementación en `balance`.

## 1. Decisiones cerradas

1. **Estética unificada (Móvil + Web):** Estética del prototipo (`UDS-036`) — tipografía **Figtree** única, fondo plano claro/oscuro, tarjetas sin borde, separadores finos, botones primarios y `+` invertidos, acciones neutras y color reservado exclusivamente para macros (`UDS-018`) y cancelación de gesto.
2. **Navbar móvil:** **Variante E · Flotante corregida** (`PlusNavBar shape="float"` con etiquetas).
3. **Botón `+` móvil y gesto radial:** **Quick-Add v2** (`UDS-037`) en modo **Anillos** (exterior relativo `±1 h` por cada `15°`, conservando minutos) + etiqueta de día (`Hoy`, `Ayer`, `Mañana` o fecha) en la lectura central del dial (requerimiento de `BAL-095`).
4. **Web:** Paridad móvil (`BAL-111`/`BAL-114`: Diario + panel Registrar, Biblioteca, Resumen, Configuración) migrada a los mismos tokens del prototipo, incorporando en Resumen el **veredicto** y los **deltas rápidos de tendencia de peso (`3d`, `7d`, `30d`)** de `UDS-033`.

## 2. Sistema de tokens (Móvil y Web)

Fuente compartida en `src/mockups/balance-plus/theme.css` (`.bpx[data-style="proto"][data-actions="neutral"]`). Mapear a `apps/mobile/src/theme/tokens.ts` y `apps/dashboard/src/styles/tokens.css`:

| Uso | Token | Claro | Oscuro |
| --- | --- | --- | --- |
| Fondo de pantalla, barra y pie | `app` / `bar` | `#FFFFFF` | `#15171B` |
| Texto principal y tendencia de peso | `ink` | `#16181D` | `#F1F2F4` |
| Texto secundario y ejes | `muted` | `#6B7280` | `#9AA1AC` |
| Tarjetas sin borde, campos, píldoras | `card` | `#F5F6F8` | `#1D2025` |
| Separadores y riel de medidores | `line` | `#ECEEF1` | `#25282E` |
| Botón primario, `+`, día elegido, chip activo | `fab` / `fabInk` | `#000000` / `#FFFFFF` | `#FFFFFF` / `#000000` |
| Cancelar gesto | `cancel` | `#E5484D` | `#E5484D` |
| Foco accesible | `focus` | `#5B6CFF` | `#5B6CFF` |
| Proteína | `protein` | `#2F5BEA` | `#7DA0FF` |
| Carbohidratos | `carbs` | `#B97A00` | `#E3AC3A` |
| Grasa | `fat` | `#C2336B` | `#F27AA6` |

### Reglas tipográficas y de superficie
- **Familia única:** `Figtree` (`400`–`800`).
- **Títulos:** `34px / 800`, tracking `-0.02em` en móvil (`30px / 800` en web).
- **Cifras destacadas:** `40px` y `24px` en `800` con `tabular-nums`.
- **Superficies:** tarjetas `card` sin borde (`border-radius: 18px`), campos (`16px`), controles segmentados y chips en píldora (`999px`), filas del diario separadas únicamente por `1px solid line`.
- **Color con significado:** las acciones del `+` y la línea de tendencia de peso van en `ink` neutro; nunca reutilizar azul/ámbar/rosa fuera de macros.

## 3. Móvil · Navbar E y Botón `+` v2 (Anillos)

### Navbar E · Flotante corregida
- Fila de pestañas de `52px` con etiquetas visibles (`Diario`, `Mediciones`, `+`, `Resumen`, `Perfil`), píldora `card` en la pestaña activa, zona segura inferior (`28px`).
- Botón `+` circular de `60px` sobresaliendo `12px` sobre la barra, con halo de `6px` en color `bar` que recorta limpiamente la línea superior.

### Gesto Quick-Add v2 (modo Anillos)
| Gesto | Resultado |
| --- | --- |
| Tocar y soltar (`< 220 ms`) | Abre **Agregar** directo para el día visible a la hora actual. Sin menú. |
| Mantener `220 ms` y soltar sin mover | Abre menú accesible con **Peso** y **Comida a otra hora** (hoja con selector `00:00–23:45`). |
| Mantener y deslizar `↑` (`90°`) | Registrar peso en el día seleccionado. |
| Mantener y deslizar `↗` (`30°`) y seguir | Abre el **dial de 2 anillos** acotado al día (`00:00–23:45`): anillo interior (`r 112`, `15 min / 15°`) con imanes (comidas del día + `08:00`, `13:30`, `20:00`, `±12 min`) y anillo exterior (`r 178`, `1 h / 15°` conservando minutos, histéresis `>153 px` / `<137 px`). Avance automático en bordes (`15m → 30m → 1h`). |
| Lectura central del dial | Muestra hora elegida, **etiqueta de fecha + relativo** (ej. `Hoy · hace 2 h`, `Ayer · 08:30`, `Mañana · ...`) y pista contextual. |
| Volver a `< 46 px` del `+` | Cancela sin registrar. |

## 4. Web · Paridad móvil + Analíticas de Resumen

- Mantiene la estructura de `BAL-111`/`BAL-114` (`Diario + panel Registrar`, `Biblioteca`, `Resumen`, `Configuración` con sidebar izquierda + indicador de sync).
- Reemplaza los tokens heredados (`Inter` + `Bricolage Grotesque` + fondo cálido/bordes) por el sistema unificado de la sección 2.
- En **Resumen**, añade la franja de **veredicto del periodo** y los **deltas rápidos de tendencia de peso (`3 días`, `7 días`, `30 días`)** provenientes de `UDS-033`.

## 5. Alineamiento con tickets de `balance`

- **`BAL-095` (actualizado):** implementa **Navbar E** + **Botón `+` v2 en modo Anillos** con lectura central de fecha en `apps/mobile`.
- **Ticket de estética móvil (nuevo en `Backlog`):** migra `apps/mobile/src/theme/` y pantallas principales a los tokens finales de la sección 2 (`Figtree`, fondo plano, tarjetas sin borde, acciones neutras).
- **Ticket de estética web + resumen (nuevo en `Backlog`, tras `BAL-112`):** migra `apps/dashboard` a los tokens finales de la sección 2 e incorpora veredicto + deltas `3d/7d/30d` en Resumen.

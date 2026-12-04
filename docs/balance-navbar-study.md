# Balance · Estudio de navbar

UDS-034. `/m/balance-navbar-study` muestra tres teléfonos con el mismo Diario, Resumen y
Agregar de UDS-018 (`/m/balance-clean-redesign`). Solo cambia la barra inferior:

- **A · Actual**: `.bcr-tabbar` de UDS-018, con etiquetas y el + integrado (60 × 52, radio 18).
- **B · Prototipo**: la navbar exacta de `docs/balance-quick-add-radial/boton-gestual.html`.
- **C · Adaptada**: forma y medidas de B con los tokens `--b-*` de Balance.

El contenido de los tres usa las clases `bcr-*` de `BalanceCleanRedesign.css` sin modificarlas.
Los controles cambian a la vez pantalla, tema, etiquetas (B y C) y colores de acción.
En B y C el toque del + abre el menú radial; «Comida ahora» lleva a Agregar y las otras
acciones solo avisan. El gesto completo está en `/m/balance-quick-add-radial`.

Los tres teléfonos usan el marco de 390 × 844 de UDS-018 para comparar justo; el prototipo
mide 390 × 780 y conserva ese tamaño en `/m/balance-quick-add-radial`.

## Navbar del prototipo (B)

| Elemento | Valor |
| --- | --- |
| Barra | 84 px, `border-top` 1 px `line`, grid `1fr 1fr 84px 1fr 1fr`, `padding-top` 16 |
| Íconos | 24 px, trazo 2; inactivo `muted`, activo `app-ink` |
| Botón + | 64 px, `bottom` 44, sombra `0 8px 22px` al 28 %, `scale(.92)` al presionar, rota 45° a × |
| Tipografía | Figtree 400–800; título 34/800, tracking −2 % |
| Pestañas | Diario / Mediciones / + / Resumen / Perfil (nombres de la app vigente; el issue decía «Alimentos») |

## Tokens `--x-*` (`src/mockups/balance-plus/theme.css`)

| `--x-*` | B · proto claro / oscuro | C · balance claro / oscuro |
| --- | --- | --- |
| `app` (pantalla) | `#FFFFFF` / `#15171B` | `--b-ground` `#F7F7F5` / `#101113` |
| `bar` (barra, hojas) | `#FFFFFF` / `#15171B` | `--b-surface` `#FFFFFF` / `#1A1C20` |
| `ink` | `#16181D` / `#F1F2F4` | `--b-ink` `#16181D` / `#ECEDEA` |
| `muted` | `#6B7280` / `#9AA1AC` | `--b-ink-2` `#5A606B` / `#A3A8B1` |
| `card` | `#F5F6F8` / `#1D2025` | `--b-track` `#ECEDE9` / `#2A2D33` |
| `line` | `#ECEEF1` / `#25282E` | `--b-line` `#E4E5E1` / `#2A2D33` |
| `fab` / `fab-ink` | negro/blanco · blanco/negro | `--b-ink` / `--b-on-ink` |
| `font` | Figtree | Inter; títulos y números Bricolage Grotesque |
| `cancel` | `#E5484D` | `#E5484D` |

C pone la barra en `--b-surface` y no en `app`, igual que `.bcr-tabbar`: así la barra se
separa del fondo `--b-ground`, que en B no hace falta porque fondo y barra son blancos.

Colores fuera de UDS-018 y por qué se conservan:

- `cancel` `#E5484D`: estado transitorio del gesto (el + y el scrim al cancelar). UDS-018 no
  define un color de error; se mantiene el del prototipo hasta que Balance tenga uno.
- Paleta `own` (peso `#5B6CFF`, comida `#E8971A`, otra hora `#17A673`): se muestra para
  evaluarla, no como propuesta para C.

## Colores de acción

| Paleta | Peso | Comida ahora | Otra hora |
| --- | --- | --- | --- |
| Propios (`own`, defecto de B) | `#5B6CFF` | `#E8971A` | `#17A673` |
| Macros | `--b-protein` | `--b-carbs` | `--b-fat` |
| Neutros (defecto de C) | `--b-ink` | `--b-ink` | `--b-ink` |

En Balance el azul y el ámbar siempre significan proteína y carbohidratos. Los propios del
prototipo son casi esos mismos tonos y la paleta «Macros» hace explícito el choque: un ícono
de peso azul se lee como proteína. Por eso C usa acciones neutras, distinguidas por ícono y
etiqueta, que es lo que ya hace el resto de Balance (el color no representa acciones).

## Recomendación del agente (pendiente de decisión de Fabián)

- **Variante C**: conserva la forma que gustó (barra de 84, íconos limpios, + de 64 que
  sobresale y rota) sin romper la tipografía ni el fondo de Balance.
- **Sin etiquetas**, como el prototipo, si las cinco pestañas siguen siendo reconocibles por
  ícono; cada pestaña tiene `aria-label`. Activar etiquetas si en uso real cuesta distinguir
  Mediciones de Resumen.
- **Acciones neutras**, para no reutilizar los colores de macros.

## Tokens propuestos para `apps/mobile/src/theme/tokens.ts`

Si gana C no hacen falta colores nuevos: `tabBar.height = 84`, `tabBar.iconSize = 24`,
`fab.size = 64`, `fab.offsetBottom = 44`, `fab.shadow = { y: 8, blur: 22, opacity: 0.28 }`,
`fab.background = ink`, `fab.foreground = onInk`, `gesture.cancel = '#E5484D'`.
Si gana B, además `background = '#FFFFFF' / '#15171B'` y la familia Figtree.

## UDS-036 · Variantes D y E

Al revisar B y C en el estudio, no convencieron. Diagnóstico:

- La estética del prototipo está en toda la pantalla, no en la barra. Ver `docs/balance-prototype-style.md` y
  `/m/balance-prototype-style`.
- La barra mide 84 px y los íconos van arriba (`padding-top` 16), así que quedan unos 44 px vacíos debajo.
- El centro del + queda unos 20 px sobre la fila de íconos y el `border-top` lo cruza por detrás.
- El círculo que sobresale no comparte el lenguaje de rectángulos redondeados de Balance.
- La pestaña activa solo se distingue por color, y el ícono de Diario del prototipo se lee como un rectángulo
  vacío.

| Variante | Barra | Botón + |
| --- | --- | --- |
| **D · Híbrida** | `.bcr-tabbar` de A, sin cambios | `PlusButton` con `is-inline`: 60 × 52, radio 18, en la fila. Abre el menú radial. |
| **E · Flotante corregida** | `PlusNavBar shape="float"`: fila de 52 px con etiquetas, píldora `card` en la activa, zona segura de 28 px con indicador de inicio | `PlusButton` con `is-float`: círculo de 60 que sobresale 12 px, halo de 6 px del color de la barra que recorta la línea |

`shape="proto"` es el valor por defecto y conserva el marcado de B y C de UDS-034. E siempre lleva etiquetas.
Con los tokens de Balance (`--x-app` ≠ `--x-bar`), el halo de E se ve también sobre el contenido: es el recorte
buscado.

### Recomendación del agente (pendiente de decisión de Fabián)

- Si Balance mantiene su estética UDS-018: **D**. El gesto no necesita que el + sobresalga, y D no agrega ninguna
  forma nueva.
- Si se adopta la estética del prototipo: **E**, que es la que se ve en `/m/balance-prototype-style`.

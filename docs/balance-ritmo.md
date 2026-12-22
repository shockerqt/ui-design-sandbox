# Balance · Ritmo

Auditoría de código y propuesta visual del 14 de diciembre de 2026. Se revisó [Balance en de95732](https://github.com/shockerqt/balance/tree/de95732a2af4c08a98accfccbe7d047b525a68b7/apps) en la rama remota principal. El prototipo de UDS se abre en `/m/balance-ritmo`. La referencia aprobada sigue en `/m/balance-final`.

## Qué cambia

La revisión del 18 de diciembre conserva la cabecera compacta de Balance. En móvil las kcal disponibles acompañan a la fecha. El consumo y la meta comparten una fila con P, C y G. Al desactivar los macros, la barra de energía ocupa todo el ancho. En web el consumo sigue siendo la cifra principal y a su derecha aparece el saldo.

Los horarios siguen el flujo de la lista sin fondos adicionales. Los subtotales van junto a la hora. En las demás pantallas, divisores finos separan secciones y los campos mantienen un fondo tenue. La navegación principal reúne Diario, Mediciones, Agregar, Resumen y Perfil. Biblioteca sigue accesible desde Perfil en móvil y desde la barra lateral en web.

## Inventario móvil

Las rutas se expresan respecto de `apps/mobile/src/app` y omiten la extensión TSX. La columna de revisión describe criterios para el diseño y su futura implementación. Los ejemplos son locales y los estados de datos se simulan.

| Entrada de Balance | Hallazgo | Tratamiento y casos a revisar |
| --- | --- | --- |
| index, login | El arranque depende de la sesión. | Acceso con cuenta, invitado y cuenta recordada. Mantener visible la alternativa ante un fallo. |
| auth-callback, auth-callback/daily, auth-callback/dev, logout-callback | El destino técnico cambia según el entorno. | Compartir espera, recuperación y salida. No replicar el proveedor externo ni mostrar tokens. |
| (tabs)/index.android, (tabs)/logs | Android redirige al diario. La ruta genérica de registros conserva otra implementación. | Un único diario con semana, presupuesto, lista, día vacío y día futuro. Diferenciar un dato desconocido de cero. |
| (tabs)/index, Resumen Android | La portada genérica también presenta estadísticas. | Compartir periodos, media de días registrados y tendencia. Evitar representar días ausentes como consumo cero. |
| date-picker, day-nutrition | La tira semanal no sustituye al calendario ni al desglose nutricional. | Mostrar fecha seleccionada, retorno al día y detalle de nutrientes con unidades. |
| food-search y food-search.android | La entrada Android permite elegir varios alimentos, hora y fecha o crear uno. | Dar prioridad a buscar, mantener recuento y total junto a Guardar. Ofrecer una alternativa al gesto radial. |
| food-portion, food-edit | Registrar una porción y modificar una entrada son tareas distintas. | Cantidad, unidad, hora y efecto calórico junto al control. Identificar la acción de guardar. |
| batch-copy, batch-move | Mover altera el origen y copiar lo conserva. | Indicar operación, cantidad y destino antes de confirmar. Permitir cancelar. |
| (tabs)/library, food-library-food, create-food | La ficha oficial es de lectura y la personal admite cambios. | Biblioteca, ficha y alta con búsqueda, porciones, nutrientes, vacío y guardado. Reservar eliminación para la ficha propia. |
| Mediciones, weight-entry | La preferencia y la fecha condicionan el registro. | kg visibles, histórico, fecha, edición y seguimiento desactivado. Conservar historial al desactivar. |
| Perfil, settings | Las preferencias se reparten entre dos lugares. | Perfil da acceso a herramientas. Configuración agrupa seguimiento, macros, meta, apariencia, datos y sesión. |
| macro-factor-import | El archivo puede incluir entradas inválidas. | Separar elección, revisión de resultados y confirmación. Conservar la opción de cambiar archivo. |

En Android, seguir `components/meal/daily-log-screen.android.tsx` hasta `react-native-interface-screen.tsx` y `food-search.android.tsx` hasta `react-native-food-entry-screen.tsx`. El inventario anterior tomaba como referencia Compose. No contar sus componentes históricos como destinos nuevos. Los layouts organizan rutas. El comparador `rn-log-spike` se limita a desarrollo.

## Inventario web

La selección de interfaz está en `apps/dashboard/src/app.tsx`. Las áreas siguientes se refieren a `features/`.

| Entrada | Riesgo de diseño | Propuesta |
| --- | --- | --- |
| auth/components/auth-gate | Una sesión en curso puede confundirse con un fallo. | Separar acceso, espera y reintento. Salir desde la cuenta. |
| food-log, mini-calendar, command-panel | El diario clásico tiene navegación y comandos de teclado propios. | Trasladar fecha, selección, búsqueda y edición al diario visual. Conservar la ayuda de atajos en el cliente clásico. El intérprete de comandos queda fuera del mockup. |
| design-preview /v2 y vista de diseño | Dos modos de datos comparten pantallas. | Un único conjunto visual con datos de ejemplo. |
| diary-view, diary-entry-editor | Frecuentemente se confunde editar un registro con editar la biblioteca. | Anclar edición al día y la hora. Mostrar el total tras registrar y distinguir selección múltiple. |
| log-panel | La búsqueda compite con el presupuesto. | Panel lateral neutro, lista seleccionable y confirmación con total. |
| library-view, food-sheet | Buscar y mantener fichas requiere contexto. | Lista y detalle contiguos, edición explícita y alta diferenciada. |
| summary-view | Un cambio de peso sin intervalo es ambiguo. | Periodo visible, cambios con unidad y gráficos de apoyo. |
| settings-view, side-nav | Apariencia y cuenta afectan a toda la interfaz. | Una selección activa, controles etiquetados y modo claro u oscuro compartido. |

## Validación de producto pendiente

La maqueta no sincroniza sesiones, archivos, cambios de cuenta ni datos entre dispositivos. Revisar en el cliente real el teclado, la zona segura, lectores de pantalla, la precisión del gesto radial con una mano y la recuperación ante pérdida de conexión. Las pantallas de ejemplo no certifican esos comportamientos.

## Evolución móvil · 18 de diciembre

En `/m/balance-evolucion` se prueba una alternativa móvil basada en la referencia visual de Android Daily (Balance de95732, Clean Redesign). Conserva la tarjeta de nutrientes, la agrupación de comidas y el acceso a Agregar junto a cada hora. El saldo se consulta en la tarjeta y el consumo queda visible en la barra al desplazar la lista. La navegación flotante incluye el gesto radial de UDS y Resumen muestra variaciones de peso a 3, 7 y 30 días.

Para comprobar el registro, abrir el + de las 13:00, elegir Yogur natural y subir la cantidad a 1,5 potes. Elegir 14:30 y guardar. El diario debe pasar de 1.340 a 1.483 kcal y mostrar 717 disponibles. Se pueden cambiar unidades y seleccionar varios alimentos. Los pesos de las porciones son ilustrativos. Los datos duran hasta recargar la página y el histórico de Resumen es independiente. La vista es un prototipo web, sin conexión a la app ni a la cuenta.

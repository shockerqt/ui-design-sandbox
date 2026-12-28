import { MockupItem } from '../types';
import { ApartmentFloorPlan, DiningRoomBase } from './ApartmentFloorPlan';
import { BedroomFloorPlan } from './BedroomFloorPlan';
import { BalanceLogRedesign } from './BalanceLogRedesign';
import { BalanceFixedDiary } from './BalanceFixedDiary';
import { NutritionApp } from './NutritionApp';
import { PrimitivesWorkbench } from './PrimitivesWorkbench';
import { BreakTimer } from './BreakTimer';
import { SaviaNutrition } from './SaviaNutrition';
import { BalanceComponentGallery } from './BalanceComponentGallery';
import { BalanceVimLogWithHelp } from './BalanceVimLogWithHelp';
import { BalanceVimLogStudio } from './BalanceVimLogStudio';
import { BaseUIColorSystem } from './BaseUIColorSystem';
import { BalanceStyleStudies } from './BalanceStyleStudies';
import { BalanceMaterialExpressive } from './BalanceMaterialExpressive';
import { BalanceAndroidMaterial } from './BalanceAndroidMaterial';
import { BalanceLogWireframes } from './BalanceLogWireframes';
import { BalanceCleanRedesign } from './BalanceCleanRedesign';
import { BalanceWebAnalytics } from './BalanceWebAnalytics';
import { BalanceDiaryGestures } from './BalanceDiaryGestures';
import { ZachControlPanel } from './ZachControlPanel';
import { ZachLiveMap } from './ZachLiveMap';
import { ZachCompactPanel } from './ZachCompactPanel';
import { BalanceNavbarStudy } from './BalanceNavbarStudy';
import { BalanceQuickAddRadial } from './BalanceQuickAddRadial';
import { BalancePrototypeStyle } from './BalancePrototypeStyle';
import { BalanceQuickAddV2 } from './BalanceQuickAddV2';
import { BalanceDaily, BalanceFinal, BalanceRitmo } from './BalanceFinal';

export const mockupRegistry: MockupItem[] = [
  {
    id: 'balance-evolucion',
    title: 'Balance · Evolución móvil',
    category: 'Dashboards',
    description: 'Diario de Android Daily con resumen compacto al desplazarse, registro por hora, cantidades y botón gestual.',
    tags: ['Balance', 'Android', 'diario', 'mobile'],
    version: 'v1.1.0',
    updatedAt: '2026-12-22',
    component: BalanceDaily
  },
  {
    id: 'balance-ritmo',
    title: 'Balance · Ritmo (Móvil + Web)',
    category: 'Dashboards',
    description: 'Diario, registro, mediciones, resumen, biblioteca y cuenta con un lenguaje visual compartido.',
    tags: ['Balance', 'diario', 'mobile', 'web', 'Ritmo'],
    version: 'v1.1.0',
    updatedAt: '2026-12-18',
    component: BalanceRitmo
  },
  {
    id: 'balance-final',
    title: 'Balance · Versión final (Móvil + Web)',
    category: 'Dashboards',
    description: 'Versión final consolidada de Balance para móvil y web: estética del prototipo (Figtree, fondo liso, tarjetas sin borde, acciones neutras, macros UDS-018), cabecera/calendario sticky con barra compacta de calorías y macros al bajar del resumen, navbar E flotante, botón + v2 en modo Anillos, y web mobile-parity con veredicto y deltas 3d/7d/30d.',
    tags: ['Balance', 'final', 'handoff', 'mobile', 'web', 'Figtree', 'navbar-E', 'quick-add-v2', 'rings', 'sticky'],
    version: 'v1.1.0',
    updatedAt: '2026-12-11',
    component: BalanceFinal
  },
  {
    id: 'balance-diario-fijo',
    title: 'Balance · Diario con cabecera fija',
    category: 'Dashboards',
    description: 'Calendario de alto constante en dos densidades, resumen que se va con el scroll y posición propia por día. Valida diseño e interacción, no el rendimiento de la app.',
    tags: ['Balance', 'diario', 'mobile', 'Android', 'scroll'],
    version: 'v1.1.0',
    updatedAt: '2026-12-28',
    component: BalanceFixedDiary
  },
  {
    id: 'balance-navbar-study',
    title: 'Balance · Estudio de navbar (A–E)',
    category: 'Dashboards',
    description: 'Cinco teléfonos con el mismo Diario, Resumen y Agregar de UDS-018: la barra actual, la navbar exacta del prototipo del botón +, su versión con tokens de Balance, la híbrida (barra actual con el gesto) y el + flotante corregido. Tema, etiquetas y colores de acción conmutables.',
    tags: ['Balance', 'mobile', 'navbar', 'tab bar', 'comparación', 'tokens', 'dark mode'],
    version: 'v1.1.0',
    updatedAt: '2026-12-04',
    component: BalanceNavbarStudy
  },
  {
    id: 'balance-quick-add-v2',
    title: 'Balance · Botón + v2 (dial del día con aceleración)',
    category: 'Dashboards',
    description: 'Toque = comida ahora; mantener y soltar abre el menú. Dial acotado a hoy con anillo fino de 15 min y anillo exterior para ir rápido, en dos versiones lado a lado: Anillos (1 h por marca) y Absoluto (día fijo). Imanes y avance de borde que acelera.',
    tags: ['Balance', 'mobile', 'gesture', 'dial', 'acceleration', 'haptics', 'accessibility'],
    version: 'v1.0.0',
    updatedAt: '2026-12-04',
    component: BalanceQuickAddV2
  },
  {
    id: 'balance-prototype-style',
    title: 'Balance · Estética del prototipo (claro y oscuro)',
    category: 'Dashboards',
    description: 'Diario, Resumen y Agregar de Balance con los tokens del prototipo del botón + (Figtree, fondo liso, tarjetas sin borde, + de color opuesto), en claro y oscuro a la vez. Barra D/E con el gesto completo.',
    tags: ['Balance', 'mobile', 'restyle', 'Figtree', 'dark mode', 'gesture', 'navbar'],
    version: 'v1.0.0',
    updatedAt: '2026-12-04',
    component: BalancePrototypeStyle
  },
  {
    id: 'balance-quick-add-radial',
    title: 'Balance · Botón + gestual',
    category: 'Dashboards',
    description: 'Botón + del prototipo de Fabián: toque abre menú radial, mantener o arrastrar registra peso o comida, y "otra hora" abre un dial de 15 min con autoavance. Modo Mágico, hojas Base UI Dialog y estilos B/C.',
    tags: ['Balance', 'mobile', 'gesture', 'radial', 'dial', 'haptics', 'Base UI', 'Dialog'],
    version: 'v1.0.0',
    updatedAt: '2026-12-01',
    component: BalanceQuickAddRadial
  },
  {
    id: 'balance-web',
    title: 'Balance Web · Análisis y Diario (Rediseño limpio)',
    category: 'Dashboards',
    description: 'Prototipo web con foco en análisis longitudinal: gráfico sincronizado de calorías y tendencia de peso (EWMA) sobre 7d–6m, ritmo semanal, macros/micronutrientes, y vistas conectadas de Diario, Alimentos, Mediciones e Importar.',
    tags: ['Balance', 'web', 'analytics', 'weight trend', 'EWMA', 'diary', 'Base UI', 'dark mode'],
    version: 'v1.0.0',
    updatedAt: '2026-12-01',
    component: BalanceWebAnalytics
  },
  {
    id: 'zach-compact',
    title: 'Zach · Consola compacta + Diagnóstico e IA (Olas 1–3)',
    category: 'Dashboards',
    description: 'Consola compacta iterada (v1.1) con selector interactivo de Olas 1–3: context_summary y stderr ZACH-066 en decisiones, clasificador ZACH-073 con opción recomendada, historial SQLite de intentos/auditoría y botón "Explicar con IA" (Gemini) cacheado.',
    tags: ['Zach', 'daemon', 'dashboard', 'compact', 'Gemini', 'diagnostics', 'Base UI', 'dark'],
    version: 'v1.1.0',
    updatedAt: '2026-11-25',
    component: ZachCompactPanel
  },
  {
    id: 'balance-diary-gestures',
    title: 'Balance · Diario compacto, selección y pegado',
    category: 'Dashboards',
    description: 'Selecciona alimentos o grupos horarios, copia a una fecha o pega en una hora. El diario conserva el encabezado compacto, el radial de + y ambas vistas de macros.',
    tags: ['Balance', 'mobile', 'scroll', 'sticky header', 'gesture', 'dock', 'radial', 'macros', 'selección', 'portapapeles'],
    version: 'v1.7.0',
    updatedAt: '2026-12-01',
    component: BalanceDiaryGestures
  },
  {
    id: 'zach-live-map',
    title: 'Zach · Mapa de telemetría en vivo',
    category: 'Dashboards',
    description: 'Mapa radial vivo inspirado en lot-map y command-mesh: radios desgastados por uso, estela de 5 estaciones, pulsos entrantes de caché, múltiples proveedores, drill-down por worker y línea de tiempo metadata-only.',
    tags: ['Zach', 'telemetry', 'lot-map', 'command-mesh', 'SVG', 'Base UI', 'dark'],
    version: 'v1.0.0',
    updatedAt: '2026-11-12',
    component: ZachLiveMap
  },
  {
    id: 'balance-clean-redesign',
    title: 'Balance · Rediseño limpio (claro y oscuro)',
    category: 'Dashboards',
    description: 'Papel neutro, tinta y tres colores de macros. Diario, agregar con selección múltiple, resumen y diario web, con tema oscuro por tokens.',
    tags: ['Balance', 'redesign', 'dark mode', 'mobile', 'web', 'tokens'],
    version: 'v1.0.0',
    updatedAt: '2026-11-12',
    component: BalanceCleanRedesign
  },
  {
    id: 'zach-control-panel',
    title: 'Zach · Panel de control',
    category: 'Dashboards',
    description: 'Decisión pendiente, etapas por tarea, cola de merge y eventos; vista de teléfono y los siete estados de la mascota.',
    tags: ['Zach', 'daemon', 'dashboard', 'mascot', 'dark'],
    version: 'v1.0.0',
    updatedAt: '2026-11-12',
    component: ZachControlPanel
  },
  {
    id: 'dining-room-base',
    title: 'Comedor · Bici, sofá y escritorio',
    category: 'Espacios',
    description: 'Distribución elegida y base vacía: refri a la izquierda, juegos sobre arenero, sofá al ventanal, mesa y escritorio a la derecha y bici horizontal al centro.',
    tags: ['plano', 'comedor', 'distribución', 'medidas', 'SVG'],
    version: 'v1.3.0',
    updatedAt: '2026-10-23',
    component: DiningRoomBase
  },
  {
    id: 'bedroom-floor-plan',
    title: 'Pieza · SID y cama',
    category: 'Espacios',
    description: 'SID al ventanal o pared izquierda con press en ganchos delanteros, caucho entero de 200 × 200 y dos camas; pilar de 60 × 60 y puerta de 70 cm.',
    tags: ['plano', 'pieza', 'SID', 'cama', 'caucho'],
    version: 'v1.4.1',
    updatedAt: '2026-10-22',
    component: BedroomFloorPlan
  },
  {
    id: 'apartment-floor-plan',
    title: 'Departamento · Plano de distribución',
    category: 'Espacios',
    description: 'Planos SID/G3 con barra de 2 m, sofá GLOSTAD, caucho compartido y estudio de distancia y apertura del refrigerador en C.',
    tags: ['plano', 'departamento', 'distribución', 'medidas', 'SVG'],
    version: 'v1.20.0',
    updatedAt: '2026-10-20',
    component: ApartmentFloorPlan
  },
  {
    id: 'balance-style-studies',
    title: 'Balance · Comparador de estilos',
    category: 'Dashboards',
    description: 'Orgánico en las pantallas vigentes: diario, peso, resumen, biblioteca, fichas, cuenta, acceso e importación. Cuatro paletas claro/oscuro y estados de revisión.',
    tags: ['Balance', 'styles', 'gradients', 'mobile', 'comparison'],
    version: 'v1.3.0',
    updatedAt: '2026-10-27',
    component: BalanceStyleStudies
  },
  {
    id: 'balance-material-expressive',
    title: 'Balance · Material Expressive',
    category: 'Dashboards',
    description: 'Cabecera compacta con fecha, totales y semana; más espacio para alimentos, + sin texto y transiciones con movimiento reducido.',
    tags: ['Balance', 'Material 3', 'Expressive', 'motion', 'Compose', 'mobile'],
    version: 'v1.2.0',
    updatedAt: '2026-10-20',
    component: BalanceMaterialExpressive
  },
  {
    id: 'balance-android-material',
    title: 'Balance · Android Material',
    category: 'Dashboards',
    description: 'Exploración Material 3 Expressive sobre los flujos de Balance: superficies tonales, formas suaves y modos oscuro y claro.',
    tags: ['Balance', 'Android', 'Material 3', 'Compose', 'mobile'],
    version: 'v1.0.0',
    updatedAt: '2026-10-20',
    component: BalanceAndroidMaterial
  },
  {
    id: 'balance-log-wireframes',
    title: 'Balance · Wireframes multivista',
    category: 'Dashboards',
    description: 'Registro y análisis separados, lectura de alimentos en dos líneas, etiquetas por secciones y guardado de mediciones parciales siempre visible.',
    tags: ['Balance', 'wireframes', 'mobile', 'measurements', 'charts', 'Base UI'],
    version: 'v1.8.0',
    updatedAt: '2026-10-19',
    component: BalanceLogWireframes
  },
  {
    id: 'base-ui-color-system',
    title: 'Base UI · Sistema de color',
    category: 'Base UI Primitives',
    description:
      'Specimen de sistema de color con superficies azuladas profundas, una sola familia de accent, tonos pastel intensos y variantes solid, soft, outline y ghost sobre primitivas reales de Base UI.',
    tags: ['Base UI', 'design system', 'tokens', 'OKLCH', 'button', 'chip', 'input'],
    version: 'v1.0.0',
    updatedAt: '2026-09-07',
    component: BaseUIColorSystem
  },
  {
    id: 'balance-vim-log-redesign',
    title: 'Balance · Terminal food log (Rediseño Impeccable)',
    category: 'Dashboards',
    description:
      'Nueva iteración y rediseño visual de Balance Vim Food Log con dirección de arte mejorada, tipografía de alta fidelidad, microinteracciones y acabado terminal.',
    tags: ['Balance', 'terminal', 'Vim', 'redesign', 'impeccable', 'food log'],
    version: 'v1.0.0',
    updatedAt: '2026-08-22',
    component: BalanceVimLogStudio
  },
  {
    id: 'balance-vim-log',
    title: 'Balance · Terminal food log',
    category: 'Dashboards',
    description:
      'Registro nutricional terminal-first con gramática Vim, selección por bloques, register persistente, edición inline de cantidad/hora, búsqueda, historial y sync status.',
    tags: ['Balance', 'terminal', 'Vim', 'keyboard-first', 'visual mode', 'register', 'food log'],
    version: 'v3.0.0',
    updatedAt: '2026-08-20',
    component: BalanceVimLogWithHelp
  },
  {
    id: 'balance-componentes',
    title: 'Balance · Pantallas',
    category: 'Dashboards',
    description:
      'Las pantallas de Balance a ancho de teléfono para iterarlas de a una: el registro del día sobre el riel horario y el resumen de la semana. Full width en móvil.',
    tags: ['Balance', 'pantallas', 'teléfono', 'container queries', 'Base UI'],
    version: 'v2.0.0',
    updatedAt: '2026-08-17',
    component: BalanceComponentGallery
  },
  {
    id: 'savia-nutricion',
    title: 'Savia · Nutrición consciente',
    category: 'Dashboards',
    description:
      'Un pulso nutricional diario con energía, macros, hidratación, biodiversidad vegetal y lectura semanal en una interfaz editorial-botánica.',
    tags: ['nutrición', 'bienestar', 'dashboard', 'editorial', 'Base UI'],
    version: 'v1.0.0',
    updatedAt: '2026-08-06',
    component: SaviaNutrition
  },
  {
    id: 'cronometro',
    title: 'Cronómetro de Descansos',
    category: 'Dashboards',
    description:
      'Cronómetro y temporizador interactivo para medir descansos, accionable con la tecla Espacio, etiquetas de actividad, sintetizador de audio y registro de pausas activas.',
    tags: ['cronometro', 'descansos', 'espacio', 'timer', 'audio', 'base-ui'],
    version: 'v1.0.0',
    updatedAt: '2026-08-06',
    component: BreakTimer
  },
  {
    id: 'balance-registro',
    title: 'Balance · Rediseño del registro',
    category: 'Dashboards',
    description:
      'Registro de comidas como libro contable: columnas por macro, subtotales y la convencion del negro y el rojo. Dos disposiciones y dos temas.',
    tags: ['React Native', 'libro contable', 'macros', 'IBM Plex'],
    version: 'v1.0.0',
    updatedAt: '2026-08-06',
    component: BalanceLogRedesign
  },
  {
    id: 'nutricion',
    title: 'App de nutricion',
    category: 'Dashboards',
    description:
      'Dos secciones bajo una cabecera: resumen del progreso en el tiempo y registro del dia con edicion.',
    tags: ['app de comida', 'series de tiempo', 'media movil', 'papel'],
    version: 'v3.0.0',
    updatedAt: '2026-08-05',
    component: NutritionApp
  },
  {
    id: 'primitives-workbench',
    title: 'Primitivas Base UI',
    category: 'Base UI Primitives',
    description:
      'Banco de pruebas de las primitivas con un inspector que lee sus atributos reales del DOM en vivo.',
    tags: ['Base UI', 'data-attributes', 'MutationObserver', 'a11y'],
    version: 'v1.0.0',
    updatedAt: '2026-08-05',
    component: PrimitivesWorkbench
  }
];

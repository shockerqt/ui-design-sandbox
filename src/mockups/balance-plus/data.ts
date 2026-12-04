/*
 * Datos de muestra del estudio de navbar. Subconjunto copiado de BalanceCleanRedesign.tsx
 * (LOGS, RANGES, CATALOG no se exportan y ese archivo no se modifica en UDS-034).
 * Semana del lunes 9 al domingo 15 de noviembre de 2026; hoy es el jueves 12.
 */
export type Food = { name: string; portion: string; kcal: number; p: number; c: number; f: number };
export type Meal = { hour: string; foods: Food[] };

export const TODAY = 12;
export const GOAL = { kcal: 2200, p: 150, c: 220, f: 65 };
export const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
export const WEEKDAY_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

export const F = {
  avena: { name: 'Avena con leche', portion: '1 taza', kcal: 310, p: 14, c: 48, f: 7 },
  platano: { name: 'Plátano', portion: '1 unidad', kcal: 105, p: 1, c: 27, f: 0 },
  pollo: { name: 'Pollo con arroz', portion: '1 plato', kcal: 620, p: 55, c: 38, f: 20 },
  ensalada: { name: 'Ensalada chilena', portion: '1 porción', kcal: 80, p: 2, c: 9, f: 4 },
  marraqueta: { name: 'Marraqueta con palta', portion: '1 unidad', kcal: 225, p: 10, c: 28, f: 7 },
  yogur: { name: 'Yogur natural', portion: '1 pote', kcal: 95, p: 9, c: 11, f: 2 },
  porotos: { name: 'Porotos con riendas', portion: '1 plato', kcal: 540, p: 24, c: 82, f: 9 },
  cazuela: { name: 'Cazuela de vacuno', portion: '1 plato', kcal: 480, p: 34, c: 40, f: 18 },
} satisfies Record<string, Food>;

export const LOGS: Record<number, Meal[]> = {
  10: [
    { hour: '08:00', foods: [F.avena] },
    { hour: '13:00', foods: [F.cazuela, F.ensalada] },
    { hour: '19:30', foods: [F.pollo, F.yogur] },
  ],
  11: [
    { hour: '07:45', foods: [F.avena, F.platano] },
    { hour: '13:15', foods: [F.porotos] },
    { hour: '21:00', foods: [F.pollo, F.ensalada] },
  ],
  12: [
    { hour: '08:00', foods: [F.avena, F.platano] },
    { hour: '13:00', foods: [F.pollo, F.ensalada] },
    { hour: '17:00', foods: [F.marraqueta] },
  ],
};

export const RECENT: Food[] = [F.pollo, F.ensalada, F.avena, F.marraqueta, F.platano, F.yogur];

export const WEEK_KCAL = [2150, 1980, 2310, 1340, 0, 0, 0];
export const WEEK_AVG = 2050;
export const WEIGHT = { now: '78,4', delta: '−0,6 kg en 7 días', path: 'M4 16 L54 22 L104 20 L154 34 L204 38 L254 50 L306 54' };
export const WEEK_MACROS = { p: 128, c: 205, f: 61 };

export const totals = (meals: Meal[] = []) =>
  meals.flatMap((m) => m.foods).reduce((t, x) => ({ kcal: t.kcal + x.kcal, p: t.p + x.p, c: t.c + x.c, f: t.f + x.f }), { kcal: 0, p: 0, c: 0, f: 0 });

export const fmt = (n: number) => n.toLocaleString('es-CL');
export const pct = (v: number, max: number) => `${Math.min(100, Math.round((v / max) * 100))}%`;

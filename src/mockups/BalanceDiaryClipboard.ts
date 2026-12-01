export type Food = { name: string; portion: string; kcal: number; p: number; c: number; f: number };
type Meal<T> = { hour: string; foods: T[] };
export type DiaryFood = Food & { id: number };
export type DiaryMeal = Meal<DiaryFood>;
export type DiaryLog = Record<number, DiaryMeal[]>;
export type DiaryState = { logs: DiaryLog; nextId: number };
export type CopiedFood = { hour: string; food: DiaryFood };

export const SELECTION_HOLD_MS = 420;

export function movedBeyondHold(origin: { x: number; y: number }, x: number, y: number) {
  return Math.hypot(origin.x - x, origin.y - y) > 10;
}

export function createDiaryState(fixtures: Record<number, Meal<Food>[]>): DiaryState {
  let nextId = 1;
  const logs = Object.fromEntries(Object.entries(fixtures).map(([day, meals]) => [
    day, meals.map(({ hour, foods }) => ({ hour, foods: foods.map((food) => ({ ...food, id: nextId++ })) })),
  ]));
  return { logs, nextId };
}

export function selectedFoods(meals: DiaryMeal[], selection: ReadonlySet<number>): CopiedFood[] {
  return meals.flatMap(({ hour, foods }) => foods.filter(({ id }) => selection.has(id)).map((food) => ({ hour, food })));
}

export function toggleFoods(previous: ReadonlySet<number>, ids: number[]): Set<number> {
  const selected = new Set(previous);
  const remove = ids.every((id) => selected.has(id));
  for (const id of ids) {
    if (remove) selected.delete(id);
    else selected.add(id);
  }
  return selected;
}

function withFoods(meals: DiaryMeal[], entries: CopiedFood[], hour?: string): DiaryMeal[] {
  const groups = new Map(meals.map((meal) => [meal.hour, meal.foods]));
  for (const entry of entries) {
    const target = hour ?? entry.hour;
    groups.set(target, [...(groups.get(target) ?? []), entry.food]);
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([time, foods]) => ({ hour: time, foods }));
}

export function pasteFoods(state: DiaryState, day: number, entries: CopiedFood[], hour?: string): DiaryState {
  if (entries.length === 0) return state;
  let nextId = state.nextId;
  const copies = entries.map((entry) => ({ ...entry, food: { ...entry.food, id: nextId++ } }));
  return { logs: { ...state.logs, [day]: withFoods(state.logs[day] ?? [], copies, hour) }, nextId };
}

export function changeSelectedFoods(state: DiaryState, day: number, selection: ReadonlySet<number>, hour?: string): DiaryState {
  const meals = state.logs[day] ?? [];
  const picked = selectedFoods(meals, selection);
  if (picked.length === 0) return state;
  const remaining = meals
    .map((meal) => ({ ...meal, foods: meal.foods.filter(({ id }) => !selection.has(id)) }))
    .filter((meal) => meal.foods.length > 0);
  return { ...state, logs: { ...state.logs, [day]: hour === undefined ? remaining : withFoods(remaining, picked, hour) } };
}

export function moveFoods(state: DiaryState, fromDay: number, toDay: number, selection: ReadonlySet<number>, hour?: string): DiaryState {
  if (fromDay === toDay) return hour === undefined ? state : changeSelectedFoods(state, fromDay, selection, hour);
  const sourceMeals = state.logs[fromDay] ?? [];
  const picked = selectedFoods(sourceMeals, selection);
  if (picked.length === 0) return state;
  const remaining = sourceMeals
    .map((meal) => ({ ...meal, foods: meal.foods.filter(({ id }) => !selection.has(id)) }))
    .filter((meal) => meal.foods.length > 0);
  return {
    ...state,
    logs: {
      ...state.logs,
      [fromDay]: remaining,
      [toDay]: withFoods(state.logs[toDay] ?? [], picked, hour),
    },
  };
}

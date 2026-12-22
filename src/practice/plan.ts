import type { StepId } from "./lessons";
import type { Part } from "./suggest";

// What's planned for a day comes from one routine, the pieces practised each week, with their minutes and their days,
// and from changes made to single days. A piece with no minutes is done once it's practised at all.
// Exercises, like long bows, are planned as pieces are. step: the lesson's step it opens as, when a finished lesson
// planned it.
export type PlannedPiece = { pieceId: string; minutes?: number; step?: StepId };
// days: the weekdays it's practised on, Monday first. part: what a suggested routine has it for. keptAfter: the days its
// main piece had been played well on when the player chose to keep it rather than move on.
export type RoutinePiece = PlannedPiece & { days: boolean[]; part?: Part; keptAfter?: number };
// The routine from a day on, until the next one starts, so a past day keeps the plan it had.
export type Routine = { from: string; items: RoutinePiece[] };
// One day's changes: pieces added for just that day, routine pieces with other minutes on it, and those skipped.
export type DayChange = { added: PlannedPiece[]; skipped: string[] };
export type Plans = { routines: Routine[]; dayChanges: Record<string, DayChange> };

export const EVERY_DAY = () => Array<boolean>(7).fill(true);

// A day's weekday, Monday as 0.
export const weekday = (day: string) => (new Date(`${day}T12:00`).getDay() + 6) % 7;

// The routine's pieces on a day's weekday, as the routine was then.
export function routinePieces(routines: Routine[], day: string) {
  const routine = routines.filter((candidate) => candidate.from <= day).at(-1);
  return routine?.items.filter((item) => item.days[weekday(day)]) ?? [];
}

// A day's plan: the routine's pieces, less those skipped, then those added for the day. A routine piece added for the day
// too has the minutes set for that day, in its usual place.
export function planOn({ routines, dayChanges }: Plans, day: string): PlannedPiece[] {
  const { added, skipped } = dayChanges[day] ?? { added: [], skipped: [] };
  const routine = routinePieces(routines, day);
  const setHere = (pieceId: string) => added.find((piece) => piece.pieceId === pieceId);
  const kept = routine.filter(({ pieceId }) => setHere(pieceId) || !skipped.includes(pieceId));
  return [...kept.map(({ pieceId, minutes }) => setHere(pieceId) ?? { pieceId, minutes }), ...added.filter(({ pieceId }) => !routine.some((item) => item.pieceId === pieceId))];
}

// Sets a piece's minutes for one day alone. Back at the routine's own minutes, the day follows the routine again.
export function setDayMinutes({ routines, dayChanges }: Plans, day: string, pieceId: string, minutes: number | undefined) {
  const change = dayChange(dayChanges, day);
  const usual = routinePieces(routines, day).find((item) => item.pieceId === pieceId);
  const here = change.added.find((piece) => piece.pieceId === pieceId);
  if (usual && usual.minutes === minutes) change.added = change.added.filter((piece) => piece !== here);
  else if (here) here.minutes = minutes;
  else change.added.push({ pieceId, minutes });
  tidyDay(dayChanges, day);
}

// The routine's pieces to change, from today on: today's own version, or a copy of the one running, starting today.
export function routineFrom(routines: Routine[], today: string) {
  if (routines.at(-1)?.from === today) return routines.at(-1)!.items;
  const items = (routines.filter((candidate) => candidate.from <= today).at(-1)?.items ?? []).map((item) => ({ ...item, days: [...item.days] }));
  routines.push({ from: today, items });
  return items;
}

// A day's changes, to edit, made if it has none. tidyDay drops them again once there are none left.
export const dayChange = (dayChanges: Plans["dayChanges"], day: string) => (dayChanges[day] ??= { added: [], skipped: [] });
export function tidyDay(dayChanges: Plans["dayChanges"], day: string) {
  if (dayChanges[day] && !dayChanges[day].added.length && !dayChanges[day].skipped.length) delete dayChanges[day];
}

// Minutes in fives up to an hour, and below 5 none, for any time. A target saved between steps moves to the next one
// either way.
export function stepMinutes(minutes: number | undefined, by: 1 | -1) {
  if (by > 0) return minutes === undefined ? 5 : Math.min(60, Math.floor(minutes / 5) * 5 + 5);
  return minutes === undefined || minutes <= 5 ? undefined : Math.ceil(minutes / 5) * 5 - 5;
}

// Plans saved for each date, from before the routine, become one: the plan for today, or the next day that has one, is
// the routine from today, on every day of the week. Every day that was planned keeps its plan, as that day's changes.
export function plansFromDays(plan: Record<string, string[]>, targets: Record<string, Record<string, number>>, today: string): Plans {
  const piecesOn = (day: string) => plan[day].map((pieceId) => ({ pieceId, minutes: targets[day]?.[pieceId] }));
  const first = Object.keys(plan).sort().find((day) => day >= today);
  const routines = first ? [{ from: today, items: piecesOn(first).map((piece) => ({ ...piece, days: EVERY_DAY() })) }] : [];
  const dayChanges: Plans["dayChanges"] = {};
  for (const day of Object.keys(plan)) {
    const routine = routinePieces(routines, day);
    const wanted = piecesOn(day);
    const skipped = routine.filter((item) => !wanted.some((piece) => piece.pieceId === item.pieceId)).map((item) => item.pieceId);
    const added = wanted.filter((piece) => !routine.some((item) => item.pieceId === piece.pieceId && item.minutes === piece.minutes));
    if (skipped.length || added.length) dayChanges[day] = { added, skipped };
  }
  return { routines, dayChanges };
}

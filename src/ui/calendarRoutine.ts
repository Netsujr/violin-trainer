import { t } from "../i18n";
import type { Piece } from "../music/notes";
import { EVERY_DAY, routineFrom, type RoutinePiece } from "../practice/plan";
import { moveOn, nextMain } from "../practice/suggest";
import { allPieces, getSettings, loadLog, saveSettings } from "../storage";
import { minutesEditor, startMinutes, struckItem } from "./calendarPlan";
import { h } from "./dom";
import { gauge } from "./gauge";
import { addablePieces, planTitle } from "./planPieces";
import { createPieceMenu } from "./practice/pieceMenu";
import { wordToggle } from "./toggles";

// The weekdays, Monday first, from a week that starts on a Monday.
const weekdays = (style: "narrow" | "long") => Array.from({ length: 7 }, (_, day) => new Date(2026, 0, 5 + day).toLocaleDateString(t.locale, { weekday: style }));

// The days of the week, each on or off, a letter each in a small round chip.
export function weekdayToggles(label: string, days: boolean[], onToggle: (day: number, on: boolean) => void) {
  const [letters, names] = [weekdays("narrow"), weekdays("long")];
  const buttons = days.map((on, day) => Object.assign(wordToggle(letters[day], on, (next) => onToggle(day, next)), { ariaLabel: names[day] }));
  return h("div", { role: "group", className: "weekdays", ariaLabel: label }, ...buttons);
}

// The routine, beside the day picked: the pieces practised each week, a line each, with the days it's practised on, all of
// them to begin with, and its minutes. A change counts from today on, so the days before keep the plan they had.
// takenOut: the pieces ✕ took out since the Calendar was opened, each with the pieces that came before it, struck through
// there with Put back. suggest opens a routine made for the player's level, in the panel's place.
export type TakenOut = { item: RoutinePiece; before: string[] };
// Where it goes: after the last of the pieces that came before it.
const placeOf = ({ before }: TakenOut, pieceIds: string[]) => pieceIds.findLastIndex((id) => before.includes(id)) + 1;

export function routineSection(pieces: Piece[], today: string, takenOut: TakenOut[], onChange: () => void, suggest: () => void) {
  const settings = getSettings();
  // Today's routine, whatever its weekday: every piece, with its days.
  const items = settings.routines.filter((routine) => routine.from <= today).at(-1)?.items ?? [];
  const title = (pieceId: string) => planTitle(pieces, pieceId);

  function edit(apply: (items: RoutinePiece[]) => void) {
    apply(routineFrom(settings.routines, today));
    saveSettings();
    onChange();
  }
  // The same piece in the routine being changed, which may be a new copy from today.
  const find = (list: RoutinePiece[], pieceId: string) => list.find((item) => item.pieceId === pieceId)!;

  // Every piece as it's shown, those taken out in their places. One added again since is back already.
  const shown = items.map(({ pieceId }) => pieceId);
  const struck = takenOut.filter(({ item }) => !shown.includes(item.pieceId));
  for (const taken of struck) shown.splice(placeOf(taken, shown), 0, taken.item.pieceId);

  const takeOut = (pieceId: string) =>
    edit((list) => {
      // Taken out before and added again since, only the last time counts.
      const old = takenOut.findIndex(({ item }) => item.pieceId === pieceId);
      if (old >= 0) takenOut.splice(old, 1);
      const [item] = list.splice(list.indexOf(find(list, pieceId)), 1);
      takenOut.push({ item, before: shown.slice(0, shown.indexOf(pieceId)) });
    });
  function putBack(taken: TakenOut) {
    takenOut.splice(takenOut.indexOf(taken), 1);
    edit((list) => list.splice(placeOf(taken, list.map(({ pieceId }) => pieceId)), 0, taken.item));
  }

  function row({ pieceId, minutes, days }: RoutinePiece) {
    const name = title(pieceId);
    return h(
      "li",
      { className: "plan-item routine-item" },
      h("span", { className: "plan-name" }, name),
      weekdayToggles(t.daysFor(name), days, (day, on) => edit((list) => (find(list, pieceId).days[day] = on))),
      minutesEditor("routine", pieceId, name, minutes, (next) => edit((list) => (find(list, pieceId).minutes = next)), onChange),
      h("button", { type: "button", className: "plan-remove", textContent: "✕", ariaLabel: t.takeOutOfRoutine(name), onclick: () => takeOut(pieceId) }),
    );
  }

  const add = createPieceMenu(addablePieces().filter((piece) => !items.some((item) => item.pieceId === piece.id)), "+", (picked) =>
    edit((list) => list.push({ pieceId: picked.id, minutes: startMinutes(picked.id), days: EVERY_DAY() })),
  );
  Object.assign(add.button, { ariaLabel: t.addToRoutine });

  const rows = shown.map((id) => {
    const taken = struck.find(({ item }) => item.pieceId === id);
    return taken ? struckItem(title(id), t.takenOut, () => putBack(taken)) : row(find(items, id));
  });
  const suggestButton = (className: string) => h("button", { type: "button", className, textContent: t.suggest.open, onclick: suggest });

  // The main piece played well on enough days: the next one is offered, over the routine.
  const step = nextMain(items, allPieces(), loadLog(), settings.favorites);
  const offer = step && [
    h(
      "div",
      { className: "next-piece" },
      h("p", {}, h("strong", {}, t.suggest.ready(title(step.from.id))), ` ${t.suggest.readyWhy(step.score, step.days)}`),
      h("p", { className: "next-name" }, t.suggest.nextUp(title(step.to.id)), gauge(step.to)),
      h(
        "div",
        { className: "suggest-buttons" },
        h("button", { type: "button", className: "ghost-button", textContent: t.suggest.keep, onclick: () => edit((list) => (list.find(({ part }) => part === "main")!.keptAfter = step.days)) }),
        h("button", { type: "button", className: "start-button", textContent: t.suggest.moveOn, onclick: () => edit((list) => moveOn(list, step)) }),
      ),
    ),
  ];
  return [
    h(
      "div",
      {},
      h(
        "div",
        { className: "panel-top" },
        h("h2", { className: "day-title" }, t.routine),
        h("div", { className: "plan-add" }, ...(rows.length ? [suggestButton("ghost-button")] : []), add.button, add.menu),
      ),
      h("p", { className: "day-summary" }, t.routineFromToday),
    ),
    ...(offer ?? []),
    // With nothing in it yet, a suggested routine is the way in.
    h("div", { className: "day-plan" }, ...(rows.length ? [h("ul", { className: "plan", ariaLabel: t.routine }, ...rows)] : [h("p", { className: "plan-empty" }, t.nothingInRoutine), suggestButton("start-button")])),
  ];
}

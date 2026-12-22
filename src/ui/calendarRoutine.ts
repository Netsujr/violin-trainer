import { localTitle, t } from "../i18n";
import type { Piece } from "../music/notes";
import { EVERY_DAY, routineFrom, type RoutinePiece } from "../practice/plan";
import { getSettings, saveSettings } from "../storage";
import { minutesStepper, startMinutes } from "./calendarPlan";
import { h } from "./dom";
import { createPieceMenu } from "./practice/pieceMenu";

// The weekdays, Monday first, from a week that starts on a Monday.
const weekdays = (style: "narrow" | "long") => Array.from({ length: 7 }, (_, day) => new Date(2026, 0, 5 + day).toLocaleDateString(t.locale, { weekday: style }));

// The routine, in the day panel's place: the pieces practised each week, each with its minutes and the days it's
// practised on, all of them to begin with. A change counts from today on, so the days before keep the plan they had.
export function routineSection(pieces: Piece[], today: string, onChange: () => void) {
  const settings = getSettings();
  // Today's routine, whatever its weekday: every piece, with its days.
  const items = settings.routines.filter((routine) => routine.from <= today).at(-1)?.items ?? [];
  const title = (pieceId: string) => localTitle(pieceId, pieces.find((piece) => piece.id === pieceId)?.title ?? pieceId);

  function edit(apply: (items: RoutinePiece[]) => void) {
    apply(routineFrom(settings.routines, today));
    saveSettings();
    onChange();
  }
  // The same piece in the routine being changed, which may be a new copy from today.
  const find = (list: RoutinePiece[], pieceId: string) => list.find((item) => item.pieceId === pieceId)!;

  const [letters, names] = [weekdays("narrow"), weekdays("long")];
  function row({ pieceId, minutes, days }: RoutinePiece) {
    const name = title(pieceId);
    const chips = days.map((on, day) =>
      h("button", { type: "button", textContent: letters[day], ariaLabel: names[day], ariaPressed: String(on), onclick: () => edit((list) => (find(list, pieceId).days[day] = !on)) }),
    );
    return h(
      "li",
      { className: "plan-item routine-item" },
      h("span", { className: "plan-name" }, name),
      minutesStepper(pieceId, name, minutes, (next) => edit((list) => (find(list, pieceId).minutes = next))),
      h("button", { type: "button", className: "plan-remove", textContent: "✕", ariaLabel: t.takeOutOfRoutine(name), onclick: () => edit((list) => list.splice(list.indexOf(find(list, pieceId)), 1)) }),
      h("div", { role: "group", className: "segments routine-days", ariaLabel: t.daysFor(name) }, ...chips),
    );
  }

  const add = createPieceMenu(pieces.filter((piece) => !items.some((item) => item.pieceId === piece.id)), "+", (picked) =>
    edit((list) => list.push({ pieceId: picked.id, minutes: startMinutes(picked.id), days: EVERY_DAY() })),
  );
  Object.assign(add.button, { ariaLabel: t.addToRoutine });
  return [
    h("div", {}, h("h2", { className: "day-title" }, t.routine), h("p", { className: "day-summary" }, t.routineFromToday)),
    h(
      "div",
      { className: "day-plan" },
      h("div", { className: "plan-add" }, add.button, add.menu),
      items.length ? h("ul", { className: "plan", ariaLabel: t.routine }, ...items.map(row)) : h("p", { className: "plan-empty" }, t.nothingInRoutine),
    ),
  ];
}

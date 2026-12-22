import { localNumber, localTitle, t } from "../i18n";
import type { Piece } from "../music/notes";
import { planProgress } from "../practice/calendar";
import { dayChange, planOn, routinePieces, stepMinutes, tidyDay } from "../practice/plan";
import { getSettings, saveSettings } from "../storage";
import { confirmAction } from "./confirm";
import { h } from "./dom";
import { createPieceMenu } from "./practice/pieceMenu";

// A piece planned again starts with the minutes it last had, or 10.
export const startMinutes = (pieceId: string) => getSettings().lastTargets[pieceId] ?? 10;

// − and + around a piece's minutes, in fives up to an hour, below 5 any time. The minutes are remembered for the piece.
export function minutesStepper(pieceId: string, name: string, minutes: number | undefined, set: (minutes: number | undefined) => void) {
  const step = (by: 1 | -1) => {
    const next = stepMinutes(minutes, by);
    if (next !== undefined) getSettings().lastTargets[pieceId] = next;
    set(next);
  };
  return h(
    "div",
    { className: "plan-stepper" },
    h("button", { type: "button", textContent: "−", ariaLabel: t.lessTime(name), onclick: () => step(-1) }),
    h("span", {}, minutes ? t.targetMinutes(minutes) : t.anyTime),
    h("button", { type: "button", textContent: "+", ariaLabel: t.moreTime(name), onclick: () => step(1) }),
  );
}

type Options = {
  day: string;
  editable: boolean;
  pieces: Piece[];
  // Minutes practised that day, by piece.
  practised: Map<string, number>;
  // The day's plan changed.
  onChange: () => void;
};

// A day's plan: the routine's pieces for its weekday, then those added for just that day, each with a thin bar filling
// as it's practised. Today and later days can be changed without changing the routine: ✕ skips a routine piece there,
// with Put back to undo it, and + adds a piece for that day only, with its own minutes. Back to routine drops the changes.
export function planSection({ day, editable, pieces, practised, onChange }: Options) {
  const settings = getSettings();
  const plan = planOn(settings, day);
  const change = settings.dayChanges[day];
  const routine = routinePieces(settings.routines, day);
  const title = (pieceId: string) => localTitle(pieceId, pieces.find((piece) => piece.id === pieceId)?.title ?? pieceId);

  const timed = plan.filter((piece) => piece.minutes !== undefined);
  const target = timed.reduce((sum, piece) => sum + piece.minutes!, 0);
  const done = timed.reduce((sum, piece) => sum + Math.min(practised.get(piece.pieceId) ?? 0, piece.minutes!), 0);
  const total = h("span", { className: "plan-total" }, target ? t.planTotal(localNumber(done, 0), target) : "");

  function edit(apply: (change: ReturnType<typeof dayChange>) => void) {
    apply(dayChange(settings.dayChanges, day));
    tidyDay(settings.dayChanges, day);
    saveSettings();
    onChange();
  }

  function item(pieceId: string, minutes: number | undefined) {
    const name = title(pieceId);
    const addedHere = change?.added.some((piece) => piece.pieceId === pieceId) ?? false;
    const { status, percent } = planProgress(practised.get(pieceId) ?? 0, minutes);
    const met = status === "✓";
    const bar = h("span", { className: "plan-bar" }, h("span"));
    // The bar fills as the target is practised, brass, then blue once it's done.
    (bar.firstChild as HTMLElement).style.width = `${met ? 100 : percent}%`;
    const label = h("span", { className: "plan-name" }, name, ...(addedHere && editable ? [h("small", { className: "plan-this-day" }, t.thisDay)] : []));
    const time = editable && addedHere
      ? minutesStepper(pieceId, name, minutes, (next) => edit((day) => (day.added.find((piece) => piece.pieceId === pieceId)!.minutes = next)))
      : h("span", { className: "plan-target" }, minutes ? t.targetMinutes(minutes) : "");
    // ✕ takes a piece added for the day off it, and skips a routine piece on that day.
    const remove = h("button", {
      type: "button",
      className: "plan-remove",
      textContent: "✕",
      ariaLabel: addedHere ? t.removeFromPlan(name) : t.skipOnDay(name),
      onclick: () => edit((day) => (addedHere ? (day.added = day.added.filter((piece) => piece.pieceId !== pieceId)) : day.skipped.push(pieceId))),
    });
    return h("li", { className: `plan-item${met ? " done" : ""}` }, label, time, ...(editable ? [remove] : []), bar);
  }

  // A routine piece skipped on the day, struck through, with Put back.
  const skippedItem = (pieceId: string) =>
    h(
      "li",
      { className: "plan-item skipped" },
      h("span", { className: "plan-name" }, title(pieceId)),
      h("span", { className: "plan-target" }, t.skipped),
      h("button", { type: "button", className: "ghost-button", textContent: t.putBack, onclick: () => edit((day) => (day.skipped = day.skipped.filter((id) => id !== pieceId))) }),
    );
  const skipped = editable ? routine.filter((item) => change?.skipped.includes(item.pieceId)).map((item) => skippedItem(item.pieceId)) : [];

  // The same menu as Practice's, opened from a +, leaving out the pieces already on the day, a skipped one too, as it has Put back.
  const add = createPieceMenu(pieces.filter((piece) => !plan.some((planned) => planned.pieceId === piece.id) && !routine.some((item) => item.pieceId === piece.id)), "+", (picked) =>
    edit((day) => day.added.push({ pieceId: picked.id, minutes: startMinutes(picked.id) })),
  );
  Object.assign(add.button, { ariaLabel: t.addToDay });
  const back = h("button", {
    type: "button",
    className: "ghost-button",
    textContent: t.backToRoutine,
    async onclick() {
      if (!(await confirmAction(t.backToRoutineConfirm, t.backToRoutine))) return;
      delete settings.dayChanges[day];
      saveSettings();
      onChange();
    },
  });
  const items = [...plan.map((piece) => item(piece.pieceId, piece.minutes)), ...skipped];
  return {
    total,
    list: items.length ? [h("ul", { className: "plan", ariaLabel: t.plan }, ...items)] : [h("p", { className: "plan-empty" }, t.nothingPlanned)],
    // Over the plan, so they stay put as it grows: +, then Back to routine on a day that was changed.
    tools: editable ? [add.button, add.menu, ...(change ? [back] : [])] : [],
  };
}

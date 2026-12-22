import { localNumber, t } from "../i18n";
import type { Piece } from "../music/notes";
import { planProgress } from "../practice/calendar";
import { dayChange, planOn, routinePieces, setDayMinutes, stepMinutes, tidyDay } from "../practice/plan";
import { getSettings, saveSettings } from "../storage";
import { confirmAction } from "./confirm";
import { h } from "./dom";
import { addablePieces, planTitle } from "./planPieces";
import { createPieceMenu } from "./practice/pieceMenu";

// A piece planned again starts with the minutes it last had, or 10.
export const startMinutes = (pieceId: string) => getSettings().lastTargets[pieceId] ?? 10;

const timeText = (minutes: number | undefined) => (minutes ? t.targetMinutes(minutes) : t.anyTime);

// The piece whose minutes are open to change, in the routine or on a day. Only one is at a time.
let editing = "";
export const lockMinutes = () => void (editing = "");

// A piece's minutes, in the routine, a suggested one and on a day alike: pressed, they open to − and +, in fives up to an hour, below 5 any
// time, and ✓ locks them again. Each step counts at once, so nothing's lost by leaving without ✓. The minutes are
// remembered for the piece. where: the routine, the suggested one, or the day. redraw: draws the plan again.
export function minutesEditor(where: string, pieceId: string, name: string, minutes: number | undefined, set: (minutes: number | undefined) => void, redraw: () => void) {
  const key = `${where} ${pieceId}`;
  // Drawing again makes new buttons, so the focus goes to the one that's there now.
  const focus = (button: string) => document.querySelector<HTMLElement>(`.plan-time[data-key="${CSS.escape(key)}"] .${button}`)?.focus();
  const button = (className: string, textContent: string, ariaLabel: string, press: () => void, next = className) =>
    h("button", {
      type: "button",
      className,
      textContent,
      ariaLabel,
      onclick() {
        press();
        focus(next);
      },
    });
  const toggle = (to: string) => () => {
    editing = to;
    redraw();
  };
  const step = (by: 1 | -1) => () => {
    const next = stepMinutes(minutes, by);
    if (next !== undefined) getSettings().lastTargets[pieceId] = next;
    set(next);
  };
  const element =
    editing === key
      ? h(
          "div",
          { className: "plan-time plan-stepper" },
          button("time-less", "−", t.lessTime(name), step(-1)),
          h("span", {}, timeText(minutes)),
          button("time-more", "+", t.moreTime(name), step(1)),
          button("time-set", "✓", t.setTime(name), toggle(""), "plan-target"),
        )
      : h("div", { className: "plan-time" }, button("plan-target", timeText(minutes), t.changeTime(name, timeText(minutes)), toggle(key), "time-more"));
  element.dataset.key = key;
  return element;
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
// as it's practised. Today and later days can be changed without changing the routine: a piece's minutes, pressed, are set
// for that day, ✕ skips a routine piece there, with Put back to undo it, and + adds a piece for that day only. Reset drops
// the changes.
export function planSection({ day, editable, pieces, practised, onChange }: Options) {
  const settings = getSettings();
  const plan = planOn(settings, day);
  const change = settings.dayChanges[day];
  const routine = routinePieces(settings.routines, day);
  const title = (pieceId: string) => planTitle(pieces, pieceId);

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
    const setHere = change?.added.some((piece) => piece.pieceId === pieceId) ?? false;
    const usual = routine.find((item) => item.pieceId === pieceId);
    const { status, percent } = planProgress(practised.get(pieceId) ?? 0, minutes);
    const met = status === "✓";
    const bar = h("span", { className: "plan-bar" }, h("span"));
    // The bar fills as the target is practised, brass, then blue once it's done.
    (bar.firstChild as HTMLElement).style.width = `${met ? 100 : percent}%`;
    const label = h("span", { className: "plan-name" }, name, ...(setHere && editable ? [h("small", { className: "plan-this-day" }, usual ? t.usually(timeText(usual.minutes).toLowerCase()) : t.thisDay)] : []));
    const setMinutes = (next: number | undefined) => {
      setDayMinutes(settings, day, pieceId, next);
      saveSettings();
      onChange();
    };
    const time = editable ? minutesEditor(day, pieceId, name, minutes, setMinutes, onChange) : h("span", { className: "plan-target" }, minutes ? t.targetMinutes(minutes) : "");
    // ✕ takes a piece added for the day off it, and skips a routine piece on that day.
    const remove = h("button", {
      type: "button",
      className: "plan-remove",
      textContent: "✕",
      ariaLabel: usual ? t.skipOnDay(name) : t.removeFromPlan(name),
      onclick: () =>
        edit((day) => {
          day.added = day.added.filter((piece) => piece.pieceId !== pieceId);
          if (usual) day.skipped.push(pieceId);
        }),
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
  const add = createPieceMenu(addablePieces().filter((piece) => !plan.some((planned) => planned.pieceId === piece.id) && !routine.some((item) => item.pieceId === piece.id)), "+", (picked) =>
    edit((day) => day.added.push({ pieceId: picked.id, minutes: startMinutes(picked.id) })),
  );
  Object.assign(add.button, { ariaLabel: t.addToDay });
  const reset = h("button", {
    type: "button",
    className: "ghost-button",
    textContent: t.resetDay,
    async onclick() {
      if (!(await confirmAction(t.resetDayConfirm, t.resetDay))) return;
      delete settings.dayChanges[day];
      saveSettings();
      onChange();
    },
  });
  const items = [...plan.map((piece) => item(piece.pieceId, piece.minutes)), ...skipped];
  return {
    total,
    list: items.length ? [h("ul", { className: "plan", ariaLabel: t.plan }, ...items)] : [h("p", { className: "plan-empty" }, t.nothingPlanned)],
    // Over the plan, so they stay put as it grows: Reset on a day that was changed, then +.
    tools: editable ? [...(change ? [reset] : []), add.button, add.menu] : [],
  };
}

import { localNumber, t } from "../i18n";
import { dayKey, piecesOn, planProgress } from "../practice/calendar";
import { planOn, type PlannedPiece } from "../practice/plan";
import { getSettings, loadLog, onLogged } from "../storage";
import { h } from "./dom";
import { planPieces, planTitle } from "./planPieces";

// Where the sidebar turns into a bar across the top, as in shell.css.
const WIDE = "(min-width: 901px)";
// A piece with no minutes set takes this share of the bar.
const UNTIMED_MINUTES = 5;

// The piece or exercise open now, lit in the plan.
let open: string | null = null;
let refresh = () => {};

// The plan was changed, in the Calendar or by a finished lesson.
export const refreshTodayPlan = () => refresh();
export function showInPlan(pieceId: string | null) {
  open = pieceId;
  refresh();
}
onLogged(() => refresh());

// Today's plan, in the sidebar on every screen, only there with a plan: the piece or exercise to play next, or the one
// being played, over one bar for the day. The bar has a part for each, as wide as its minutes, brass until it's done and
// then blue. Pressing the piece opens it, in the screen it's for, and the arrow shows the whole day, to pick another.
export function createTodayPlan(onPick: (planned: PlannedPiece) => void) {
  let whole = false;
  const top = h("div", { className: "plan-top" });
  const bar = h("div", { className: "plan-day", role: "img" });
  const list = h("div", { className: "plan-list" });
  const arrow = h("button", {
    type: "button",
    className: "plan-arrow",
    onclick() {
      whole = !whole;
      refresh();
    },
  });
  const element = h("div", { className: "today-plan" }, h("div", { className: "plan-head" }, top, arrow), bar, list);

  // On a phone it folds up again, out of the way of what it opened.
  function pick(planned: PlannedPiece) {
    if (!matchMedia(WIDE).matches) whole = false;
    onPick(planned);
  }

  refresh = () => {
    const today = dayKey(new Date());
    const pieces = planPieces();
    const practised = new Map(piecesOn(loadLog(), today).map((piece) => [piece.pieceId, piece.minutes]));
    // Pieces since deleted are left out.
    const plan = planOn(getSettings(), today)
      .filter(({ pieceId }) => pieces.some((piece) => piece.id === pieceId))
      .map((planned) => {
        const minutes = practised.get(planned.pieceId) ?? 0;
        // A piece with no target is done once it's practised at all.
        const { status, percent } = planProgress(minutes, planned.minutes);
        const done = status === "✓";
        return { planned, done, percent: done ? 100 : percent, minutes: localNumber(minutes, 0) };
      });
    type Item = (typeof plan)[number];
    const finished = plan.filter((item) => item.done).length;
    const row = ({ planned, done }: Item, before: HTMLElement, minutes: string) =>
      h(
        "button",
        { type: "button", className: `plan-row${done ? " done" : ""}`, ariaPressed: String(planned.pieceId === open), onclick: () => pick(planned) },
        before,
        h("span", { className: "plan-name" }, planTitle(pieces, planned.pieceId)),
        h("span", { className: "plan-minutes" }, minutes),
      );
    // How far a piece has got, as a ring that fills, then a tick.
    const ring = ({ done, percent }: Item) => {
      const element = h("span", { className: "plan-ring", ariaHidden: "true", textContent: done ? "✓" : "" });
      element.style.setProperty("--done", `${percent}%`);
      return element;
    };

    element.hidden = plan.length === 0;
    const playing = plan.find((item) => item.planned.pieceId === open && !item.done);
    const next = playing ?? plan.find((item) => !item.done);
    top.replaceChildren(
      whole
        ? h("p", { className: "plan-title" }, t.todaysPlan, h("span", {}, t.planDone(finished, plan.length)))
        : next
          ? row(next, h("span", { className: "plan-when" }, playing ? t.planNow : t.planNext), next.planned.minutes ? `${next.minutes}/${next.planned.minutes}` : "")
          : h("p", { className: "plan-title" }, t.planAllDone),
    );
    arrow.ariaExpanded = String(whole);
    arrow.ariaLabel = whole ? t.foldPlan : t.showPlan;
    bar.ariaLabel = t.planDone(finished, plan.length);
    bar.replaceChildren(
      ...plan.map(({ planned, done, percent }) => {
        const fill = h("span");
        fill.style.width = `${percent}%`;
        const part = h("span", { className: `plan-part${done ? " done" : ""}` }, fill);
        part.style.flexGrow = String(planned.minutes ?? UNTIMED_MINUTES);
        return part;
      }),
    );
    list.hidden = !whole;
    list.replaceChildren(...(whole ? plan.map((item) => row(item, ring(item), item.done ? t.done : item.planned.minutes ? t.minutesOf(item.minutes, item.planned.minutes) : "")) : []));
  };

  refresh();
  return element;
}

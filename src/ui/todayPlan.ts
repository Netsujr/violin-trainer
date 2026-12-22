import { localNumber, t } from "../i18n";
import { dayKey, piecesOn, planProgress } from "../practice/calendar";
import { planOn, type PlannedPiece } from "../practice/plan";
import { getSettings, loadLog, onLogged } from "../storage";
import { h } from "./dom";
import { planPieces, planTitle } from "./planPieces";

// Where the sidebar turns into a bar across the top, as in shell.css.
const WIDE = "(min-width: 901px)";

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

// Today's plan, in the sidebar on every screen: how much is done, then a row for each piece or exercise, with its
// minutes so far against its target and a thin bar, brass until it's done and then blue. Picking one opens it, in the
// screen it's for. Only there with a plan. It folds up, and on a phone starts that way, to one line.
export function createTodayPlan(onPick: (planned: PlannedPiece) => void) {
  const done = h("span");
  const list = h("div", { className: "plan-list" });
  const element = h("details", { className: "today-plan", open: matchMedia(WIDE).matches }, h("summary", { className: "plan-head" }, h("span", {}, t.todaysPlan), done), list);

  // On a phone it folds up again, out of the way of what it opened.
  function pick(planned: PlannedPiece) {
    if (!matchMedia(WIDE).matches) element.open = false;
    onPick(planned);
  }

  refresh = () => {
    const today = dayKey(new Date());
    const pieces = planPieces();
    // Pieces since deleted are left out.
    const plan = planOn(getSettings(), today).filter(({ pieceId }) => pieces.some((piece) => piece.id === pieceId));
    element.hidden = plan.length === 0;
    const practised = new Map(piecesOn(loadLog(), today).map((piece) => [piece.pieceId, piece.minutes]));
    let finished = 0;
    list.replaceChildren(
      ...plan.map((planned) => {
        const { pieceId, minutes: target } = planned;
        const minutes = practised.get(pieceId) ?? 0;
        // A piece with no target is done once it's practised at all.
        const { status, percent } = planProgress(minutes, target);
        const complete = status === "✓";
        if (complete) finished++;
        const bar = h("span", { className: "plan-bar" }, h("span", {}));
        (bar.firstChild as HTMLElement).style.width = `${complete ? 100 : percent}%`;
        return h(
          "button",
          { type: "button", className: `plan-row${complete ? " done" : ""}`, ariaPressed: String(pieceId === open), onclick: () => pick(planned) },
          h("span", { className: "plan-name" }, planTitle(pieces, pieceId)),
          h("span", { className: "plan-minutes" }, complete ? t.done : target ? t.minutesOf(localNumber(minutes, 0), target) : ""),
          bar,
        );
      }),
    );
    done.textContent = t.planDone(finished, plan.length);
  };

  refresh();
  return element;
}

import { localNumber, t } from "../i18n";
import { dayKey, piecesOn, planProgress } from "../practice/calendar";
import { planOn, type PlannedPiece } from "../practice/plan";
import { getSettings, loadLog, onLogged } from "../storage";
import { h } from "./dom";
import { planPieces, planTitle } from "./planPieces";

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

// Today's plan, in the bar across the top on every screen, only there with a plan: the piece or exercise to play next, or the one
// being played, over one bar for the day. The bar has a part for each, as wide as its minutes, brass until it's done and
// then blue. It's one button, and it opens the whole day under it, where pressing a piece opens it in the screen it's for.
export function createTodayPlan(onPick: (planned: PlannedPiece) => void) {
  const top = h("span", { className: "plan-top" });
  const bar = h("span", { className: "plan-day", role: "img" });
  const list = h("div", { className: "plan-list", popover: "auto" });
  const now = h("button", { type: "button", className: "plan-now", popoverTargetElement: list }, top, bar);
  const element = h("div", { className: "today-plan" }, now, list);
  // The list is above the page, so it's placed under the button each time it opens.
  list.addEventListener("beforetoggle", () => {
    const { left, bottom } = element.getBoundingClientRect();
    Object.assign(list.style, { left: `${left}px`, top: `${bottom + 6}px` });
  });

  function pick(planned: PlannedPiece) {
    list.hidePopover();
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
    // A piece not started yet shows its minutes alone, with no 0 in front.
    const time = ({ planned, done, percent, minutes }: Item) =>
      done ? t.done : planned.minutes ? (percent ? t.minutesOf(minutes, planned.minutes) : t.targetMinutes(planned.minutes)) : "";
    // How far a piece has got, as a ring that fills, then a tick.
    const ring = ({ done, percent }: Item) => {
      const element = h("span", { className: "plan-ring", ariaHidden: "true", textContent: done ? "✓" : "" });
      element.style.setProperty("--done", `${percent}%`);
      return element;
    };

    element.hidden = plan.length === 0;
    const playing = plan.find((item) => item.planned.pieceId === open && !item.done);
    const next = playing ?? plan.find((item) => !item.done);
    const when = () => h("span", { className: "plan-when" }, playing ? t.planNow : t.planNext);
    const name = ({ planned }: Item) => h("span", { className: "plan-name" }, planTitle(pieces, planned.pieceId));
    const minutes = (item: Item) => h("span", { className: "plan-minutes" }, time(item));
    top.replaceChildren(...(next ? [when(), name(next), minutes(next)] : [h("span", { className: "plan-name" }, t.planAllDone)]));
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
    list.replaceChildren(
      h("p", { className: "plan-title" }, t.todaysPlan, h("span", {}, t.planDone(finished, plan.length))),
      ...plan.map((item) =>
        h(
          "button",
          { type: "button", className: `plan-row${item.done ? " done" : ""}`, ariaPressed: String(item.planned.pieceId === open), onclick: () => pick(item.planned) },
          ring(item),
          name(item),
          item === next ? when() : "",
          minutes(item),
        ),
      ),
    );
  };

  refresh();
  return element;
}

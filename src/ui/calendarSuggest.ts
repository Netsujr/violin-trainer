import { localTitle, t } from "../i18n";
import type { Piece } from "../music/notes";
import { routineFrom } from "../practice/plan";
import { DAY_MINUTES, levelFrom, suggestRoutine, type DayMinutes, type Part, type Reason, type Suggestion } from "../practice/suggest";
import { allPieces, getSettings, loadLog, saveSettings } from "../storage";
import { weekdayToggles } from "./calendarRoutine";
import { confirmAction } from "./confirm";
import { h } from "./dom";
import { gauge } from "./gauge";
import { shortDay } from "./progress";
import { chipGroup } from "./toggles";

const title = (piece: Piece) => localTitle(piece.id, piece.title);

function reasonText(reason: Reason) {
  if (reason.why === "started") return t.suggest.started(reason.score);
  if (reason.why === "playedWell") return t.suggest.playedWell(shortDay(reason.day));
  return t.suggest.reasons[reason.why];
}

// A routine for the player's level, in the routine's place: the time there is, what the level comes from, and a piece
// for each part of the day, with why it's there and Swap for another. Nothing is saved until it's used.
export function suggestPanel(today: string, close: () => void) {
  const pieces = allPieces();
  const settings = getSettings();
  const log = loadLog();
  let minutes: DayMinutes = 25;
  const days = [true, true, true, true, true, false, false];
  const swaps: Partial<Record<Part, number>> = {};
  let suggestions: Suggestion[] = [];

  const { top, scores } = levelFrom(pieces, log);
  const level = h(
    "div",
    { className: "suggest-level" },
    ...(scores.length
      ? [
          h(
            "ul",
            { ariaLabel: t.suggest.scores },
            ...scores.map(({ piece, score, well }) => h("li", { className: well ? "well" : "" }, h("span", {}, title(piece)), gauge(piece), h("span", { className: "suggest-score" }, `${score}%`))),
          ),
        ]
      : []),
    h("p", {}, top ? t.suggest.levelFrom(title(top)) : t.suggest.noLevel),
  );

  const list = h("ul", { className: "plan", ariaLabel: t.suggest.name });
  const use = h("button", { type: "button", className: "start-button", textContent: t.suggest.use, onclick: () => void save() });

  function row({ part, piece, minutes, reason }: Suggestion) {
    const name = title(piece);
    const swap = h("button", {
      type: "button",
      className: "ghost-button",
      textContent: t.suggest.swap,
      ariaLabel: t.suggest.swapPiece(name),
      onclick() {
        swaps[part] = (swaps[part] ?? 0) + 1;
        render();
        // The line is drawn again, so the focus goes back to its Swap.
        list.querySelector<HTMLButtonElement>(`[data-part="${part}"] button`)?.focus();
      },
    });
    const item = h(
      "li",
      { className: "plan-item routine-idea" },
      h("span", { className: "suggest-part" }, part === "old" && reason.why === "warmUp" ? t.suggest.warmUp : t.suggest.parts[part]),
      h("span", { className: "plan-name" }, name),
      h("span", { className: "plan-target" }, t.targetMinutes(minutes)),
      // The scale follows the main piece's key.
      ...(part === "scale" ? [] : [swap]),
      h("span", { className: "suggest-reason" }, ...(part === "scale" ? [] : [gauge(piece)]), reasonText(reason)),
    );
    item.dataset.part = part;
    return item;
  }

  function render() {
    suggestions = suggestRoutine(pieces, log, settings.favorites, minutes, swaps);
    list.replaceChildren(...suggestions.map(row));
    use.disabled = !days.includes(true);
  }

  async function save() {
    const current = settings.routines.filter((routine) => routine.from <= today).at(-1)?.items ?? [];
    if (current.length && !(await confirmAction(t.suggest.replaceConfirm, t.replace))) return;
    const items = routineFrom(settings.routines, today);
    items.splice(0, items.length, ...suggestions.map(({ part, piece, minutes }) => ({ pieceId: piece.id, minutes, days: [...days], part })));
    saveSettings();
    close();
  }

  render();
  return [
    h("div", {}, h("h2", { className: "day-title" }, t.suggest.name), h("p", { className: "day-summary" }, t.suggest.hint)),
    h("p", { className: "dock-label" }, t.suggest.minutes),
    chipGroup(t.suggest.minutes, [...DAY_MINUTES], String, () => minutes, (picked) => {
      minutes = picked;
      render();
    }),
    h("p", { className: "dock-label" }, t.suggest.days),
    weekdayToggles(t.suggest.days, days, (day, on) => {
      days[day] = on;
      render();
    }),
    h("p", { className: "dock-label" }, t.suggest.level),
    level,
    h("div", { className: "day-plan" }, list),
    h("div", { className: "suggest-buttons" }, h("button", { type: "button", className: "ghost-button", textContent: t.cancel, onclick: close }), use),
  ];
}

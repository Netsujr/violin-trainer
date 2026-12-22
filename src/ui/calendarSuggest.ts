import { localTitle, t } from "../i18n";
import type { Piece } from "../music/notes";
import { routineFrom } from "../practice/plan";
import { DAY_MINUTES, levelFrom, suggestRoutine, type DayMinutes, type Part, type Reason, type Suggestion } from "../practice/suggest";
import { allPieces, getSettings, isScale, loadLog, saveSettings } from "../storage";
import { minutesEditor } from "./calendarPlan";
import { weekdayToggles } from "./calendarRoutine";
import { confirmAction } from "./confirm";
import { h } from "./dom";
import { gauge } from "./gauge";
import { createPieceMenu } from "./practice/pieceMenu";
import { shortDay } from "./progress";
import { chipGroup } from "./toggles";

type Idea = Omit<Suggestion, "minutes"> & { minutes?: number };

const title = (piece: Piece) => localTitle(piece.id, piece.title);

function reasonText(reason: Reason) {
  if (reason.why === "started") return t.suggest.started(reason.score);
  if (reason.why === "playedWell") return t.suggest.playedWell(shortDay(reason.day));
  return t.suggest.reasons[reason.why];
}

// A routine for the player's level, in the routine's place: the time there is, a piece for each part of
// the day, with why it's there, its minutes to change and Swap to choose another, then what the level comes from. Nothing
// is saved until it's used. redraw draws the whole calendar again, this list too, as only one piece's minutes are open at
// a time.
export function suggestPanel(today: string, redraw: () => void, close: () => void) {
  const pieces = allPieces();
  const settings = getSettings();
  const log = loadLog();
  let minutes: DayMinutes = 25;
  const days = [true, true, true, true, true, false, false];
  // The pieces the player chose with Swap, by id.
  let picks: Partial<Record<Part, string>> = {};
  // The minutes the player set for a part, in place of its share of the day's.
  let times: Partial<Record<Part, number | undefined>> = {};
  let suggestions: Idea[] = [];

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

  const dayTotal = h("span", { className: "plan-total" });
  const dayMinutes = chipGroup(t.suggest.minutes, [...DAY_MINUTES], String, () => minutes, (picked) => {
    minutes = picked;
    times = {};
    render();
  });
  const list = h("ul", { className: "plan", ariaLabel: t.suggest.name });
  const use = h("button", { type: "button", className: "start-button", textContent: t.suggest.use, onclick: () => void save() });

  function row({ part, piece, minutes, reason }: Idea) {
    const name = title(piece);
    // Swap opens the songs, less the ones already in the routine.
    const songs = pieces.filter((song) => !isScale(song) && !suggestions.some((other) => other.piece.id === song.id));
    const swap = createPieceMenu(songs, t.suggest.swap, (picked) => {
      // Chosen earlier for a part that a shorter day leaves out, the piece moves to this one.
      picks = { ...Object.fromEntries(Object.entries(picks).filter(([, id]) => id !== picked.id)), [part]: picked.id };
      render();
      // The line is drawn again, so the focus goes back to its Swap.
      list.querySelector<HTMLButtonElement>(`[data-part="${part}"] button`)?.focus();
    });
    Object.assign(swap.button, { className: "ghost-button", ariaLabel: t.suggest.swapPiece(name) });
    const item = h(
      "li",
      { className: "plan-item routine-idea" },
      h("span", { className: "suggest-part" }, part === "old" && reason.why === "warmUp" ? t.suggest.warmUp : t.suggest.parts[part]),
      h("span", { className: "plan-name" }, name),
      minutesEditor(
        "suggested",
        piece.id,
        name,
        minutes,
        (next) => {
          times[part] = next;
          redraw();
        },
        redraw,
      ),
      // The scale follows the main piece's key.
      ...(part === "scale" ? [] : [swap.button, swap.menu]),
      h("span", { className: "suggest-reason" }, ...(part === "scale" ? [] : [gauge(piece)]), reasonText(reason)),
    );
    item.dataset.part = part;
    return item;
  }

  function render() {
    suggestions = suggestRoutine(pieces, log, settings.favorites, minutes, picks).map((idea) => (idea.part in times ? { ...idea, minutes: times[idea.part] } : idea));
    // With minutes of the player's own the day may add up to none of the choices, so its total is named instead.
    const total = suggestions.reduce((sum, idea) => sum + (idea.minutes ?? 0), 0);
    [...dayMinutes.children].forEach((button, at) => (button.ariaPressed = String(DAY_MINUTES[at] === total)));
    dayTotal.textContent = DAY_MINUTES.some((choice) => choice === total) ? "" : t.targetMinutes(total);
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
  const elements = [
    h("div", {}, h("h2", { className: "day-title" }, t.suggest.name), h("p", { className: "day-summary" }, t.suggest.hint)),
    h(
      "div",
      { className: "suggest-options" },
      h(
        "div",
        {},
        h("p", { className: "dock-label" }, t.suggest.minutes, " ", dayTotal),
        dayMinutes,
      ),
      h(
        "div",
        {},
        h("p", { className: "dock-label" }, t.suggest.days),
        weekdayToggles(t.suggest.days, days, (day, on) => {
          days[day] = on;
          render();
        }),
      ),
    ),
    h("div", { className: "day-plan" }, list),
    h("div", { className: "suggest-buttons" }, h("button", { type: "button", className: "ghost-button", textContent: t.cancel, onclick: close }), use),
    h("p", { className: "dock-label" }, t.suggest.level),
    level,
  ];
  return { elements, render };
}

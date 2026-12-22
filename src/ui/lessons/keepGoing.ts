import { t } from "../../i18n";
import { keepPieces, weekAfter, type Lesson } from "../../practice/lessons";
import { dayChange, planOn } from "../../practice/plan";
import { getSettings, saveSettings } from "../../storage";
import { h } from "../dom";
import { planPieces, planTitle } from "../planPieces";
import { shortDay } from "../progress";
import { refreshTodayPlan } from "../todayPlan";
import { chipGroup, wordToggle } from "../toggles";

// A finished lesson's offer: what it taught, a few minutes a day for the week from tomorrow, on the days picked. It's
// added to those days alone, so the routine stays as it was and the week ends by itself.
export function keepGoing(lesson: Lesson, today: string) {
  const settings = getSettings();
  const week = weekAfter(today);
  const on = week.map(() => true);
  let minutes = 10;
  const pieces = planPieces();
  const element = h("section", { className: "week-goal keep-going" });
  const list = h("ul", { className: "keep-list" });
  const create = h("button", { type: "button", className: "start-button", textContent: t.lessons.keepCreate, onclick: save });

  const showList = () => list.replaceChildren(...keepPieces(lesson, minutes).map((planned) => h("li", {}, h("span", {}, planTitle(pieces, planned.pieceId)), h("span", { className: "week-minutes" }, t.targetMinutes(planned.minutes!)))));

  function save() {
    for (const day of week.filter((_, index) => on[index])) {
      // What the day already has stays as it's planned there.
      const planned = planOn(settings, day);
      const added = keepPieces(lesson, minutes).filter(({ pieceId }) => !planned.some((piece) => piece.pieceId === pieceId));
      if (added.length) dayChange(settings.dayChanges, day).added.push(...added);
    }
    saveSettings();
    refreshTodayPlan();
    show();
  }

  // The last day of a week already made, from the plan itself, so it's offered again once that week is over.
  const lastKept = () => [today, ...week].filter((day) => settings.dayChanges[day]?.added.some((piece) => piece.step)).at(-1);

  function show() {
    const last = lastKept();
    if (last) return element.replaceChildren(h("strong", {}, t.lessons.keepName), h("p", {}, `✓ ${t.lessons.keepAdded(shortDay(last))}`));
    showList();
    const dayNames = week.map((day) => new Date(`${day}T12:00`).toLocaleDateString(t.locale, { weekday: "short" }));
    element.replaceChildren(
      h("strong", {}, t.lessons.keepName),
      h("p", {}, t.lessons.keepHint),
      h("p", { className: "dock-label" }, t.suggest.minutes),
      chipGroup(t.suggest.minutes, Object.keys(lesson.keep).map(Number), String, () => minutes, (picked) => {
        minutes = picked;
        showList();
      }),
      h("p", { className: "dock-label" }, t.lessons.keepDays),
      h(
        "div",
        { role: "group", className: "segments", ariaLabel: t.lessons.keepDays },
        ...dayNames.map((name, index) =>
          wordToggle(name, on[index], (next) => {
            on[index] = next;
            create.disabled = !on.includes(true);
          }),
        ),
      ),
      list,
      create,
    );
  }
  show();
  return element;
}

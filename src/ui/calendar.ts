import { t } from "../i18n";
import { dayKey, minutesByDay, monthGrid, piecesOn, planDone, wholeMinutes } from "../practice/calendar";
import { planOn, type PlannedPiece } from "../practice/plan";
import { getSettings, loadLog } from "../storage";
import { createDayPanel } from "./calendarDay";
import { lockMinutes } from "./calendarPlan";
import { routineSection, type TakenOut } from "./calendarRoutine";
import { suggestPanel } from "./calendarSuggest";
import { h, type Screen } from "./dom";
import { planPieces } from "./planPieces";
import { refreshTodayPlan } from "./todayPlan";
import { chipGroup } from "./toggles";

const chevron = (path: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;

// This week, or a month with Month picked, over the routine and the day picked: each day's minutes and its plan, and
// tapping a day shows what was practised then. Plans come from the routine, and today and later days can be changed on
// their own; a past day shows which of its planned pieces were practised. open: opens a planned piece where it's played.
export function calendarScreen(open: (planned: PlannedPiece) => void): Screen {
  const settings = getSettings();
  const entries = loadLog();
  const pieces = planPieces();
  const minutes = minutesByDay(entries);
  const today = dayKey(new Date());
  // A day in the week or month shown, which moves with the arrows and with the day picked.
  let shown = new Date();
  let selected = today;
  let monthOpen = false;
  lockMinutes();

  const title = h("h1", { className: "calendar-month" });
  const grid = h("div", { className: "calendar-grid", role: "grid" });
  const day = createDayPanel({ entries, pieces, open, onChange: () => rerender() });
  const routine = h("section", { className: "day-details routine-panel" });
  const renderDay = () => day.render(selected, today);
  const takenOut: TakenOut[] = [];
  const renderRoutine = () => routine.replaceChildren(...routineSection(pieces, today, takenOut, () => rerender(), suggest));
  // A suggested routine opens in the routine's place, and stays there while days are picked, until it's used or cancelled.
  let suggested: ReturnType<typeof suggestPanel> | null = null;
  function suggest() {
    suggested = suggestPanel(today, () => rerender(), () => {
      suggested = null;
      lockMinutes();
      rerender();
    });
    routine.replaceChildren(...suggested.elements);
  }
  const previous = h("button", { type: "button", className: "ghost-button icon-only", innerHTML: chevron("m15 18-6-6 6-6"), onclick: () => move(-1) });
  const next = h("button", { type: "button", className: "ghost-button icon-only", innerHTML: chevron("m9 18 6-6-6-6"), onclick: () => move(1) });
  const range = chipGroup(t.screens.Calendar, [false, true], (month) => (month ? t.month : t.week), () => monthOpen, (month) => {
    monthOpen = month;
    renderMonth();
  });

  // The arrows move a week, or a month with Month picked.
  function move(by: number) {
    shown = monthOpen ? new Date(shown.getFullYear(), shown.getMonth() + by, 1) : new Date(shown.getFullYear(), shown.getMonth(), shown.getDate() + 7 * by);
    renderMonth();
  }

  // Back to today's week or month, with today picked.
  function goToday() {
    shown = new Date();
    selected = today;
    rerender();
  }

  // The week shown, Monday to Sunday, or the month's whole weeks; its title, "This week" for today's.
  function shownDays() {
    if (monthOpen) return { days: monthGrid(shown.getFullYear(), shown.getMonth()), name: shown.toLocaleDateString(t.locale, { month: "long", year: "numeric" }) };
    const monday = new Date(shown.getFullYear(), shown.getMonth(), shown.getDate() - ((shown.getDay() + 6) % 7));
    const days = Array.from({ length: 7 }, (_, at) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + at));
    const short = (day: Date) => day.toLocaleDateString(t.locale, { day: "numeric", month: "short" });
    return { days, name: days.some((day) => dayKey(day) === today) ? t.thisWeek : `${short(days[0])} – ${short(days[6])}` };
  }

  function renderMonth() {
    const { days, name } = shownDays();
    title.textContent = name;
    Object.assign(previous, { ariaLabel: monthOpen ? t.previousMonth : t.previousWeek, title: monthOpen ? t.previousMonth : t.previousWeek });
    Object.assign(next, { ariaLabel: monthOpen ? t.nextMonth : t.nextWeek, title: monthOpen ? t.nextMonth : t.nextWeek });
    const busiest = Math.max(1, ...days.map((day) => minutes.get(dayKey(day)) ?? 0));
    const weekdays = days.slice(0, 7).map((day) => h("span", { className: "calendar-weekday" }, day.toLocaleDateString(t.locale, { weekday: "short" })));
    const tiles = days.map((day) => {
        const key = dayKey(day);
        const played = minutes.get(key) ?? 0;
        const plan = planOn(settings, key);
        const planned = plan.length;
        const changed = key >= today && Boolean(settings.dayChanges[key]);
        // The day's plan: a block for each piece, full once done, half partway, all blue once the plan's done.
        const done = planned ? planDone(plan, new Map(piecesOn(entries, key).map((piece) => [piece.pieceId, piece.minutes]))) : null;
        const blocks = h(
          "span",
          { className: `calendar-plan${done?.share === 1 ? " done" : ""}` },
          ...(done ? [h("span", { className: "plan-blocks" }, ...done.shares.map((share) => h("i", { className: share === 1 ? "full" : share > 0 ? "half" : "" })))] : []),
        );
        // A day still to be practised says how long it's planned for, unless its pieces have no minutes.
        const target = key >= today && !played ? plan.reduce((sum, piece) => sum + (piece.minutes ?? 0), 0) : 0;
        const date = day.toLocaleDateString(t.locale, { weekday: "long", day: "numeric", month: "long" });
        const cell = h(
          "button",
          {
            type: "button",
            className: [
              "calendar-day",
              monthOpen && day.getMonth() !== shown.getMonth() && "other-month",
              key === today && "today",
              key === selected && "selected",
              played > 0 && "practised",
              // A day changed on its own, from today on, has a brass date.
              changed && "changed",
            ]
              .filter(Boolean)
              .join(" "),
            ariaLabel: [date, ...(played > 0 ? [`${wholeMinutes(played)} min`] : []), ...(done ? [t.planDoneOf(done.met, planned)] : []), ...(changed ? [t.changedDay.toLowerCase()] : [])].join(", "),
            ariaPressed: String(key === selected),
            onclick() {
              selected = key;
              shown = day;
              renderMonth();
              renderDay();
            },
          },
          h("span", { className: "calendar-date" }, String(day.getDate())),
          // At the bottom, the minutes in a small pill, then the plan's blocks, or a coming day's planned minutes.
          h("span", { className: "calendar-foot" }, ...(changed ? [h("span", { className: "calendar-changed" }, t.changedDay)] : []), ...(played > 0 ? [h("span", { className: "calendar-minutes" }, `${wholeMinutes(played)} min`)] : []), target ? h("span", { className: "calendar-target" }, t.targetMinutes(target)) : blocks),
        );
        // Busier days are a stronger brass.
        if (played > 0) cell.style.setProperty("--level", `${Math.round(15 + 50 * (played / busiest))}%`);
        cell.classList.toggle("busy", played / busiest > 0.5);
        return cell;
    });
    grid.replaceChildren(...weekdays, ...tiles);
  }

  function rerender() {
    renderMonth();
    if (suggested) suggested.render();
    else renderRoutine();
    renderDay();
    refreshTodayPlan();
  }

  rerender();

  return {
    element: h(
      "section",
      { className: "calendar" },
      h(
        "div",
        { className: "title-row" },
        title,
        h("div", { className: "title-tools" }, previous, next, h("button", { type: "button", className: "ghost-button", textContent: t.today, onclick: goToday }), range),
      ),
      h("div", { className: "calendar-month-grid" }, grid),
      // The routine first and widest, the day picked beside it.
      h("div", { className: "calendar-body" }, routine, day.element),
    ),
    leave() {},
  };
}

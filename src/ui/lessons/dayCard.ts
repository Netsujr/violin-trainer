import { localTitle, t } from "../../i18n";
import type { Piece } from "../../music/notes";
import { daysDone, daySteps, goalTries, isDone, type Lesson, type LessonStep } from "../../practice/lessons";
import { getSettings, loadLog } from "../../storage";
import { h } from "../dom";
import { keepGoing } from "./keepGoing";

const minutesOf = (steps: LessonStep[]) => steps.reduce((sum, step) => sum + (step.minutes ?? 0), 0);

type Options = { tabs: HTMLElement; lesson: Lesson; pieces: Piece[]; today: string; openDay: (day: number, steps: LessonStep[], step: number) => void };

// The lesson: its days, open on the next one to do, the day picked with its steps, playing and reading side by side, and
// what passes the lesson. Once every day is done, it offers to keep going for a week.
export function dayCard({ tabs, lesson, pieces, today, openDay }: Options) {
  const { lessonDone, lessonDays } = getSettings();
  const goalPiece = pieces.find((piece) => piece.id === lesson.goal.pieceId)!;
  const tries = goalTries(lesson, loadLog(), goalPiece);
  const done = daysDone(lesson, lessonDays, tries);
  const next = done.indexOf(false);
  const doneToday = Object.values(lessonDays).includes(today) || tries.good.has(today) || tries.missed.has(today);
  const words = t.lessons.lessons[lesson.number - 1];
  const element = h("div", { className: "week-card" });

  function stepList(name: string, steps: LessonStep[], all: LessonStep[], index: number) {
    return h(
      "div",
      {},
      h("h3", { className: "half-name" }, `${name}, ${minutesOf(steps)} min`),
      h(
        "ol",
        { className: "week-steps" },
        ...steps.map((step) => {
          const ticked = isDone(step, lessonDone, today);
          return h(
            "li",
            {},
            h(
              "button",
              { type: "button", className: `week-step${ticked ? " done" : ""}`, onclick: () => openDay(index, all, all.indexOf(step)) },
              h("span", { className: "week-tick", ariaHidden: "true" }, ticked ? "✓" : String(all.indexOf(step) + 1)),
              h("span", { className: "week-name" }, t.lessons.steps[step.id].name),
              h("span", { className: "week-minutes" }, ticked ? t.lessons.done : `${step.minutes} min`),
            ),
          );
        }),
      ),
    );
  }

  function goal() {
    const { score, bpm, days } = lesson.goal;
    const hint = tries.passed ? t.lessons.passed : tries.over ? t.lessons.moveOnAnyway : t.lessons.goal(localTitle(goalPiece.id, goalPiece.title), score, bpm, days);
    return h("div", { className: "week-goal" }, h("strong", {}, t.lessons.pass), h("p", {}, hint), ...(tries.over ? [] : [h("p", { className: "week-days" }, t.lessons.goalDays(tries.good.size, days))]));
  }

  function show(index: number) {
    const { playing, reading } = daySteps(lesson.days[index], tries);
    const steps = [...playing, ...reading];
    const undone = steps.findIndex((step) => !isDone(step, lessonDone, today));
    const started = steps.some((step) => lessonDone[step.id] === today);
    // A day finished today makes the next one tomorrow's, though it opens all the same.
    const hint = next < 0 ? t.lessons.allDone : doneToday && index === next ? t.lessons.tomorrow(index + 1) : lesson.days[index].kind === "free" ? t.lessons.freeHint : t.lessons.about(minutesOf(steps));
    element.replaceChildren(
      h("div", { className: "title-row" }, h("div", {}, h("h1", {}, t.screens.Lessons), h("p", { className: "title-caption" }, words.name)), tabs),
      h(
        "div",
        { className: "lesson-days" },
        ...lesson.days.map(({ kind }, at) =>
          h("button", { type: "button", className: `lesson-day${done[at] ? " done" : ""}`, ariaPressed: String(at === index), onclick: () => pick(at) }, h("strong", {}, `${done[at] ? "✓ " : ""}${t.lessons.day(at + 1)}`), h("span", {}, t.lessons.kinds[kind])),
        ),
      ),
      h(
        "div",
        { className: "day-head" },
        h("div", {}, h("h2", { className: "day-title" }, words.days[index]), h("p", { className: "week-hint" }, hint)),
        h("button", { type: "button", className: "start-button", textContent: undone < 0 || done[index] ? t.lessons.again : started ? t.lessons.carryOn : t.start, onclick: () => openDay(index, steps, Math.max(0, undone)) }),
      ),
      h("div", { className: "day-halves" }, stepList(t.lessons.playing, playing, steps, index), ...(reading.length ? [stepList(t.lessons.reading, reading, steps, index)] : [])),
      goal(),
      ...(next < 0 ? [keepGoing(lesson, today)] : []),
    );
  }

  function pick(index: number) {
    show(index);
    element.querySelector<HTMLElement>('.lesson-day[aria-pressed="true"]')?.focus();
  }

  show(next < 0 ? lesson.days.length - 1 : next);
  return element;
}

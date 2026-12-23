import { localTitle, t } from "../../i18n";
import type { Piece } from "../../music/notes";
import { daysDone, daySteps, goalTries, isDone, type Lesson, type LessonStep } from "../../practice/lessons";
import { getSettings, loadLog } from "../../storage";
import { h } from "../dom";
import { shortDay } from "../progress";
import { keepGoing } from "./keepGoing";
import { dayName, lessonName, stepWords } from "./words";

const minutesOf = (steps: LessonStep[]) => steps.reduce((sum, step) => sum + (step.minutes ?? 0), 0);

type Options = {
  lesson: Lesson;
  // The lesson the player is on, to go to from a finished one.
  current: Lesson;
  pieces: Piece[];
  today: string;
  openDay: (day: number, steps: LessonStep[], step: number) => void;
  openLesson: (lesson: Lesson) => void;
};

// A lesson: its days, open on the next one to do, with the score of those played for one, then the day picked with its
// steps, playing and reading side by side. Beside them is what passes the lesson. Once every day is done, it offers the
// one the player is on, and to keep this one going for a week.
export function dayCard({ lesson, current, pieces, today, openDay, openLesson }: Options) {
  const { lessonDone, lessonDays } = getSettings();
  const goalPiece = pieces.find((piece) => piece.id === lesson.goal.pieceId)!;
  const tries = goalTries(lesson, loadLog(), goalPiece);
  const done = daysDone(lesson, lessonDays, tries);
  const next = done.indexOf(false);
  const doneToday = Object.values(lessonDays).includes(today) || tries.good.has(today) || tries.missed.has(today);
  const element = h("div", { className: "week-card" });
  // The scores of the days played well enough, in order, one for each day to score.
  const scores = [...tries.good.values()];
  const scoreOf = (index: number) => (lesson.days[index].kind === "score" ? scores[lesson.days.slice(0, index).filter(({ kind }) => kind === "score").length] : undefined);

  function stepList(name: string, steps: LessonStep[], all: LessonStep[], index: number) {
    return h(
      "div",
      {},
      h("h4", { className: "half-name" }, `${name}, ${minutesOf(steps)} min`),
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
              h("span", { className: "week-name" }, stepWords(step, pieces).name),
              h("span", { className: "week-minutes" }, ticked ? t.lessons.done : `${step.minutes} min`),
            ),
          );
        }),
      ),
    );
  }

  // What passes the lesson: its piece, and a box for each good day it takes, with the score once there is one.
  function goal() {
    const { score, bpm, days } = lesson.goal;
    // The latest day it was tried and didn't go well enough, unless a good one came after it.
    const last = [...tries.missed].at(-1);
    const lastGood = [...tries.good.keys()].at(-1) ?? "";
    return h(
      "div",
      { className: "week-goal" },
      h("p", { className: "dock-label" }, t.lessons.pass),
      h("strong", { className: "goal-piece" }, localTitle(goalPiece.id, goalPiece.title)),
      h("p", {}, tries.passed ? t.lessons.passed : tries.over ? t.lessons.moveOnAnyway : t.lessons.goal(score, bpm, days)),
      h(
        "div",
        { className: "good-days" },
        ...Array.from({ length: days }, (_, index) => {
          const [day, percent] = [...tries.good][index] ?? [];
          return h("div", { className: day ? "done" : "" }, h("strong", {}, day ? `${percent}%` : "–"), h("span", {}, day ? `✓ ${shortDay(day)}` : t.lessons.goalDay(index + 1)));
        }),
      ),
      ...(last && last[0] > lastGood && !tries.over ? [h("p", { className: "last-try" }, t.lessons.lastTry(last[1], shortDay(last[0])))] : []),
    );
  }

  function show(index: number) {
    const { playing, reading } = daySteps(lesson.days[index], tries);
    const steps = [...playing, ...reading];
    const undone = steps.findIndex((step) => !isDone(step, lessonDone, today));
    const started = steps.some((step) => lessonDone[step.id] === today);
    // A day finished today makes the next one tomorrow's, though it opens all the same, with a quieter button.
    const early = doneToday && index === next;
    const hint = next < 0 ? t.lessons.allDone + (current !== lesson ? "" : ` ${t.lessons.notWritten(lesson.number + 1)}`) : early ? `✓ ${t.lessons.tomorrow(index + 1)}` : lesson.days[index].kind === "free" ? t.lessons.freeHint : t.lessons.about(minutesOf(steps));
    const again = undone < 0 || done[index];
    element.replaceChildren(
      h(
        "div",
        { className: "lesson-main" },
        h("div", { className: "lesson-name" }, h("h2", {}, lessonName(lesson)), ...(next < 0 && current !== lesson ? [h("button", { type: "button", className: "start-button", textContent: t.lessons.goTo(current.number), onclick: () => openLesson(current) })] : [])),
        h(
          "div",
          { className: "lesson-days" },
          ...lesson.days.map(({ kind }, at) =>
            h(
              "button",
              { type: "button", className: `lesson-day${done[at] ? " done" : ""}`, ariaPressed: String(at === index), onclick: () => pick(at) },
              h("strong", {}, `${done[at] ? "✓ " : ""}${t.lessons.day(at + 1)}`),
              h("span", {}, t.lessons.kinds[kind] + (scoreOf(at) === undefined ? "" : ` ${scoreOf(at)}%`)),
            ),
          ),
        ),
        h(
          "div",
          { className: "day-head" },
          h("div", {}, h("h3", { className: "day-title" }, dayName(lesson, index)), h("p", { className: "week-hint" }, hint)),
          h("button", {
            type: "button",
            className: early || again ? "ghost-button" : "start-button",
            textContent: early ? t.lessons.early : again ? t.lessons.again : started ? t.lessons.carryOn : t.start,
            onclick: () => openDay(index, steps, Math.max(0, undone)),
          }),
        ),
        h("div", { className: "day-halves" }, stepList(t.lessons.playing, playing, steps, index), ...(reading.length ? [stepList(t.lessons.reading, reading, steps, index)] : [])),
      ),
      h("aside", { className: "lesson-side" }, goal(), ...(next < 0 ? [keepGoing(lesson, today)] : [])),
    );
  }

  function pick(index: number) {
    show(index);
    element.querySelector<HTMLElement>('.lesson-day[aria-pressed="true"]')?.focus();
  }

  show(next < 0 ? lesson.days.length - 1 : next);
  return element;
}

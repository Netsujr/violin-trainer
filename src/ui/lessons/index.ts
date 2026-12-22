import { localTitle, t } from "../../i18n";
import { dayKey } from "../../practice/calendar";
import { finishesStep, goalDays, isDone, LESSONS, type LessonStep } from "../../practice/lessons";
import { getSettings, lendSettings, lessonPieces, loadLog, onLogged, returnSettings, saveSettings } from "../../storage";
import { h, type Screen } from "../dom";
import { listenScreen } from "../listen";
import { practiceScreen } from "../practice";
import { refreshMetronome } from "../practice/options";
import { quizScreen } from "../quiz";
import { howTo } from "./howTo";
import { tuneStep } from "./tuneStep";

// The step last open, and on which day, to come back to it the same day.
let left: { day: string; step: number } | null = null;

// Lessons: the week's card, then one step at a time in the same tab, each bringing in the tool it needs, set up for it.
// Next closes the tool and opens the next step's. A step is ticked once it's done, but Next never waits for that.
export function lessonsScreen(): Screen {
  // ponytail: one week written so far, so it's always the one shown. Pick the first not passed once there are two.
  const lesson = LESSONS[0];
  const { steps } = lesson;
  const { lessonDone } = getSettings();
  const pieces = lessonPieces();
  const pieceOf = (id: string) => pieces.find((piece) => piece.id === id);
  const today = dayKey(new Date());
  const done = (step: LessonStep) => isDone(step, lessonDone, today);

  const element = h("section", { className: "lessons fills-window" });
  let current: number | null = null;
  let tool: Screen | null = null;
  let showTicks = () => {};

  function finish(step: LessonStep) {
    lessonDone[step.id] = today;
    saveSettings();
    showTicks();
  }
  const stopLogging = onLogged((entry) => {
    const step = current === null ? null : steps[current];
    if (step && finishesStep(step, entry, pieceOf(entry.pieceId))) finish(step);
  });

  function build(step: LessonStep): Screen {
    if (step.tool === "howTo") return { element: howTo(step.picture, t.lessons.steps[step.id].points!), leave() {} };
    if (step.tool === "tune") return tuneStep(step.strings, () => finish(step));
    if (step.tool === "quiz") return quizScreen(() => finish(step));
    if (step.tool === "practice") return practiceScreen(step.pieceId);
    return listenScreen(() => {});
  }

  // The tool is closed, saving what it was doing, and the player's own settings come back, before anything else opens.
  // One change at a time, so pressing Next quickly never leaves two tools listening.
  let changing = Promise.resolve();
  let turn = 0;
  function change(then: () => void) {
    const mine = ++turn;
    changing = changing.then(async () => {
      const closing = tool;
      tool = null;
      await closing?.leave();
      returnSettings();
      refreshMetronome();
      if (mine !== turn) return;
      then();
      // On a phone, a step can be left from far down the page.
      scrollTo(0, 0);
    });
    return changing;
  }

  const openCard = () =>
    change(() => {
      current = left = null;
      showCard();
    });

  const openStep = (index: number) =>
    change(() => {
      const step = steps[index];
      current = index;
      left = { day: today, step: index };
      // Practice remembers its piece, which should stay the player's own.
      if ("settings" in step) lendSettings({ ...step.settings, lastPieceId: undefined });
      refreshMetronome();
      showStep(step, index);
    });

  // The week: what it's for, its steps with today's ticks, and how far it is from moving on.
  function showCard() {
    const next = steps.findIndex((step) => !done(step));
    const started = steps.some((step) => lessonDone[step.id] === today);
    const days = goalDays(lesson, loadLog(), pieceOf(lesson.goal.pieceId));
    const { score, bpm, days: needed } = lesson.goal;
    const words = t.lessons.weeks[lesson.week - 1];
    showTicks = () => {};
    element.replaceChildren(
      h(
        "div",
        { className: "week-card" },
        h("div", { className: "title-row" }, h("div", {}, h("p", { className: "title-caption" }, t.lessons.week(lesson.week)), h("h1", {}, words.name)), h("div", { className: "title-tools" }, h("button", { type: "button", className: "start-button", textContent: next < 0 ? t.lessons.again : started ? t.lessons.carryOn : t.start, onclick: () => openStep(Math.max(0, next)) }))),
        h("p", { className: "week-hint" }, next < 0 ? t.lessons.allDone : t.lessons.today(steps.reduce((sum, step) => sum + step.minutes, 0))),
        h(
          "ol",
          { className: "week-steps" },
          ...steps.map((step, index) =>
            h(
              "li",
              {},
              h(
                "button",
                { type: "button", className: `week-step${done(step) ? " done" : ""}`, onclick: () => openStep(index) },
                h("span", { className: "week-tick", ariaHidden: "true" }, done(step) ? "✓" : String(index + 1)),
                h("span", { className: "week-name" }, t.lessons.steps[step.id].name),
                h("span", { className: "week-minutes" }, done(step) ? t.lessons.done : `${step.minutes} min`),
              ),
            ),
          ),
        ),
        h("div", { className: "week-goal" }, h("strong", {}, t.lessons.moveOn), h("p", {}, days < needed ? t.lessons.goal(localTitle(lesson.goal.pieceId, pieceOf(lesson.goal.pieceId)!.title), score, bpm, needed) : t.lessons.passed), h("p", { className: "week-days" }, t.lessons.goalDays(days, needed))),
      ),
    );
  }

  // A step: a slim bar with the way back to the week's steps, its name, what to do in a line, Back and Next, over its
  // tool.
  function showStep(step: LessonStep, index: number) {
    const words = t.lessons.steps[step.id];
    const last = index === steps.length - 1;
    const tick = h("span", { className: "lesson-tick", ariaLive: "polite" });
    const next = h("button", { type: "button", textContent: last ? t.lessons.finish : t.lessons.next, onclick: () => (last ? openCard() : openStep(index + 1)) });
    const dots = h("div", { className: "lesson-dots", ariaHidden: "true" }, ...steps.map(() => h("span")));
    showTicks = () => {
      tick.textContent = done(step) ? `✓ ${t.lessons.done}` : "";
      next.className = done(step) ? "start-button" : "ghost-button";
      steps.forEach((each, at) => (dots.children[at].className = `${done(each) ? "done" : ""}${at === index ? " here" : ""}`));
    };
    // Reading a how-to card is all there is to it.
    if (step.tool === "howTo") finish(step);
    showTicks();
    tool = build(step);
    element.replaceChildren(
      h(
        "div",
        { className: "lesson-bar" },
        dots,
        h("div", { className: "lesson-title" }, h("button", { type: "button", className: "lesson-week", textContent: `‹ ${t.lessons.week(lesson.week)}: ${t.lessons.weeks[lesson.week - 1].name}`, onclick: openCard }), h("h1", {}, words.name), h("p", {}, `${t.lessons.stepOf(index + 1, steps.length)} · ${step.minutes} min`), tick),
        h("div", { className: "lesson-moves" }, ...(index ? [h("button", { type: "button", className: "ghost-button", textContent: t.lessons.back, onclick: () => openStep(index - 1) })] : []), next),
        h("p", { className: "lesson-tip" }, words.tip),
      ),
      h("div", { className: "lesson-tool" }, tool.element),
    );
  }

  if (left?.day === today) openStep(left.step);
  else showCard();

  return {
    element,
    tempoChanged: () => tool?.tempoChanged?.(),
    ownsMetronome: () => tool?.ownsMetronome?.() ?? false,
    async leave() {
      await change(() => {});
      stopLogging();
    },
  };
}

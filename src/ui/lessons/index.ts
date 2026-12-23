import { t } from "../../i18n";
import { dayKey } from "../../practice/calendar";
import { QUIZ } from "../../practice/exercises";
import { currentLesson, dayId, daysDone, finishesStep, goalTries, isDone, LESSONS, lessonStep, type Lesson, type LessonStep, type StepId } from "../../practice/lessons";
import { allPieces, getSettings, lendSettings, lessonPieces, loadLog, onLogged, returnSettings, saveSettings } from "../../storage";
import { h, type Screen } from "../dom";
import { listenScreen } from "../listen";
import { practiceScreen } from "../practice";
import { refreshMetronome } from "../practice/options";
import { quizScreen } from "../quiz";
import { showInPlan } from "../todayPlan";
import { screenTabs } from "../toggles";
import { chooseStep } from "./chooseStep";
import { dayCard } from "./dayCard";
import { howTo } from "./howTo";
import { lessonMap, lessonStrip, STRIP_ALONE } from "./picker";
import { seeStep } from "./seeStep";
import { tuneStep } from "./tuneStep";
import { dayName, stepWords } from "./words";

// The lesson open, when it was picked, to come back to. Until then it's the one the player is on.
let picked: Lesson | null = null;
// The steps open: a lesson day's, or one alone, picked from today's plan, which has no day.
type Open = { day?: number; steps: LessonStep[]; at: number };
// The step last open, and on which date, to come back to it the same day.
let left: ({ date: string } & Open) | null = null;

// Lessons: a strip of them once there are two, the days of the one open, then one step at a time in the same tab, each
// bringing in the tool it needs, set up for it. Next closes the tool and opens the next step's. A step is ticked once it's done, but Next never waits for that.
// Free quiz, beside the lesson by the title, is the quiz with any notes. first opens on a step alone, or on the quiz.
export function lessonsScreen(first?: StepId | "quiz"): Screen {
  const { lessonDone, lessonDays } = getSettings();
  const pieces = [...lessonPieces(), ...allPieces()];
  const today = dayKey(new Date());
  const done = (step: LessonStep) => isDone(step, lessonDone, today);

  // Finished once every day is done, whether it was passed or it was time to move on.
  const isFinished = (each: Lesson) => daysDone(each, lessonDays, goalTries(each, loadLog(), pieces.find(({ id }) => id === each.goal.pieceId))).every(Boolean);
  let lesson = picked ?? currentLesson(LESSONS, isFinished);

  const element = h("section", { className: "lessons fills-window" });
  let current: LessonStep | null = null;
  let tool: Screen | null = null;
  let showTicks = () => {};

  function finish(step: LessonStep) {
    lessonDone[step.id] = today;
    saveSettings();
    showTicks();
  }
  const stopLogging = onLogged((entry) => {
    if (current && finishesStep(current, entry, pieces.find((piece) => piece.id === entry.pieceId))) finish(current);
  });

  function build(step: LessonStep): Screen {
    const { points } = stepWords(step, pieces);
    if (step.tool === "howTo") return { element: howTo(step.picture, points!), leave() {} };
    if (step.tool === "see") return seeStep(step.notes, points!);
    if (step.tool === "tune") return tuneStep(step.strings, () => finish(step));
    if (step.tool === "quiz") return quizScreen();
    if (step.tool === "practice") return practiceScreen(step.pieceId);
    if (step.tool === "choose") return chooseStep(step.notes, step.beats);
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
      current = null;
      returnSettings();
      refreshMetronome();
      if (mine !== turn) return;
      showInPlan(null);
      then();
      // On a phone, a step can be left from far down the page.
      scrollTo(0, 0);
    });
    return changing;
  }

  // The lesson and Free quiz, beside the title of both.
  const tabs = (shown: "lesson" | "quiz") =>
    screenTabs(t.screens.Lessons, ["lesson", "quiz"] as const, (tab) => (tab === "quiz" ? t.freeQuiz : t.lessons.lesson(lesson.number)), () => shown, (tab) => (tab === "quiz" ? openQuiz() : openCard()));

  // The lesson open, with the strip to pick another, or, with all, the list of them all in its place.
  const openCard = (all = false) =>
    change(() => {
      left = null;
      showTicks = () => {};
      const current = currentLesson(LESSONS, isFinished);
      const options = { lessons: LESSONS, open: lesson, current, isFinished, pick: openLesson };
      const card = () => dayCard({ lesson, current, pieces, today, openDay: (day, steps, at) => openStep({ day, steps, at }), openLesson });
      element.replaceChildren(
        h(
          "div",
          { className: "title-row" },
          h("h1", {}, t.screens.Lessons),
          tabs("lesson"),
          ...(LESSONS.length > STRIP_ALONE ? [h("button", { type: "button", className: "ghost-button all-lessons", textContent: all ? t.lessons.backToLesson(lesson.number) : t.lessons.all(LESSONS.length), onclick: () => openCard(!all) })] : []),
        ),
        ...(all ? [lessonMap(options, pieces)] : [...(LESSONS.length > 1 ? [lessonStrip(options)] : []), card()]),
      );
      element.querySelector(".lesson-strip .open")?.scrollIntoView({ inline: "center", block: "nearest" });
    });

  function openLesson(another: Lesson) {
    picked = lesson = another;
    void openCard().then(() => element.querySelector<HTMLElement>(".lesson-strip .open")?.focus());
  }

  const openQuiz = () =>
    change(() => {
      left = null;
      showTicks = () => {};
      tool = quizScreen(tabs("quiz"));
      showInPlan(QUIZ.id);
      element.replaceChildren(tool.element);
    });

  const openStep = (open: Open) =>
    change(() => {
      const step = open.steps[open.at];
      current = step;
      left = { date: today, ...open };
      // Practice remembers its piece, which should stay the player's own.
      if ("settings" in step) lendSettings({ ...step.settings, lastPieceId: undefined });
      refreshMetronome();
      showStep(step, open);
    });

  // The last step's Finish: the day is gone through. A day to score is done by its score alone.
  function finishDay({ day }: Open) {
    if (day !== undefined && lesson.days[day].kind !== "score") {
      lessonDays[dayId(lesson, day)] = today;
      saveSettings();
    }
    openCard();
  }

  // A step: a slim bar with the way back to the lesson, its name, what to do in a line, Back and Next, over its tool.
  function showStep(step: LessonStep, open: Open) {
    const { steps, at } = open;
    const words = stepWords(step, pieces);
    const last = at === steps.length - 1;
    const tick = h("span", { className: "lesson-tick", ariaLive: "polite" });
    const next = h("button", { type: "button", textContent: last ? t.lessons.finish : t.lessons.next, onclick: () => (last ? finishDay(open) : openStep({ ...open, at: at + 1 })) });
    const dots = h("div", { className: "lesson-dots", ariaHidden: "true" }, ...steps.map(() => h("span")));
    showTicks = () => {
      tick.textContent = done(step) ? `✓ ${t.lessons.done}` : "";
      next.className = done(step) ? "start-button" : "ghost-button";
      steps.forEach((each, index) => (dots.children[index].className = `${done(each) ? "done" : ""}${index === at ? " here" : ""}`));
    };
    // Seeing a card is all there is to it.
    if (step.tool === "howTo" || step.tool === "see") finish(step);
    showTicks();
    tool = build(step);
    const place = [...(steps.length > 1 ? [t.lessons.stepOf(at + 1, steps.length)] : []), ...(step.minutes ? [`${step.minutes} min`] : [])].join(" · ");
    const back = [t.lessons.lesson(lesson.number), ...(open.day === undefined ? [] : [`${t.lessons.day(open.day + 1)}: ${dayName(lesson, open.day)}`])].join(" · ");
    element.replaceChildren(
      h(
        "div",
        { className: "lesson-bar" },
        dots,
        h("div", { className: "lesson-title" }, h("button", { type: "button", className: "lesson-week", textContent: `‹ ${back}`, onclick: () => openCard() }), h("h1", {}, words.name), h("p", {}, place), tick),
        h("div", { className: "lesson-moves" }, ...(at ? [h("button", { type: "button", className: "ghost-button", textContent: t.lessons.back, onclick: () => openStep({ ...open, at: at - 1 }) })] : []), next),
        h("p", { className: "lesson-tip" }, words.tip),
      ),
      h("div", { className: "lesson-tool" }, tool.element),
    );
  }

  if (first === "quiz") openQuiz();
  else if (first) openStep({ steps: [lessonStep(first)], at: 0 });
  else if (left?.date === today) openStep(left);
  else openCard();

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

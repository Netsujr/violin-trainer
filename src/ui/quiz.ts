import { playNotes } from "../audio/reference";
import { localNumber, t } from "../i18n";
import { noteLabels } from "../music/notes";
import { QUIZ } from "../practice/exercises";
import { buildEntry, scorePercent } from "../practice/log";
import { Session } from "../practice/session";
import { appendLog, getSettings, saveSettings } from "../storage";
import { h, type Screen } from "./dom";
import { askedNotes, GAME_NOTES, LEVELS, nextTargets } from "./guesser";
import { openGuessResults } from "./guessResults";
import { dockOption } from "./panels";
import { createStaff } from "./staff";
import { chipGroup, SPEAKER_ICON } from "./toggles";

// After an answer the next note comes soon when it was right, and later when it was wrong, to take in the right one.
const NEXT_RIGHT_MS = 1000;
const NEXT_WRONG_MS = 2500;
const NOTE_MS = 1500;
const CHOICE_COUNTS = [3, 4, 6];

const nameOf = (pitch: string) => noteLabels(pitch).letter;

// The notes to pick from, count of them: the answer and others from the level's, in random order. Notes an octave apart
// share a name, so only one of them can be a choice.
export function quizChoices(answer: string, pool: string[], count: number, random = Math.random) {
  const byName = new Map(pool.map((pitch) => [nameOf(pitch), pitch]));
  byName.delete(nameOf(answer));
  const others = [...byName.values()];
  const choices = Array.from({ length: count - 1 }, () => others.splice(Math.floor(random() * others.length), 1)[0]);
  choices.splice(Math.floor(random() * count), 0, answer);
  return choices;
}

// Reading notes away from the violin: a note shows on the staff, Hear the note or a tap on the staff sounds it, and the
// player taps one of three or more names. Once answered it sounds, so its sound, name and place on the staff go
// together. It fills the window, as Listen does, with the settings docked at the bottom. A game is ten notes, then a
// dialog says how it went, with Play again, and it goes in the log with its score. The level is the note guesser's.
// tabs, by the title, go back to the lesson.
export function quizScreen(tabs?: HTMLElement): Screen {
  const settings = getSettings();
  const staff = createStaff();
  staff.centre(true);
  let answer = "";
  // The game's answers so far, each right or not.
  let results: boolean[] = [];
  let answered = false;
  // The game being played, for the log.
  let game = new Session(QUIZ, performance.now());
  // When the note came up, and how long each answer took, this game.
  let upSince = 0;
  let msPerNote: number[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopSound: (() => void) | null = null;

  // The game as ten circles: a ✓ or ✗ for each note answered, and the one being asked in brass.
  const marks = h("div", { className: "quiz-marks", role: "img" });
  const rightCount = () => results.filter(Boolean).length;
  function showMarks() {
    marks.replaceChildren(...Array.from({ length: GAME_NOTES }, (_, index) => h("span", { className: index === results.length ? "now" : index > results.length ? "" : results[index] ? "right" : "wrong" }, index < results.length ? (results[index] ? "✓" : "✗") : "")));
    marks.ariaLabel = `${t.noteOf(Math.min(results.length + 1, GAME_NOTES), GAME_NOTES)}. ${t.guessed(rightCount(), results.length)}`;
  }
  const ask = h("p", { className: "quiz-ask", textContent: t.quizAsk });
  const answers = h("div", { className: "quiz-answers" });
  const again = h("button", { type: "button", className: "ghost-button", textContent: t.playAgain, onclick: () => restart() });
  const hear = h("button", { type: "button", className: "ghost-button", onclick: () => sound() }, h("span", { className: "icon", innerHTML: SPEAKER_ICON }), t.hearNote);
  staff.element.addEventListener("click", () => sound());

  function sound() {
    stopSound?.();
    stopSound = playNotes([{ pitch: answer, beats: 1 }], NOTE_MS, () => (stopSound = null));
  }

  function next() {
    answer = nextTargets(1, askedNotes(), answer || undefined)[0];
    answered = false;
    staff.draw([{ pitch: answer }], -1);
    // In the middle of its box, which on a computer can be taller than the sheet, rather than at the bottom as Listen keeps it.
    staff.element.querySelector("svg")!.setAttribute("preserveAspectRatio", "xMidYMid meet");
    answers.replaceChildren(
      ...quizChoices(answer, askedNotes(), settings.quizChoices).map((pitch) => {
        const { solfege, letter } = noteLabels(pitch);
        const button: HTMLButtonElement = h("button", { type: "button", className: "quiz-answer", value: letter, onclick: () => pick(button) }, h("strong", {}, solfege), h("span", {}, letter));
        return button;
      }),
    );
    showMarks();
    upSince = performance.now();
  }

  // The answer tapped turns red when wrong, and the right one blue either way.
  function pick(button: HTMLButtonElement) {
    if (answered) return;
    answered = true;
    const correct = button.value === nameOf(answer);
    msPerNote.push(performance.now() - upSince);
    results.push(correct);
    answers.querySelectorAll<HTMLButtonElement>(".quiz-answer").forEach((choice) => choice.classList.toggle("right", choice.value === nameOf(answer)));
    button.classList.toggle("wrong", !correct);
    showMarks();
    sound();
    timer = setTimeout(() => (results.length === GAME_NOTES ? finish() : next()), correct ? NEXT_RIGHT_MS : NEXT_WRONG_MS);
  }

  // The game's end: its score, how long the answers took in all and each, and the level.
  function finish() {
    again.hidden = false;
    const seconds = msPerNote.reduce((sum, ms) => sum + ms, 0) / 1000;
    const words = [t.guessTime(localNumber(seconds, 1), localNumber(seconds / GAME_NOTES, 1)), ...(settings.lessonNotes ? [] : [t.levels[settings.guesserLevel]])];
    game.exerciseScore = scorePercent(rightCount(), GAME_NOTES);
    appendLog(buildEntry(game, performance.now()));
    openGuessResults(t.guessed(rightCount(), GAME_NOTES), words, restart);
  }

  function restart() {
    clearTimeout(timer);
    [results, msPerNote] = [[], []];
    game = new Session(QUIZ, performance.now());
    again.hidden = true;
    next();
  }

  // The level, with which notes it draws from under it, and how many names to pick from. Changing either starts a new
  // game.
  const levelHint = h("p", { className: "dock-caption" });
  const showLevel = () => (levelHint.textContent = t.levelHints[settings.guesserLevel]);
  const levels = chipGroup(t.level, LEVELS, (level) => t.levels[level], () => settings.guesserLevel, (level) => {
    settings.guesserLevel = level;
    saveSettings();
    showLevel();
    restart();
  });
  const choices = chipGroup(t.choices, CHOICE_COUNTS, String, () => settings.quizChoices, (count) => {
    settings.quizChoices = count;
    saveSettings();
    restart();
  });
  showLevel();
  restart();

  return {
    element: h(
      "section",
      { className: "quiz fills-window" },
      h("div", { className: "title-row" }, h("h1", {}, t.screens.Lessons), ...(tabs ? [tabs] : []), marks, h("div", { className: "title-tools" }, again)),
      h("div", { className: "quiz-card" }, ask, staff.element, hear),
      answers,
      h("div", { className: "dock" }, dockOption(t.level, levels, levelHint), dockOption(t.choices, choices)),
    ),
    leave() {
      clearTimeout(timer);
      stopSound?.();
    },
  };
}

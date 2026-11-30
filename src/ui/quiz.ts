import { playNotes } from "../audio/reference";
import { localNumber, t } from "../i18n";
import { noteLabels } from "../music/notes";
import { getSettings, saveSettings } from "../storage";
import { h, type Screen } from "./dom";
import { GAME_NOTES, GUESS_BY, LEVELS, levelNotes, nextTargets } from "./guesser";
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

// Reading notes away from the violin: by eye a note shows on the staff, by ear it sounds, and the player taps one of
// three or more names. Once answered the note sounds, and by ear shows, so its sound, name and place on the staff go
// together. It fills the window, as Listen does, with the settings docked at the bottom. A game is ten notes, then a dialog says how it went, with Play again. Level and eye or ear are the note guesser's.
export function quizScreen(): Screen {
  const settings = getSettings();
  const staff = createStaff();
  staff.centre(true);
  let answer = "";
  let asked = 0;
  let right = 0;
  let answered = false;
  // When the note came up, and how long each answer took, this game.
  let upSince = 0;
  let msPerNote: number[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopSound: (() => void) | null = null;
  const byEar = () => settings.guesserBy === "ear";

  const score = h("span", { className: "guess-score" });
  const ask = h("p", { className: "quiz-ask" });
  const answers = h("div", { className: "quiz-answers" });
  const again = h("button", { type: "button", className: "ghost-button", textContent: t.playAgain, onclick: () => restart() });
  const hearAgain = h("button", { type: "button", className: "ghost-button", onclick: () => sound() }, h("span", { className: "icon", innerHTML: SPEAKER_ICON }), t.hearAgain);
  // By ear, a tap on the staff sounds the note again.
  staff.element.addEventListener("click", () => byEar() && sound());

  function sound() {
    stopSound?.();
    stopSound = playNotes([{ pitch: answer, beats: 1 }], NOTE_MS, () => (stopSound = null));
  }

  function next() {
    answer = nextTargets(1, levelNotes(settings.guesserLevel), answer || undefined)[0];
    answered = false;
    staff.draw([{ pitch: answer }], -1);
    staff.element.classList.remove("answered");
    answers.replaceChildren(
      ...quizChoices(answer, levelNotes(settings.guesserLevel), settings.quizChoices).map((pitch) => {
        const { solfege, letter } = noteLabels(pitch);
        const button: HTMLButtonElement = h("button", { type: "button", className: "quiz-answer", value: letter, onclick: () => pick(button) }, h("strong", {}, solfege), h("span", {}, letter));
        return button;
      }),
    );
    score.textContent = t.guessed(right, asked);
    upSince = performance.now();
    if (byEar()) sound();
  }

  // The answer tapped turns red when wrong, and the right one blue either way.
  function pick(button: HTMLButtonElement) {
    if (answered) return;
    answered = true;
    const correct = button.value === nameOf(answer);
    msPerNote.push(performance.now() - upSince);
    asked++;
    if (correct) right++;
    answers.querySelectorAll<HTMLButtonElement>(".quiz-answer").forEach((choice) => choice.classList.toggle("right", choice.value === nameOf(answer)));
    button.classList.toggle("wrong", !correct);
    staff.element.classList.add("answered");
    score.textContent = t.guessed(right, asked);
    sound();
    timer = setTimeout(() => (asked === GAME_NOTES ? finish() : next()), correct ? NEXT_RIGHT_MS : NEXT_WRONG_MS);
  }

  // The game's end: its score, how long the answers took in all and each, and the level and way it was played.
  function finish() {
    again.hidden = false;
    const seconds = msPerNote.reduce((sum, ms) => sum + ms, 0) / 1000;
    const words = [t.guessTime(localNumber(seconds, 1), localNumber(seconds / GAME_NOTES, 1)), t.levels[settings.guesserLevel], `${t.guessByLabel} ${t.guessBy[settings.guesserBy].toLowerCase()}`];
    openGuessResults(t.guessed(right, GAME_NOTES), words, restart);
  }

  function restart() {
    clearTimeout(timer);
    [asked, right, msPerNote] = [0, 0, []];
    again.hidden = true;
    ask.textContent = t.quizAsk[settings.guesserBy];
    hearAgain.hidden = !byEar();
    staff.element.classList.toggle("by-ear", byEar());
    next();
  }

  // The level, with which notes it draws from under it, eye or ear, and how many names to pick from. Changing any starts
  // a new game.
  const levelHint = h("p", { className: "dock-caption" });
  const showLevel = () => (levelHint.textContent = t.levelHints[settings.guesserLevel]);
  const levels = chipGroup(t.level, LEVELS, (level) => t.levels[level], () => settings.guesserLevel, (level) => {
    settings.guesserLevel = level;
    saveSettings();
    showLevel();
    restart();
  });
  const guessBy = chipGroup(t.guessByLabel, GUESS_BY, (by) => t.guessBy[by], () => settings.guesserBy, (by) => {
    settings.guesserBy = by;
    saveSettings();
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
      h("div", { className: "title-row" }, h("h1", {}, t.screens.Quiz), score, h("div", { className: "title-tools" }, again)),
      h("div", { className: "quiz-card" }, ask, staff.element, hearAgain),
      answers,
      h("div", { className: "dock" }, dockOption(t.guessByLabel, guessBy), dockOption(t.level, levels, levelHint), dockOption(t.choices, choices)),
    ),
    leave() {
      clearTimeout(timer);
      stopSound?.();
    },
  };
}

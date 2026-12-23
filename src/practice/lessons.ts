import { midiOf, type Piece } from "../music/notes";
import { PATTERNS } from "../music/patterns";
import type { Settings } from "../storage";
import { dayKey, entryDay } from "./calendar";
import { LONG_BOWS, NOTE_GUESSER, QUIZ, SLURS } from "./exercises";
import { LATER_LESSONS, LATER_STEPS, MOVING, STAFF_AND_TUNER, WAITING, type Part } from "./laterLessons";
import type { LogEntry } from "./log";
import type { PlannedPiece } from "./plan";

// What a step brings into the lesson, set up its own way: a how-to card, notes to see and hear on the staff, the tuner
// for some strings, or one of the app's screens. A quiz with a pass is a test, done once it's scored that.
export type Tool =
  | { tool: "howTo"; picture: "violin" | "bow" }
  | { tool: "see"; notes: string[] }
  | { tool: "tune"; strings: string[] }
  | { tool: "technique"; settings: Partial<Settings> }
  | { tool: "guesser"; settings: Partial<Settings> }
  | { tool: "quiz"; settings: Partial<Settings>; pass?: number }
  | { tool: "practice"; pieceId: string; settings: Partial<Settings> }
  // A song to pick: one with only these notes, and note lengths when given, those taught so far, or one the player's scores
  // say they can play.
  | { tool: "choose"; notes: string[]; beats?: number[]; settings: Partial<Settings> };
export type FirstStep = "holdViolin" | "tuneDA" | "pluckDA" | "holdBow" | "longBowsDA" | "seeDA" | "twoStringsWait" | "twoStringsSlow" | "twoStrings" | "readDA" | "testDA" | "oldPiece" | "anything";
// Lesson 1's steps have their own names, and those of the lessons after it are a part of a lesson, as "3.play".
export type StepId = FirstStep | `${number}.${Part}`;
export type LessonStep = { id: StepId; minutes?: number } & Tool;

// The steps of a day, each with its minutes: those played, then those read, away from the violin.
type Timed = [StepId, number];
export type LessonDay = { kind: "learn" | "practice" | "score" | "free"; playing: Timed[]; reading: Timed[] };

// A lesson: the stage it's in, counted from 0; its days, each a session and not a date, so one missed waits; what passes it, a piece played well enough on
// enough days; and what's kept going for the week after, by the minutes a day.
export type Lesson = { number: number; stage: number; days: LessonDay[]; goal: { pieceId: string; score: number; bpm: number; days: number }; keep: Record<number, Timed[]> };

// A lesson is over after this many days of playing its piece without passing: stuck there any longer is no help.
export const MISSES = 4;
// After this many, the day has the piece slower first.
const SLOWER_AFTER = 2;

const READ_DA: Partial<Settings> = { lessonNotes: ["D4", "A4"], quizChoices: 2 };

export const STEPS: Record<StepId, Tool> = {
  ...LATER_STEPS,
  holdViolin: { tool: "howTo", picture: "violin" },
  tuneDA: { tool: "tune", strings: ["D4", "A4"] },
  // The strings take turns, as a plucked one rings on, and a repeat of it only counts once it's gone quiet.
  pluckDA: { tool: "practice", pieceId: "lesson-pluck-d-a", settings: WAITING },
  holdBow: { tool: "howTo", picture: "bow" },
  longBowsDA: { tool: "technique", settings: { bpm: 60, listenMode: "technique", bowNotes: 1, bowBeats: 4, lessonNotes: ["D4", "D4", "A4", "A4"], listenPanels: STAFF_AND_TUNER } },
  seeDA: { tool: "see", notes: ["D4", "A4"] },
  twoStringsWait: { tool: "practice", pieceId: "lesson-two-strings", settings: WAITING },
  twoStringsSlow: { tool: "practice", pieceId: "lesson-two-strings", settings: { ...MOVING, bpm: 50 } },
  twoStrings: { tool: "practice", pieceId: "lesson-two-strings", settings: MOVING },
  readDA: { tool: "quiz", settings: READ_DA },
  testDA: { tool: "quiz", settings: READ_DA, pass: 90 },
  oldPiece: { tool: "practice", pieceId: "lesson-two-strings", settings: WAITING },
  anything: { tool: "choose", notes: ["D4", "A4"], settings: { ...WAITING, listenMode: "free", listenPanels: STAFF_AND_TUNER } },
};

const SCORE_DAY: LessonDay = { kind: "score", playing: [["tuneDA", 2], ["longBowsDA", 5], ["twoStrings", 10]], reading: [["testDA", 3]] };

// The lessons: the first written out, and the rest made from what's new in each, in laterLessons.ts.
export const LESSONS: Lesson[] = [
  {
    number: 1,
    stage: 0,
    days: [
      { kind: "learn", playing: [["holdViolin", 2], ["tuneDA", 2], ["pluckDA", 4], ["holdBow", 3], ["longBowsDA", 4]], reading: [["seeDA", 3]] },
      { kind: "practice", playing: [["tuneDA", 2], ["pluckDA", 3], ["longBowsDA", 5], ["twoStringsWait", 7]], reading: [["readDA", 3]] },
      { kind: "practice", playing: [["tuneDA", 2], ["longBowsDA", 5], ["twoStringsSlow", 10]], reading: [["readDA", 3]] },
      SCORE_DAY,
      SCORE_DAY,
      { kind: "free", playing: [["tuneDA", 2], ["longBowsDA", 3], ["oldPiece", 5], ["anything", 10]], reading: [] },
    ],
    goal: { pieceId: "lesson-two-strings", score: 90, bpm: 60, days: 2 },
    keep: {
      5: [["twoStrings", 5]],
      10: [["longBowsDA", 3], ["twoStrings", 5], ["readDA", 2]],
      15: [["longBowsDA", 4], ["pluckDA", 3], ["twoStrings", 6], ["readDA", 2]],
    },
  },
  ...LATER_LESSONS,
];

export const lessonStep = (id: StepId, minutes?: number): LessonStep => ({ id, minutes, ...STEPS[id] });

// What a round of a technique step is logged as.
const techniqueId = ({ bowNotes = 1 }: Partial<Settings>) => (bowNotes > 1 ? SLURS : LONG_BOWS).id;

// Whether a run just logged is the step's, played to the end: every note of its piece, a whole round of long bows or slurs,
// or a whole quiz, with enough right when it's a test. Finding any notes by ear is enough.
export function finishesStep(step: LessonStep, entry: LogEntry, piece?: Piece) {
  if (step.tool === "technique") return entry.pieceId === techniqueId(step.settings) && entry.score !== undefined;
  if (step.tool === "guesser") return entry.pieceId === NOTE_GUESSER.id && entry.score !== undefined;
  if (step.tool === "quiz") return entry.pieceId === QUIZ.id && entry.score! >= (step.pass ?? 0);
  // Whatever was picked, and however much of it.
  if (step.tool === "choose") return true;
  return step.tool === "practice" && entry.pieceId === step.pieceId && wholeRun(entry, piece, step.settings.pattern);
}

// Whether a run went through every note of its piece, each several times in a rhythm pattern.
export const wholeRun = (entry: LogEntry, piece?: Piece, pattern = 0) =>
  Boolean(piece) && entry.notesHit + entry.notesSkipped >= piece!.notes.filter((note) => note.pitch).length * Math.max(1, PATTERNS[pattern].length);

// A step is ticked for the day it was done. What's only read, and a test once passed, stay ticked.
const staysDone = (step: LessonStep) => step.tool === "howTo" || step.tool === "see" || (step.tool === "quiz" && step.pass !== undefined);
export const isDone = (step: LessonStep, doneOn: Record<string, string>, today: string) => doneOn[step.id] === today || (staysDone(step) && step.id in doneOn);

// How the lesson's piece has gone, up to tempo and to the end: the days it was played well enough, and those it wasn't, each
// with its best score.
export function goalTries({ goal }: Lesson, log: LogEntry[], piece?: Piece) {
  const runs = log.filter((entry) => entry.pieceId === goal.pieceId && entry.score !== undefined && (entry.bpm ?? 0) >= goal.bpm && wholeRun(entry, piece));
  const best = new Map<string, number>();
  for (const entry of runs) best.set(entryDay(entry), Math.max(entry.score!, best.get(entryDay(entry)) ?? 0));
  const good = new Map([...best].filter(([, score]) => score >= goal.score));
  const missed = new Map([...best].filter(([day]) => !good.has(day)));
  const passed = good.size >= goal.days;
  return { good, missed, passed, over: passed || missed.size >= MISSES };
}
type Tries = ReturnType<typeof goalTries>;

// The songs that need only the notes taught, and only the note lengths, when given.
export function songsWith(pieces: Piece[], notes: string[], beats?: number[]) {
  const midis = notes.map(midiOf);
  return pieces.filter((piece) => piece.notes.every(({ pitch, beats: length = 1 }) => (!pitch || midis.includes(midiOf(pitch))) && (!beats || beats.includes(length))));
}

// The step a day's scored piece comes as when it's slower first.
const slowerStep = (id: StepId) => (id === "twoStrings" ? "twoStringsSlow" : (id.replace(".play", ".slow") as StepId));

// A day's steps. After a few days without passing, the piece comes slower before it's scored.
export function daySteps({ playing, reading, ...day }: LessonDay, { missed, over }: Tries) {
  const slower = day.kind === "score" && missed.size >= SLOWER_AFTER && !over;
  const steps = (timed: Timed[]) => timed.flatMap(([id, minutes]) => (slower && slowerStep(id) !== id ? [lessonStep(slowerStep(id), minutes / 2), lessonStep(id, minutes / 2)] : [lessonStep(id, minutes)]));
  return { playing: steps(playing), reading: steps(reading) };
}

export const dayId = (lesson: Lesson, index: number) => `${lesson.number}.${index + 1}`;

// Whether each of the lesson's days is done: one to score once the piece was played well on as many days, or the lesson
// is over, and the rest once they've been gone through.
export function daysDone(lesson: Lesson, finishedOn: Record<string, string>, { good, over }: Tries) {
  let scoreDays = 0;
  return lesson.days.map(({ kind }, index) => (kind === "score" ? over || good.size > scoreDays++ : dayId(lesson, index) in finishedOn));
}

// The lesson the player is on: the first with a day left to do, or the last once there's none.
export const currentLesson = (lessons: Lesson[], isFinished: (lesson: Lesson) => boolean) => lessons.find((lesson) => !isFinished(lesson)) ?? lessons.at(-1)!;

// The days a finished lesson can be kept going on: the week from tomorrow.
export const weekAfter = (today: string) =>
  Array.from({ length: 7 }, (_, index) => {
    const day = new Date(`${today}T12:00`);
    day.setDate(day.getDate() + index + 1);
    return dayKey(day);
  });

// What's kept going, as it goes in the plan. Its minutes count with those of the same piece or exercise anywhere else.
export function keepPieces(lesson: Lesson, minutes: number): PlannedPiece[] {
  return lesson.keep[minutes].map(([id, each]) => {
    const step = STEPS[id];
    return { pieceId: step.tool === "practice" ? step.pieceId : step.tool === "technique" ? techniqueId(step.settings) : QUIZ.id, minutes: each, step: id };
  });
}

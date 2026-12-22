import type { Piece } from "../music/notes";
import type { Settings } from "../storage";
import { dayKey } from "./calendar";
import type { LogEntry } from "./log";

// What a step brings into the lesson, set up its own way: a how-to card, the tuner for some strings, or one of the
// app's screens.
type Tool =
  | { tool: "howTo"; picture: "violin" | "bow" }
  | { tool: "tune"; strings: string[] }
  | { tool: "technique" | "quiz"; settings: Partial<Settings> }
  | { tool: "practice"; pieceId: string; settings: Partial<Settings> };
export type StepId = "holdViolin" | "tuneDA" | "pluckDA" | "holdBow" | "longBowsDA" | "twoStrings" | "readDA";
export type LessonStep = { id: StepId; minutes: number } & Tool;

// A week's lesson: its steps, done each day, and what moves on to the next week, a piece played well on enough days.
export type Lesson = { week: number; steps: LessonStep[]; goal: { pieceId: string; score: number; bpm: number; days: number } };

const LANES_AND_STAFF: Settings["practicePanels"] = { lanes: "big", staff: "small", board: "off", tuner: false };
const STAFF_AND_TUNER: Settings["listenPanels"] = { staff: "big", board: "off", tuner: true };

// The lessons written so far. docs/lessons-roadmap.md has the weeks to come.
export const LESSONS: Lesson[] = [
  {
    week: 1,
    steps: [
      { id: "holdViolin", minutes: 1, tool: "howTo", picture: "violin" },
      { id: "tuneDA", minutes: 2, tool: "tune", strings: ["D4", "A4"] },
      // The strings take turns, as a plucked one rings on, and a repeat of it only counts once it's gone quiet.
      { id: "pluckDA", minutes: 4, tool: "practice", pieceId: "lesson-pluck-d-a", settings: { bpm: 60, followOn: false, loopOn: false, practicePanels: LANES_AND_STAFF } },
      { id: "holdBow", minutes: 1, tool: "howTo", picture: "bow" },
      {
        id: "longBowsDA",
        minutes: 5,
        tool: "technique",
        settings: { bpm: 60, listenMode: "technique", bowNotes: 1, bowBeats: 4, lessonNotes: ["D4", "D4", "A4", "A4"], listenPanels: STAFF_AND_TUNER },
      },
      { id: "twoStrings", minutes: 7, tool: "practice", pieceId: "lesson-two-strings", settings: { bpm: 60, followOn: true, loopOn: false, practicePanels: LANES_AND_STAFF } },
      { id: "readDA", minutes: 2, tool: "quiz", settings: { lessonNotes: ["D4", "A4"], quizChoices: 2 } },
    ],
    goal: { pieceId: "lesson-two-strings", score: 90, bpm: 60, days: 2 },
  },
];

// Whether a run just logged is the step's, played to the end: every note of its piece, or a whole Technique round.
export function finishesStep(step: LessonStep, entry: LogEntry, piece?: Piece) {
  if (step.tool === "technique") return entry.pieceId === "technique" && entry.score !== undefined;
  return step.tool === "practice" && entry.pieceId === step.pieceId && wholeRun(entry, piece);
}

// Whether a run went through every note of its piece.
export const wholeRun = (entry: LogEntry, piece?: Piece) => Boolean(piece) && entry.notesHit + entry.notesSkipped >= piece!.notes.filter((note) => note.pitch).length;

// A step is ticked for the day it was done. A how-to card, once read, stays ticked.
export const isDone = (step: LessonStep, doneOn: Record<string, string>, today: string) => doneOn[step.id] === today || (step.tool === "howTo" && step.id in doneOn);

// The days, out of those it takes, on which the lesson's piece was played to the end, well enough and fast enough.
export function goalDays({ goal }: Lesson, log: LogEntry[], piece?: Piece) {
  const good = log.filter((entry) => entry.pieceId === goal.pieceId && (entry.score ?? 0) >= goal.score && (entry.bpm ?? 0) >= goal.bpm && wholeRun(entry, piece));
  return Math.min(goal.days, new Set(good.map((entry) => dayKey(new Date(entry.startedAt)))).size);
}

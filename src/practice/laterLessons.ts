import { PATTERNS } from "../music/patterns";
import type { Settings } from "../storage";
import type { Lesson, LessonDay, StepId, Tool } from "./lessons";

export const LANES_AND_STAFF: Settings["practicePanels"] = { lanes: "big", staff: "small", board: "off", tuner: false };
export const STAFF_AND_TUNER: Settings["listenPanels"] = { staff: "big", board: "off", tuner: true };
export const WAITING: Partial<Settings> = { bpm: 60, followOn: false, loopOn: false, practicePanels: LANES_AND_STAFF };
export const MOVING: Partial<Settings> = { ...WAITING, followOn: true };

// A lesson after the first: what's new in it, and the piece that passes it, at a tempo. Its days are the same in all of
// them, made below, so a lesson is only what sets it apart.
type Plan = {
  stage: number;
  pieceId: string;
  bpm: number;
  // Notes and note lengths never played before. Everything else in the piece has been.
  notes?: string;
  beats?: number[];
  // Held notes to get the new thing going: how many in a bow, more than one being a slur, and the beats each.
  drill?: { notes: string; bow?: number; beats?: number };
  // Or a short piece of its own for that.
  drillPiece?: string;
  // A scale with only fingers taught by now.
  scaleId?: string;
};

// What lesson 1 teaches, which the rest add to.
const FIRST_NOTES = ["D4", "A4"];
const FIRST_BEATS = [1, 2, 4];
const FIRST_PIECE = "lesson-two-strings";
const TUNING = ["G3", "D4", "A4", "E5"];
// Reading asks for the notes taught last, and by ear only the very last, so the new ones come up often.
const READ_NOTES = 8;
const EAR_NOTES = 4;
// From this lesson on there are enough of them to pick from four names.
const FOUR_CHOICES_FROM = 5;
// Scales go in rhythms once half beats are taught: one of the last two patterns, turn about.
const RHYTHMS_FROM = 8;
const RHYTHMS = [PATTERNS.length - 2, PATTERNS.length - 1];
// How much slower the piece goes before it's up to tempo.
const SLOWER = 0.8;

// From lesson 2 on. Each piece was checked to bring in nothing but its lesson's own new thing, and test/lessons.test.ts
// checks it still does.
const PLANS: Plan[] = [
  { stage: 0, pieceId: "lesson-four-strings", bpm: 60, notes: "G3 E5", drill: { notes: "G3 G3 E5 E5", beats: 4 } },

  { stage: 1, pieceId: "mary-had-a-little-lamb", bpm: 60, notes: "E4 F#4", drill: { notes: "D4 E4 F#4 E4" } },
  { stage: 1, pieceId: "go-tell-aunt-rhody", bpm: 66, notes: "G4", drill: { notes: "D4 F#4 G4 F#4" } },
  { stage: 1, pieceId: "lightly-row", bpm: 66, notes: "B4 C#5 D5", drill: { notes: "A4 B4 C#5 D5" }, scaleId: "d-major-1oct" },
  { stage: 1, pieceId: "song-of-the-wind", bpm: 66, notes: "F#5 G#5 A5", drill: { notes: "E5 F#5 G#5 A5" }, scaleId: "a-major-1oct" },
  { stage: 1, pieceId: "au-clair-de-la-lune", bpm: 66, drill: { notes: "D4 A4 E4 B4" }, scaleId: "d-major-1oct" },
  { stage: 1, pieceId: "hot-cross-buns", bpm: 60, beats: [0.5], scaleId: "d-major-1oct" },
  { stage: 1, pieceId: "drunken-sailor", bpm: 60, notes: "A3 B3 C4", drill: { notes: "G3 A3 B3 C4" }, scaleId: "g-major-1oct" },
  { stage: 1, pieceId: "frere-jacques", bpm: 66, drill: { notes: "G3 D4 A4 D4" }, scaleId: "g-major-1oct" },
  { stage: 1, pieceId: "a-la-claire-fontaine", bpm: 60, drill: { notes: "D4 E4 F#4 G4", bow: 2 }, scaleId: "d-major-1oct" },

  { stage: 2, pieceId: "ode-to-joy", bpm: 66, beats: [1.5], drillPiece: "lesson-long-and-short", scaleId: "a-major-1oct" },
  { stage: 2, pieceId: "lavenders-blue", bpm: 72, beats: [3], drill: { notes: "D4 F#4 A4 F#4", beats: 3 }, scaleId: "g-major-1oct" },
  { stage: 2, pieceId: "amazing-grace", bpm: 72, scaleId: "g-major-1oct" },
  { stage: 2, pieceId: "greensleeves", bpm: 72, drill: { notes: "E4 G4 B4 G4" }, scaleId: "g-major-1oct" },
  { stage: 2, pieceId: "row-row-row-your-boat", bpm: 90, scaleId: "d-major-1oct" },
  { stage: 2, pieceId: "up-on-the-housetop", bpm: 96, scaleId: "d-major-1oct" },
  { stage: 2, pieceId: "my-bonnie", bpm: 100, drill: { notes: "D4 E4 F#4 G4 F#4 E4", bow: 3 }, scaleId: "d-major-1oct" },
  { stage: 2, pieceId: "swallowtail-jig", bpm: 120, scaleId: "g-major-1oct" },
  { stage: 2, pieceId: "canon-in-d", bpm: 60, drill: { notes: "G3 D4 A4 E5" }, scaleId: "d-major-1oct" },
  { stage: 2, pieceId: "thoughts-are-free", bpm: 84, drill: { notes: "D4 D5 A4 A5" }, scaleId: "a-major-1oct" },
  { stage: 2, pieceId: "loch-lomond", bpm: 80, scaleId: "a-major-1oct" },

  { stage: 3, pieceId: "happy-birthday", bpm: 72, notes: "C5", drill: { notes: "A4 B4 C5 B4" }, scaleId: "e-minor-1oct" },
  { stage: 3, pieceId: "silent-night", bpm: 72, notes: "G5", drill: { notes: "E5 F#5 G5 F#5" }, scaleId: "e-minor-1oct" },
  { stage: 3, pieceId: "lesson-winter-walk", bpm: 66, notes: "F4 Bb3", drill: { notes: "D4 F4 G3 Bb3" }, scaleId: "c-major-1oct" },
  { stage: 3, pieceId: "oranges-and-lemons", bpm: 90, drill: { notes: "D4 F#4 A4 C5" }, scaleId: "g-major-2oct" },
  { stage: 3, pieceId: "a-bird-came-flying", bpm: 72, notes: "B5", drill: { notes: "E5 A5 B5 A5" }, scaleId: "a-major-1oct" },
  { stage: 3, pieceId: "praise-to-the-lord", bpm: 76, drill: { notes: "D4 E4 F#4 G4 A4 B4 C#5 D5", bow: 4 }, scaleId: "g-major-2oct" },
  { stage: 3, pieceId: "soldiers-joy", bpm: 80, scaleId: "d-major-1oct" },

  { stage: 4, pieceId: "o-come-little-children", bpm: 80, notes: "G#4", drill: { notes: "D4 F#4 G#4 A4" }, scaleId: "a-major-1oct" },
  { stage: 4, pieceId: "judas-maccabaeus", bpm: 76, notes: "D#5", drill: { notes: "A4 C#5 D#5 E5" }, scaleId: "e-major-1oct" },
  { stage: 4, pieceId: "planxty-irwin", bpm: 80, notes: "C#4", drill: { notes: "G3 B3 C#4 D4" }, scaleId: "a-major-2oct" },
  { stage: 4, pieceId: "god-rest-ye-merry", bpm: 84, drill: { notes: "B4 D5 F#5 D5" }, scaleId: "b-minor-1oct" },
  { stage: 4, pieceId: "the-happy-farmer", bpm: 72, drill: { notes: "A4 E5 C#5 E5", beats: 1 }, scaleId: "a-major-2oct" },
  { stage: 4, pieceId: "it-came-upon-the-midnight-clear", bpm: 100, notes: "Bb4", drill: { notes: "A4 Bb4 C5 Bb4" }, scaleId: "d-minor-1oct" },
  { stage: 4, pieceId: "minuet-in-g-116", bpm: 96, notes: "F5", drill: { notes: "E5 F5 G5 F5" }, scaleId: "f-major-1oct" },
  { stage: 4, pieceId: "londonderry-air", bpm: 60, notes: "Eb4", drill: { notes: "D4 Eb4 F4 Eb4" }, scaleId: "bb-major-1oct" },
  { stage: 4, pieceId: "minuet-in-g-minor", bpm: 90, drill: { notes: "D4 F4 A4 Bb4" }, scaleId: "d-harmonic-minor-1oct" },
  { stage: 4, pieceId: "minuet-in-g", bpm: 100, scaleId: "g-major-2oct" },
];

const split = (notes = "") => notes.split(" ").filter(Boolean);
const scaleSettings = (bpm: number, pattern: number): Partial<Settings> => ({ ...WAITING, bpm, pattern, repeatTopOn: false });

// The notes and note lengths taught by each lesson, its own with them.
const taught = PLANS.map((_, at) => ({
  notes: [...FIRST_NOTES, ...PLANS.slice(0, at + 1).flatMap(({ notes }) => split(notes))],
  beats: [...FIRST_BEATS, ...PLANS.slice(0, at + 1).flatMap(({ beats = [] }) => beats)],
}));

// The steps a lesson can have, under its number, with the tool each brings in.
function toolsOf(plan: Plan, at: number) {
  const number = at + 2;
  const { pieceId, bpm, drill, drillPiece, scaleId } = plan;
  const { notes, beats } = taught[at];
  const earlier = (back: number) => PLANS[at - back]?.pieceId ?? FIRST_PIECE;
  const read: Partial<Settings> = { lessonNotes: notes.slice(-READ_NOTES), quizChoices: number < FOUR_CHOICES_FROM ? 3 : 4 };
  const newNotes = split(plan.notes);
  const tools: Partial<Record<Part, Tool>> = {
    tune: { tool: "tune", strings: TUNING },
    ...(newNotes.length && { see: { tool: "see", notes: newNotes } }),
    ...(drill && { drill: { tool: "technique", settings: { bpm: 60, listenMode: "technique", bowNotes: drill.bow ?? 1, bowBeats: drill.beats ?? 2, lessonNotes: split(drill.notes), listenPanels: STAFF_AND_TUNER } } }),
    ...(drillPiece && { drill: { tool: "practice", pieceId: drillPiece, settings: WAITING } }),
    ...(scaleId && { scale: { tool: "practice", pieceId: scaleId, settings: scaleSettings(60, 0) } }),
    ...(scaleId && number >= RHYTHMS_FROM && { rhythm: { tool: "practice", pieceId: scaleId, settings: scaleSettings(60, RHYTHMS[number % 2]) } }),
    wait: { tool: "practice", pieceId, settings: { ...WAITING, bpm } },
    slow: { tool: "practice", pieceId, settings: { ...MOVING, bpm: Math.round(bpm * SLOWER) } },
    play: { tool: "practice", pieceId, settings: { ...MOVING, bpm } },
    // With no names or fingers on the staff, which would give the note away.
    ear: { tool: "guesser", settings: { toggles: { fingers: false, noteNames: false, letterNames: false }, listenMode: "guesser", guesserBy: "ear", guesserCount: 1, lessonNotes: notes.slice(-EAR_NOTES), listenPanels: STAFF_AND_TUNER } },
    read: { tool: "quiz", settings: read },
    test: { tool: "quiz", settings: read, pass: 90 },
    review: { tool: "practice", pieceId: earlier(1), settings: WAITING },
    old: { tool: "practice", pieceId: earlier(3), settings: WAITING },
    songs: { tool: "choose", notes, beats, settings: { ...WAITING, listenMode: "free", listenPanels: STAFF_AND_TUNER } },
  };
  return tools;
}
export type Part = "tune" | "see" | "drill" | "scale" | "rhythm" | "wait" | "slow" | "play" | "ear" | "read" | "test" | "review" | "old" | "songs";

// The six days of every lesson after the first, about 20 minutes each: meet what's new, put it in the piece, play that
// slower in time, up to tempo on two days, and a free one. Parts the lesson doesn't have are left out.
function daysOf(tools: Partial<Record<Part, Tool>>, step: (part: Part) => StepId) {
  const timed = (parts: [Part, number][]) => parts.flatMap(([part, minutes]): [StepId, number][] => (tools[part] ? [[step(part), minutes]] : []));
  const rhythm: Part = tools.rhythm ? "rhythm" : "scale";
  const score: LessonDay = { kind: "score", playing: timed([["tune", 2], ["drill", 3], [rhythm, 4], ["play", 9]]), reading: timed([["test", 3]]) };
  return [
    { kind: "learn", playing: timed([["tune", 2], ["see", 2], ["drill", 4], ["scale", 4], ["wait", 7]]), reading: timed([["read", 3]]) },
    { kind: "practice", playing: timed([["tune", 2], ["drill", 4], ["scale", 3], ["review", 3], ["wait", 7]]), reading: timed([["read", 3]]) },
    { kind: "practice", playing: timed([["tune", 2], ["ear", 3], [rhythm, 4], ["slow", 10]]), reading: timed([["read", 3]]) },
    score,
    score,
    { kind: "free", playing: timed([["tune", 2], ["old", 5], ["play", 4], ["songs", 10]]), reading: [] },
  ] satisfies LessonDay[];
}

const built = PLANS.map((plan, at) => {
  const number = at + 2;
  const tools = toolsOf(plan, at);
  const step = (part: Part): StepId => `${number}.${part}`;
  const warmUp = step(tools.drill ? "drill" : tools.scale ? "scale" : "review");
  const lesson: Lesson = {
    number,
    stage: plan.stage,
    days: daysOf(tools, step),
    goal: { pieceId: plan.pieceId, score: 90, bpm: plan.bpm, days: 2 },
    keep: {
      5: [[step("play"), 5]],
      10: [[warmUp, 3], [step("play"), 5], [step("read"), 2]],
      15: [[warmUp, 4], [step("review"), 3], [step("play"), 6], [step("read"), 2]],
    },
  };
  return { lesson, tools: Object.fromEntries(Object.entries(tools).map(([part, tool]) => [step(part as Part), tool])) as Record<StepId, Tool> };
});

export const LATER_LESSONS = built.map(({ lesson }) => lesson);
export const LATER_STEPS: Record<StepId, Tool> = Object.assign({}, ...built.map(({ tools }) => tools));

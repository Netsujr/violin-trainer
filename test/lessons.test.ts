import { describe, expect, it } from "vitest";
import type { Piece } from "../src/music/notes";
import { finishesStep, goalDays, isDone, LESSONS } from "../src/practice/lessons";
import type { LogEntry } from "../src/practice/log";
import { getSettings, lendSettings, lessonPieces, returnSettings } from "../src/storage";

const [week1] = LESSONS;
const step = (id: string) => week1.steps.find((candidate) => candidate.id === id)!;
const piece: Piece = { id: week1.goal.pieceId, title: "", source: "song", notes: [{ pitch: "D4" }, {}, { pitch: "A4" }] };
const run = (entry: Partial<LogEntry>) => ({ pieceId: piece.id, startedAt: "2026-12-22T12:00:00", notesHit: 2, notesSkipped: 0, score: 100, bpm: 60, ...entry }) as LogEntry;

describe("lessons", () => {
  it("has every piece its steps and goal ask for", () => {
    const ids = lessonPieces().map(({ id }) => id);
    const asked = LESSONS.flatMap(({ steps, goal }) => [goal.pieceId, ...steps.flatMap((each) => (each.tool === "practice" ? [each.pieceId] : []))]);
    expect(asked.filter((id) => !ids.includes(id))).toEqual([]);
  });

  it("ticks a piece only once it's played to the end, rests not counted", () => {
    expect(finishesStep(step("twoStrings"), run({}), piece)).toBe(true);
    expect(finishesStep(step("twoStrings"), run({ notesHit: 1, notesSkipped: 1 }), piece)).toBe(true);
    expect(finishesStep(step("twoStrings"), run({ notesHit: 1 }), piece)).toBe(false);
    expect(finishesStep(step("pluckDA"), run({}), piece)).toBe(false);
  });

  it("ticks long bows once a round has a score", () => {
    expect(finishesStep(step("longBowsDA"), run({ pieceId: "technique", score: 40 }))).toBe(true);
    expect(finishesStep(step("longBowsDA"), run({ pieceId: "technique", score: undefined }))).toBe(false);
  });

  it("starts each day unticked, but for the how-to cards", () => {
    const doneOn = { holdViolin: "2026-12-21", tuneDA: "2026-12-21" };
    expect([step("holdViolin"), step("tuneDA")].map((each) => isDone(each, doneOn, "2026-12-22"))).toEqual([true, false]);
    expect(isDone(step("tuneDA"), doneOn, "2026-12-21")).toBe(true);
  });

  it("counts the days its piece went well, whole and up to tempo, each day once", () => {
    const tomorrow = "2026-12-23T12:00:00";
    expect(goalDays(week1, [run({}), run({})], piece)).toBe(1);
    expect(goalDays(week1, [run({}), run({ startedAt: tomorrow })], piece)).toBe(2);
    expect(goalDays(week1, [run({ score: 89 }), run({ bpm: 50 }), run({ notesHit: 1 })], piece)).toBe(0);
  });
});

describe("a lesson's settings", () => {
  it("go over the player's, and the player's come back", () => {
    const { bpm } = getSettings();
    lendSettings({ bpm: bpm + 20, lessonNotes: ["D4"] });
    expect([getSettings().bpm, getSettings().lessonNotes]).toEqual([bpm + 20, ["D4"]]);
    lendSettings({ quizChoices: 2 });
    expect([getSettings().bpm, getSettings().lessonNotes]).toEqual([bpm, undefined]);
    returnSettings();
    expect(getSettings().quizChoices).toBe(3);
  });
});

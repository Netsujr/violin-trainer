import { describe, expect, it, vi } from "vitest";
import { fillFingering } from "../src/music/fingering";
import type { Piece } from "../src/music/notes";
import { currentLesson, dayId, daysDone, daySteps, finishesStep, goalTries, isDone, keepPieces, LESSONS, lessonStep as step, songsWith, STEPS, weekAfter } from "../src/practice/lessons";
import type { LogEntry } from "../src/practice/log";
import { t } from "../src/i18n";
import { allPieces, getSettings, lendSettings, lessonPieces, returnSettings } from "../src/storage";

vi.stubGlobal("localStorage", { getItem: () => null, setItem() {} });
vi.stubGlobal("navigator", { language: "en" });

const [lesson] = LESSONS;
const piece: Piece = { id: lesson.goal.pieceId, title: "", source: "song", notes: [{ pitch: "D4" }, {}, { pitch: "A4" }] };
const run = (entry: Partial<LogEntry>) => ({ pieceId: piece.id, startedAt: "2026-12-22T12:00:00", notesHit: 2, notesSkipped: 0, score: 100, bpm: 60, ...entry }) as LogEntry;

describe("lessons", () => {
  it("has every piece its steps and goal ask for", () => {
    const ids = [...lessonPieces(), ...allPieces()].map(({ id }) => id);
    const asked = [...LESSONS.map(({ goal }) => goal.pieceId), ...Object.values(STEPS).flatMap((each) => (each.tool === "practice" ? [each.pieceId] : []))];
    expect(asked.filter((id) => !ids.includes(id))).toEqual([]);
  });

  it("ticks a piece only once it's played to the end, rests not counted", () => {
    expect(finishesStep(step("twoStrings"), run({}), piece)).toBe(true);
    expect(finishesStep(step("twoStrings"), run({ notesHit: 1, notesSkipped: 1 }), piece)).toBe(true);
    expect(finishesStep(step("twoStrings"), run({ notesHit: 1 }), piece)).toBe(false);
    expect(finishesStep(step("pluckDA"), run({}), piece)).toBe(false);
  });

  it("ticks long bows once a round has a score", () => {
    expect(finishesStep(step("longBowsDA"), run({ pieceId: "long-bows", score: 40 }))).toBe(true);
    expect(finishesStep(step("longBowsDA"), run({ pieceId: "long-bows", score: undefined }))).toBe(false);
  });

  it("starts each day unticked, but for the how-to cards", () => {
    const doneOn = { holdViolin: "2026-12-21", tuneDA: "2026-12-21" };
    expect([step("holdViolin"), step("tuneDA")].map((each) => isDone(each, doneOn, "2026-12-22"))).toEqual([true, false]);
    expect(isDone(step("tuneDA"), doneOn, "2026-12-21")).toBe(true);
  });

  it("ticks a test only once it's passed, and keeps it ticked", () => {
    expect(finishesStep(step("testDA"), run({ pieceId: "quiz", score: 80 }))).toBe(false);
    expect(finishesStep(step("testDA"), run({ pieceId: "quiz", score: 90 }))).toBe(true);
    expect(finishesStep(step("readDA"), run({ pieceId: "quiz", score: 40 }))).toBe(true);
    expect(isDone(step("testDA"), { testDA: "2026-12-21" }, "2026-12-22")).toBe(true);
  });

  const on = (day: number, entry: Partial<LogEntry> = {}) => run({ startedAt: `2026-12-${day}T12:00:00`, ...entry });

  it("passes on 2 days its piece went well, whole and up to tempo, each day once", () => {
    const passed = (log: LogEntry[]) => goalTries(lesson, log, piece).passed;
    expect(passed([on(22), on(22)])).toBe(false);
    expect(passed([on(22), on(23)])).toBe(true);
    expect(passed([on(22), on(23, { score: 89 }), on(24, { bpm: 50 }), on(25, { notesHit: 1 })])).toBe(false);
  });

  it("keeps each day's best score, and a day that went well isn't a missed one", () => {
    const { good, missed } = goalTries(lesson, [on(22, { score: 60 }), on(22, { score: 95 }), on(22, { score: 91 }), on(23, { score: 70 }), on(23, { score: 80 })], piece);
    expect([[...good.values()], [...missed.values()]]).toEqual([[95], [80]]);
  });

  it("puts the player on the first lesson with a day left, or the last once there's none", () => {
    const lessons = [1, 2, 3].map((number) => ({ ...lesson, number }));
    const on = (finished: number[]) => currentLesson(lessons, ({ number }) => finished.includes(number)).number;
    expect([on([]), on([1]), on([2]), on([1, 2, 3])]).toEqual([1, 2, 1, 3]);
  });

  it("has the piece slower first after 2 days missed, and is over after 4", () => {
    const missed = (days: number[]) => goalTries(lesson, days.map((day) => on(day, { score: 70 })), piece);
    const ids = (tries: ReturnType<typeof missed>) => daySteps(lesson.days[3], tries).playing.map((each) => each.id);
    expect(ids(missed([20]))).not.toContain("twoStringsSlow");
    expect(ids(missed([20, 21]))).toContain("twoStringsSlow");
    expect([missed([20, 21, 22]).over, missed([20, 21, 22, 23]).over]).toEqual([false, true]);
  });

  it("is done with a day once it's gone through, and with a day to score once the piece went well", () => {
    const finished = { [dayId(lesson, 0)]: "2026-12-20", [dayId(lesson, 3)]: "2026-12-20" };
    expect(daysDone(lesson, finished, goalTries(lesson, [], piece))).toEqual([true, false, false, false, false, false]);
    expect(daysDone(lesson, finished, goalTries(lesson, [on(22)], piece))).toEqual([true, false, false, true, false, false]);
  });

  it("has songs to pick from with only the notes taught", () => {
    const songs = songsWith(lessonPieces(), ["D4", "A4"]);
    expect(songs.length).toBeGreaterThan(3);
    expect(songsWith([piece, { ...piece, notes: [{ pitch: "E4" }] }], ["D4", "A4"])).toEqual([piece]);
    expect(finishesStep(step("anything"), run({ pieceId: "free-play", notesHit: 0 }))).toBe(true);
  });

  it("is kept going for the 7 days from tomorrow, filling the minutes picked", () => {
    expect(weekAfter("2026-12-28")).toEqual(["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"]);
    for (const minutes of [5, 10, 15]) expect(keepPieces(lesson, minutes).reduce((sum, planned) => sum + planned.minutes!, 0)).toBe(minutes);
    expect(keepPieces(lesson, 10).map((planned) => planned.pieceId)).toEqual(["long-bows", "lesson-two-strings", "quiz"]);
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

describe("the lessons after the first", () => {
  const pieces = [...lessonPieces(), ...allPieces()];
  const find = (id: string) => pieces.find((each) => each.id === id)!;
  // What a piece needs: each string and finger, each note length, rests, three beats in a bar and a start before the bar.
  const needs = ({ notes, beatsPerBar, pickup }: Piece) => [
    ...new Set([
      ...notes.map(({ pitch, beats = 1 }) => (pitch ? `${beats} beats` : "rests")),
      ...notes.filter(({ pitch }) => pitch).map(fillFingering).map(({ string, finger }) => string! + finger),
      ...(beatsPerBar ? ["three in a bar"] : []),
      ...(pickup ? ["upbeat"] : []),
    ]),
  ];

  it("bring in only their own new thing, in their piece and their scale", () => {
    const known = new Set(["D0", "A0", "1 beats", "2 beats", "4 beats"]);
    const added = LESSONS.slice(1).map(({ number, goal }) => {
      const see = STEPS[`${number}.see`];
      const own = see?.tool === "see" ? see.notes.map((pitch) => fillFingering({ pitch })).map(({ string, finger }) => string! + finger) : [];
      own.forEach((each) => known.add(each));
      const fresh = needs(find(goal.pieceId)).filter((each) => !known.has(each));
      fresh.forEach((each) => known.add(each));
      const scale = STEPS[`${number}.scale`];
      const early = scale?.tool === "practice" ? needs(find(scale.pieceId)).filter((each) => !known.has(each)) : [];
      return [number, ...fresh, ...early];
    });
    expect(added.filter(([, ...each]) => each.length)).toEqual([[8, "0.5 beats"], [12, "1.5 beats"], [13, "3 beats", "three in a bar"], [14, "upbeat"], [16, "rests"]]);
  });

  it("each have a name and a line on what's new, and enough names for their quiz", () => {
    expect(t.lessons.lessons.length).toBe(LESSONS.length);
    expect(t.lessons.lessons.slice(1).filter(({ name, tip }) => !name || !tip)).toEqual([]);
    for (const { number, stage } of LESSONS.slice(1)) {
      const read = STEPS[`${number}.read`];
      if (read.tool !== "quiz") throw Error("not a quiz");
      expect(new Set(read.settings.lessonNotes!.map((pitch) => pitch.slice(0, -1))).size).toBeGreaterThanOrEqual(read.settings.quizChoices!);
      expect(t.lessons.stages[stage]).toBeTruthy();
    }
  });

  it("take 15 to 25 minutes a day, and keep going for the minutes picked", () => {
    for (const each of LESSONS) {
      for (const { playing, reading } of each.days) {
        const minutes = [...playing, ...reading].reduce((sum, [, time]) => sum + time, 0);
        expect(minutes).toBeGreaterThanOrEqual(15);
        expect(minutes).toBeLessThanOrEqual(25);
      }
      for (const minutes of [5, 10, 15]) expect(keepPieces(each, minutes).reduce((sum, planned) => sum + planned.minutes!, 0)).toBe(minutes);
    }
  });

  it("have the piece slower first after 2 days missed, as the first does", () => {
    const [, second] = LESSONS;
    const log = [20, 21].map((day) => ({ ...run({}), pieceId: second.goal.pieceId, startedAt: `2026-12-${day}T12:00:00`, notesHit: 30, score: 70 }));
    expect(daySteps(second.days[3], goalTries(second, log, find(second.goal.pieceId))).playing.map(({ id }) => id)).toContain("2.slow");
  });

  it("tick slurs by a round of slurs, a rhythm by the whole scale in it, and listening by any notes found", () => {
    expect(finishesStep(step("11.drill"), run({ pieceId: "slurs", score: 50 }))).toBe(true);
    expect(finishesStep(step("11.drill"), run({ pieceId: "long-bows", score: 50 }))).toBe(false);
    expect(finishesStep(step("11.ear"), run({ pieceId: "note-guesser", score: 50 }))).toBe(true);
    const scale = find("d-major-1oct");
    expect(finishesStep(step("8.rhythm"), run({ pieceId: scale.id, notesHit: 15 }), scale)).toBe(false);
    expect(finishesStep(step("8.rhythm"), run({ pieceId: scale.id, notesHit: 90 }), scale)).toBe(true);
  });

  it("offer songs with only the notes and note lengths taught", () => {
    const songs = (number: number) => {
      const choose = STEPS[`${number}.songs`];
      return choose.tool === "choose" ? songsWith(pieces, choose.notes, choose.beats).map(({ id }) => id) : [];
    };
    expect(songs(3)).toContain("mary-had-a-little-lamb");
    expect(songs(3)).not.toContain("hot-cross-buns");
    expect(songs(8)).toContain("hot-cross-buns");
  });
});

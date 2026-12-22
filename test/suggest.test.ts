import { describe, expect, it } from "vitest";
import { difficulty } from "../src/music/difficulty";
import type { Piece } from "../src/music/notes";
import type { LogEntry } from "../src/practice/log";
import type { RoutinePiece } from "../src/practice/plan";
import { levelFrom, moveOn, nextMain, songsAtLevel, suggestRoutine } from "../src/practice/suggest";
import { builtInPieces, committedPieces } from "../src/storage";

const pieces = [...builtInPieces(), ...committedPieces()];
const songs = pieces.filter((piece) => piece.source !== "built-in");
const at = (level: number, nth = 0) => songs.filter((piece) => difficulty(piece) === level)[nth];
const find = (id: string) => pieces.find((piece) => piece.id === id)!;

// A whole run of a piece on a day of December 2026, or only its first notes.
function run(piece: Piece, score: number, day: number, notes = piece.notes.filter((note) => note.pitch).length): LogEntry {
  const notesHit = Math.round((notes * score) / 100);
  const startedAt = new Date(2026, 11, day, 12).toISOString();
  return { id: `${piece.id}-${day}`, startedAt, pieceId: piece.id, pieceTitle: piece.title, minutes: 5, passes: 1, notesHit, notesSkipped: notes - notesHit, averageCents: 9, averagePassSeconds: 40, slowest: [], score };
}

const history = [run(at(1), 97, 1), run(at(2), 95, 5), run(at(3), 92, 10), run(at(4), 82, 12)];
const byPart = (log: LogEntry[], picks = {}) => Object.fromEntries(suggestRoutine(pieces, log, [], 25, picks).map((suggestion) => [suggestion.part, suggestion]));

describe("the player's level", () => {
  it("is the hardest piece played whole at 90% or better", () => {
    expect(levelFrom(pieces, history).top).toBe(at(3));
    expect(levelFrom(pieces, [...history, run(at(6), 100, 13, 4)]).top).toBe(at(3));
    expect(levelFrom(pieces, []).top).toBeUndefined();
  });
});

describe("songs at the player's level", () => {
  it("are no harder than it, favorites first, and none before there's a level", () => {
    const picked = songsAtLevel(pieces, history, [at(1).id, at(6).id], 4);
    expect(picked.map((piece) => difficulty(piece))).toEqual([1, 3, 3, 3]);
    expect(songsAtLevel(pieces, [], [at(1).id], 4)).toEqual([]);
  });
});

describe("a suggested routine", () => {
  it("has a main piece a step up, already started first, its scale, one at the level and one left longest", () => {
    const { scale, main, easier, old } = byPart(history);
    expect(main).toMatchObject({ piece: at(4), reason: { why: "started", score: 82 } });
    expect(scale.piece.source).toBe("built-in");
    expect(difficulty(easier.piece)).toBe(3);
    expect(old).toMatchObject({ piece: at(1), reason: { why: "playedWell", day: "2026-12-01" } });
  });

  it("fills the minutes there are, with only the scale and the main piece on a short day", () => {
    const minutes = (day: 10 | 15 | 25 | 40) => suggestRoutine(pieces, history, [], day).map((suggestion) => suggestion.minutes);
    expect([10, 15, 25, 40].map((day) => minutes(day as 10).reduce((sum, part) => sum + part))).toEqual([10, 15, 25, 40]);
    expect(minutes(10)).toHaveLength(2);
  });

  it("starts from the easiest with no history", () => {
    expect(difficulty(byPart([]).main.piece)).toBe(1);
  });

  it("has the piece chosen with Swap, the others staying as they were, and never the same piece twice", () => {
    const first = byPart([]), swapped = byPart([], { main: at(6).id });
    expect(swapped.main).toMatchObject({ piece: at(6), reason: { why: "picked" } });
    expect([swapped.easier.piece, swapped.old.piece]).toEqual([first.easier.piece, first.old.piece]);
    const taken = byPart([], { main: first.easier.piece.id });
    expect(taken.main.piece).toBe(first.easier.piece);
    expect(new Set(Object.values(taken).map(({ piece }) => piece.id)).size).toBe(4);
  });
});

describe("moving on", () => {
  const days = Array(7).fill(true);
  const items = (): RoutinePiece[] => [
    { pieceId: "d-major-1oct", minutes: 5, days, part: "scale" },
    { pieceId: at(4).id, minutes: 10, days, part: "main" },
    { pieceId: at(3).id, minutes: 5, days, part: "easier" },
    { pieceId: at(2).id, days },
  ];
  const once = [...history, run(at(4), 91, 14)], twice = [...once, run(at(4), 94, 15)];

  it("is offered once the main piece is played well on 2 days, and again only after another when it's kept", () => {
    expect(nextMain(items(), pieces, once, [])).toBeNull();
    const step = nextMain(items(), pieces, twice, [])!;
    expect([step.from, difficulty(step.to), step.days]).toEqual([at(4), 5, 2]);
    const kept = items().map((item) => (item.part === "main" ? { ...item, keptAfter: 2 } : item));
    expect(nextMain(kept, pieces, twice, [])).toBeNull();
    expect(nextMain(kept, pieces, [...twice, run(at(4), 95, 16)], [])).not.toBeNull();
  });

  it("makes the main piece the easier one, changes the scale, and keeps minutes and the player's own pieces", () => {
    const list = items();
    moveOn(list, { from: at(4), to: at(5), scale: find("g-major-1oct") });
    expect(list.map(({ pieceId, minutes }) => [pieceId, minutes])).toEqual([["g-major-1oct", 5], [at(5).id, 10], [at(4).id, 5], [at(2).id, undefined]]);
  });
});

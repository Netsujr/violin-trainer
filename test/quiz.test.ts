import { describe, expect, it } from "vitest";
import { noteLabels } from "../src/music/notes";
import { levelNotes } from "../src/ui/guesser";
import { quizChoices } from "../src/ui/quiz";

const rolls = (...values: number[]) => () => values.shift()!;
const names = (pitches: string[]) => pitches.map((pitch) => noteLabels(pitch).letter);

describe("quiz", () => {
  it("offers the answer among others from the level, in a random place", () => {
    expect(quizChoices("A4", levelNotes("easy"), 3, rolls(0, 0, 0.5))).toEqual(["D5", "A4", "E4"]);
  });

  it("offers as many names as asked, each once, though the level has a note in two octaves", () => {
    for (const count of [3, 4, 6]) {
      const choices = quizChoices("D4", levelNotes("easy"), count);
      expect(new Set(names(choices)).size).toBe(count);
      expect(choices).toContain("D4");
    }
  });
});

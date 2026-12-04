import { describe, expect, it } from "vitest";
import { keyOf, moveInKey, secondViolin } from "../src/music/harmony";

const D = 2;

describe("second violin", () => {
  it("finds the major key a tune's notes fit, its last note settling a tie", () => {
    expect(keyOf([{ pitch: "D4" }, { pitch: "C#5" }, { pitch: "G4" }, { pitch: "D4" }])).toBe(D);
    expect(keyOf([{ pitch: "G4" }, { pitch: "A4" }, { pitch: "B4" }, { pitch: "G4" }])).toBe(7);
  });

  it("moves by the key's own scale steps, and by a minor third or fourth for a note outside it", () => {
    expect(moveInKey(62, -2, D)).toBe(59); // D4 down to B3
    expect(moveInKey(73, -2, D)).toBe(69); // C♯5 down to A4
    expect(moveInKey(62, -3, D)).toBe(57); // D4 down to A3
    expect(moveInKey(62, 2, D)).toBe(66); // D4 up to F♯4
    expect(moveInKey(60, -2, D)).toBe(57); // C4, outside D major, down 3 semitones
  });

  const tune = [{ pitch: "F#4", beats: 1 }, { pitch: "E4", beats: 0.5 }, { beats: 0.5 }, { pitch: "C#5", beats: 2 }, { pitch: "D5", beats: 4 }];

  it("plays a third below in the same rhythm, keeps the rests, and ends a fourth below", () => {
    expect(secondViolin(tune, "thirds")).toEqual([{ pitch: "D4", beats: 1 }, { pitch: "C#4", beats: 0.5 }, { beats: 0.5 }, { pitch: "A4", beats: 2 }, { pitch: "A4", beats: 4 }]);
  });

  it("plays a sixth below, and the tune an octave down", () => {
    expect(secondViolin(tune, "sixths").map((note) => note.pitch)).toEqual(["A3", "G3", undefined, "E4", "F#4"]);
    expect(secondViolin(tune, "octave").map((note) => note.pitch)).toEqual(["F#5", "E5", undefined, "C#4", "D4"]); // Up where down is too low
  });

  it("holds the home note through each phrase, resting with the tune, bowed again at each bar line", () => {
    expect(secondViolin(tune, "drone")).toEqual([{ pitch: "D4", beats: 1.5 }, { beats: 0.5 }, { pitch: "D4", beats: 2 }, { pitch: "D4", beats: 4 }]);
    // From beat 1 of a bar of 3, a phrase of 3½ beats: 2 to the bar line, then 1½.
    expect(secondViolin([{ pitch: "A4", beats: 3.5 }], "drone", 2, { beatsPerBar: 3, pickup: 0 }, 1)).toEqual([{ pitch: "D4", beats: 2 }, { pitch: "D4", beats: 1.5 }]);
  });

  it("goes a third above where a third or sixth below is lower than the violin goes", () => {
    const low = [{ pitch: "A3", beats: 1 }, { pitch: "D4", beats: 1 }];
    expect(secondViolin(low, "thirds")[0]).toEqual({ pitch: "C#4", beats: 1 });
    expect(secondViolin(low, "sixths")[1]).toEqual({ pitch: "F#4", beats: 1 });
  });

  it("plays a section in the key it's given", () => {
    expect(secondViolin([{ pitch: "B4", beats: 1 }, { pitch: "B4", beats: 1 }], "thirds", 2)[0].pitch).toBe("G4");
  });
});

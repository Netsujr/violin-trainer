import { OPEN_STRINGS } from "./fingering";
import { midiOf, type Piece, type StringName } from "./notes";

const LONG = 60;
const VERY_LONG = 100;

// How hard a piece is, from 1, the easiest, to 9: more strings, notes shorter than a beat, fingers away from the first
// pattern (a low 2 a little, a low 1, high 3 or 4th finger more) and more notes each add to it.
export function difficulty(piece: Piece) {
  const notes = piece.notes.filter((note) => note.pitch);
  const strings = new Set(notes.map((note) => note.string));
  const above = new Set(notes.map((note) => midiOf(note.pitch!) - OPEN_STRINGS[note.string as StringName]));
  const score =
    (strings.size > 1 ? 2 : 0) +
    Number(notes.some((note) => (note.beats ?? 1) < 1)) +
    Number(strings.size > 2) +
    Number(strings.size > 3 || notes.length > VERY_LONG) +
    Number(notes.length > LONG) +
    Number(above.has(3)) +
    ([1, 6, 7].some((semitones) => above.has(semitones)) ? 2 : 0);
  return Math.min(9, Math.max(1, score));
}

// The level on the gauge, 1 to 5.
export const levelOf = (piece: Piece) => Math.ceil(difficulty(piece) / 2);

import type { Piece } from "../music/notes";

// The exercises that aren't a piece: they have no notes, only their time and score. Each is logged, and can be planned,
// under its own name, in English like the pieces', and translated where it's shown.
const exercise = (id: string, title: string): Piece => ({ id, title, source: "listen", notes: [] });

export const FREE_PLAY = exercise("free-play", "Free play");
export const NOTE_GUESSER = exercise("note-guesser", "Note guesser");
export const LONG_BOWS = exercise("long-bows", "Long bows");
export const SLURS = exercise("slurs", "Slurs");
export const QUIZ = exercise("quiz", "Reading quiz");
// Long bows and slurs were one, in logs from before each had its own name.
export const OLD_TECHNIQUE = exercise("technique", "Technique");

// The ones that can be planned.
export const EXERCISES = [LONG_BOWS, SLURS, NOTE_GUESSER, QUIZ];
export const isExercise = (piece: Piece) => piece.source === "listen";

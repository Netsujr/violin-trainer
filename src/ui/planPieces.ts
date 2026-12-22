import { localTitle } from "../i18n";
import type { Piece } from "../music/notes";
import { EXERCISES } from "../practice/exercises";
import { allPieces, lessonPieces } from "../storage";

// What the player can add to a plan: every piece, and the exercises.
export const addablePieces = () => [...allPieces(), ...EXERCISES];
// What a plan can hold, which is also the lessons' own pieces, added by a finished lesson.
export const planPieces = () => [...addablePieces(), ...lessonPieces()];

// A planned piece's name, or its id once it's been deleted.
export const planTitle = (pieces: Piece[], pieceId: string, fallback = pieceId) => localTitle(pieceId, pieces.find((piece) => piece.id === pieceId)?.title ?? fallback);

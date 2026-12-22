import { difficulty } from "../music/difficulty";
import type { Piece } from "../music/notes";
import { isScale } from "../storage";
import { entryDay } from "./calendar";
import { wholeRun } from "./lessons";
import type { LogEntry } from "./log";
import type { RoutinePiece } from "./plan";

// A piece is played well at this score, and it's time for the next one after this many days of that.
const WELL = 90;
const WELL_DAYS = 2;
const FALLBACK_SCALE = "d-major-1oct";

// What a piece is in a suggested routine for: the main piece is a step above the player's level, the easier one at it.
export type Part = "scale" | "main" | "easier" | "old";
export type Reason =
  | { why: "inKey" | "goodScale" | "stepUp" | "hardest" | "atLevel" | "easyStart" | "favorite" | "warmUp" | "picked" }
  | { why: "started"; score: number }
  | { why: "playedWell"; day: string };
export type Suggestion = { part: Part; piece: Piece; minutes: number; reason: Reason };

// The minutes for each part, by the minutes there are in a day. Short days have only the scale and the main piece.
export const DAY_MINUTES = [10, 15, 25, 40] as const;
export type DayMinutes = (typeof DAY_MINUTES)[number];
const SPLIT: Record<DayMinutes, Partial<Record<Part, number>>> = {
  10: { scale: 5, main: 5 },
  15: { scale: 5, main: 10 },
  25: { scale: 5, main: 10, easier: 5, old: 5 },
  40: { scale: 5, main: 20, easier: 10, old: 5 },
};

type Played = { best: number | null; wellDays: Set<string>; lastDay: string };
type Rated = Played & { piece: Piece; level: number };

// Every piece but the scales, with how hard it is and how it has gone. Only whole runs with Keep moving have a score
// that counts, as a section says little about the rest.
function rate(pieces: Piece[], log: LogEntry[]): Rated[] {
  return pieces
    .filter((piece) => !isScale(piece))
    .map((piece) => {
      const entries = log.filter((entry) => entry.pieceId === piece.id);
      const scored = entries.filter((entry) => entry.score !== undefined && wholeRun(entry, piece));
      return {
        piece,
        level: difficulty(piece),
        best: scored.length ? Math.max(...scored.map((entry) => entry.score!)) : null,
        wellDays: new Set(scored.filter((entry) => entry.score! >= WELL).map(entryDay)),
        lastDay: entries.map(entryDay).sort().at(-1) ?? "",
      };
    });
}

const playedWell = (rated: Rated) => rated.wellDays.size > 0;

// The player's level, the hardest difficulty played well, or 0 before there's one, and the piece that shows it.
function levelOf(rated: Rated[]) {
  const top = rated.filter(playedWell).sort((a, b) => b.level - a.level || b.best! - a.best!)[0];
  return { level: top?.level ?? 0, top };
}

// What the level comes from: the hardest piece played well, and the scores of the pieces around it, easiest first.
export function levelFrom(pieces: Piece[], log: LogEntry[]) {
  const rated = rate(pieces, log);
  const scored = rated.filter(({ best }) => best !== null).sort((a, b) => a.level - b.level || b.best! - a.best!);
  const { top } = levelOf(rated);
  const at = top ? scored.indexOf(top) : 0;
  return { top: top?.piece, scores: scored.slice(Math.max(0, at - 2), at + 3).map(({ piece, best }) => ({ piece, score: best!, well: best! >= WELL })) };
}

// Songs the player can already play, up to count of them: at their level or a little under, favorites first. None before
// they have a level.
export function songsAtLevel(pieces: Piece[], log: LogEntry[], favorites: string[], count: number) {
  const rated = rate(pieces, log);
  const { level } = levelOf(rated);
  const liked = ({ piece }: Rated) => Number(favorites.includes(piece.id));
  return rated
    .filter((candidate) => candidate.level <= level)
    .sort((a, b) => liked(b) - liked(a) || b.level - a.level)
    .slice(0, count)
    .map(({ piece }) => piece);
}

// The pieces that could be the main one, from a step above the level on up, and the ones below only after those. At each
// step any already started come first, then favorites. Pieces played well on enough days are behind the player.
function mainPieces(rated: Rated[], level: number, favorites: string[], taken: string[] = []) {
  const ahead = rated.filter(({ piece, wellDays }) => wellDays.size < WELL_DAYS && !taken.includes(piece.id));
  const steps = (candidate: Rated) => (candidate.level > level ? candidate.level - level : 100 + level - candidate.level);
  const keen = ({ piece, best }: Rated) => (best ?? -1) + (favorites.includes(piece.id) ? 0.5 : 0);
  return ahead.sort((a, b) => steps(a) - steps(b) || keen(b) - keen(a));
}

// The one-octave scale in a piece's key, which its subtitle starts with, or D major when there isn't one.
function scaleFor(main: Piece, pieces: Piece[]) {
  const id = `${main.subtitle?.split(" · ")[0].toLowerCase().replace(" ", "-")}-1oct`;
  const inKey = pieces.find((piece) => piece.id === id && isScale(piece));
  return { scale: inKey ?? pieces.find((piece) => piece.id === FALLBACK_SCALE)!, inKey: Boolean(inKey) };
}

// A day's practice for the player's level. picks are the pieces the player chose for a part in place of the one suggested,
// by id. The other parts stay as they were, unless one had the piece just chosen.
export function suggestRoutine(pieces: Piece[], log: LogEntry[], favorites: string[], minutes: DayMinutes, picks: Partial<Record<Part, string>> = {}): Suggestion[] {
  const rated = rate(pieces, log);
  const { level } = levelOf(rated);
  const chosen = Object.values(picks);
  const taken: Rated[] = [];
  const pick = (part: Part, candidates: Rated[]) => {
    const suggested = candidates.find((candidate) => !taken.includes(candidate) && !chosen.includes(candidate.piece.id));
    if (suggested) taken.push(suggested);
    return rated.find(({ piece }) => piece.id === picks[part]) ?? suggested;
  };
  const nearest = (to: number) => rated.toSorted((a, b) => Math.abs(a.level - to) - Math.abs(b.level - to));

  const main = pick("main", mainPieces(rated, level, favorites));
  if (!main) return [];
  const easier = pick("easier", nearest(level));
  // Pieces played well, the one left longest first, then favorites no harder than those, then easy ones.
  const well = rated.filter(playedWell).sort((a, b) => a.lastDay.localeCompare(b.lastDay));
  const liked = rated.filter((candidate) => favorites.includes(candidate.piece.id) && candidate.level <= level);
  const old = pick("old", [...new Set([...well, ...liked, ...nearest(level - 1)])]);
  const { scale, inKey } = scaleFor(main.piece, pieces);

  const parts: Omit<Suggestion, "minutes">[] = [
    { part: "scale", piece: scale, reason: { why: inKey ? "inKey" : "goodScale" } },
    { part: "main", piece: main.piece, reason: main.best !== null ? { why: "started", score: main.best } : { why: !level ? "easyStart" : main.level > level ? "stepUp" : "hardest" } },
    ...(easier ? [{ part: "easier" as const, piece: easier.piece, reason: { why: level ? ("atLevel" as const) : ("easyStart" as const) } }] : []),
    ...(old ? [{ part: "old" as const, piece: old.piece, reason: playedWell(old) ? { why: "playedWell" as const, day: old.lastDay } : { why: favorites.includes(old.piece.id) ? ("favorite" as const) : ("warmUp" as const) } }] : []),
  ];
  return parts.flatMap((part) => (SPLIT[minutes][part.part] ? [{ ...part, ...(picks[part.part] && { reason: { why: "picked" as const } }), minutes: SPLIT[minutes][part.part]! }] : []));
}

// The next main piece, once the routine's has been played well on enough days, or on another since the player kept it.
export function nextMain(items: RoutinePiece[], pieces: Piece[], log: LogEntry[], favorites: string[]) {
  const item = items.find(({ part }) => part === "main");
  const rated = rate(pieces, log);
  const from = rated.find(({ piece }) => piece.id === item?.pieceId);
  if (!item || !from || from.wellDays.size < WELL_DAYS || from.wellDays.size <= (item.keptAfter ?? 0)) return null;
  const to = mainPieces(rated, levelOf(rated).level, favorites, items.map(({ pieceId }) => pieceId))[0];
  return to ? { from: from.piece, to: to.piece, scale: scaleFor(to.piece, pieces).scale, score: from.best!, days: from.wellDays.size } : null;
}

// Moves the routine on: the next piece is the main one, the last main piece is the easier one, and the scale follows.
// Each part keeps its minutes and days, and pieces the player added stay.
export function moveOn(items: RoutinePiece[], { from, to, scale }: { from: Piece; to: Piece; scale: Piece }) {
  const next: Partial<Record<Part, string>> = { main: to.id, easier: from.id, scale: scale.id };
  const moved = items.map(({ keptAfter: _, ...item }) => ({ ...item, pieceId: (item.part && next[item.part]) ?? item.pieceId }));
  // A piece the player already had, as a scale of their own, isn't there twice.
  items.splice(0, items.length, ...moved.filter((item, at) => moved.findIndex(({ pieceId }) => pieceId === item.pieceId) === at));
}

import { localNumber, localTitle, t } from "../i18n";
import { noteLabels, type Piece } from "../music/notes";
import { LONG_BOWS, NOTE_GUESSER, OLD_TECHNIQUE, SLURS } from "../practice/exercises";
import type { LogEntry } from "../practice/log";
import { progressOf, tuningOf } from "../practice/progress";
import { allPieces, libraryShelves, loadLog } from "../storage";
import { h, type Screen } from "./dom";
import { libraryGroups } from "./library";
import { measure } from "./progressChart";

export type GroupKey = ReturnType<typeof libraryShelves>[number][0];

// The tempo chart spans the tempos played, to the nearest 10 either side.
const TEMPO_STEP = 10;

// A day, as "12 Nov".
export const shortDay = (day: string) => new Date(`${day}T12:00`).toLocaleDateString(t.locale, { day: "numeric", month: "short" });
const chip = (content: string) => h("span", { className: "info-chip" }, content);
const BACK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
const note = (content: string) => h("p", { className: "progress-note" }, content);

// Where the piece plays a pitch, as it's fingered there.
function where(piece: Piece, pitch: string) {
  const fingered = piece.notes.find((candidate) => candidate.pitch === pitch);
  return fingered?.string && fingered.finger ? ` · ${t.onString(t.strings[fingered.string], t.finger(fingered.finger))}` : "";
}

// The notes played out of tune, each a chip saying how far and which way, or that there are none, or not enough to say.
function tuning(piece: Piece, entries: LogEntry[]) {
  const { off, inTune } = tuningOf(entries, piece.id);
  if (!off.length) return [note(inTune ? t.allInTune : t.tuningNeedsMore)];
  const chips = off.map(({ pitch, cents }) => {
    const { letter, solfege } = noteLabels(pitch);
    return chip(`${letter} (${solfege})${where(piece, pitch)} · ${cents > 0 ? t.sharpBy(cents) : t.flatBy(-cents)}`);
  });
  return [h("h4", {}, t.outOfTune), h("div", { className: "chip-row" }, ...chips)];
}

// A piece as a card: its name, days, minutes and last day, then what's given in day (the Calendar's runs on the day
// picked), and its out-of-tune notes on the left, and its score and tempo over time, or a number each after one day, on the right. A Listen exercise has
// no notes, so only its score.
export function pieceProgress(piece: Piece, entries: LogEntry[], day: Node[] = []) {
  const exercise = piece.notes.length === 0;
  const { minutes, daysPractised, lastDay, scored } = progressOf(entries, piece.id);
  const points = (value: (day: (typeof scored)[number]) => number | null) => scored.map((day) => ({ label: shortDay(day.day), value: value(day) }));
  const bpms = scored.flatMap((day) => day.bpm ?? []);
  const tempoRange = { min: Math.floor((Math.min(...bpms) - 5) / TEMPO_STEP) * TEMPO_STEP, max: Math.ceil((Math.max(...bpms) + 5) / TEMPO_STEP) * TEMPO_STEP };
  const charts = scored.some((day) => day.score !== null)
    ? [
        measure(points((day) => day.score), { title: t.scoreChart, min: 0, max: 100, format: (value) => `${value}%` }),
        ...(bpms.length ? [measure(points((day) => day.bpm), { title: t.tempoChart, ...tempoRange, format: String })] : []),
      ]
    : [note(exercise ? t.noExerciseScoresYet : t.noScoresYet)];
  return h(
    "article",
    { className: "progress-piece" },
    h(
      "div",
      { className: "progress-about" },
      h(
        "header",
        {},
        h("strong", {}, localTitle(piece.id, piece.title)),
        h("div", { className: "chip-row" }, chip(t.days(daysPractised)), chip(`${localNumber(minutes, 1)} min`), chip(t.lastPractised(shortDay(lastDay!)))),
      ),
      ...day,
      ...(exercise ? [] : tuning(piece, entries)),
    ),
    ...charts,
  );
}

// The pieces not practised yet, named together at the end, or nothing when there are none.
export const notPractised = (titles: string[]) =>
  titles.length ? [h("div", { className: "progress-not-yet" }, h("p", { className: "dock-label" }, t.notPractisedLabel), h("div", { className: "chip-row" }, ...titles.map(chip)))] : [];

// Listen's scored exercises, with the two in Technique as one only when the log has some from when they were.
const listenExercises = (entries: LogEntry[]) => [NOTE_GUESSER, LONG_BOWS, SLURS, ...(entries.some((entry) => entry.pieceId === OLD_TECHNIQUE.id) ? [OLD_TECHNIQUE] : [])];

// How each piece in a Library group is coming along, the most recently practised first, with those not yet practised
// named at the end. "listen" is Listen's note guesser, long bows and slurs, opened from Listen. A group keeps Library's groups
// by its title, its own lit, and pickGroup opens another in Library.
export function progressScreen(group: GroupKey | "listen", back: () => void, pickGroup: (key: GroupKey) => void): Screen {
  const entries = loadLog();
  const pieces = group === "listen" ? listenExercises(entries) : (libraryShelves(allPieces()).find(([key]) => key === group)?.[1] ?? []);
  const from = group === "listen" ? t.screens.Listen : t[group];
  const lastDays = new Map(pieces.map((piece) => [piece.id, progressOf(entries, piece.id).lastDay]));
  const practised = pieces.filter((piece) => lastDays.get(piece.id)).sort((a, b) => lastDays.get(b.id)!.localeCompare(lastDays.get(a.id)!));
  const notYet = pieces.filter((piece) => !lastDays.get(piece.id)).map((piece) => localTitle(piece.id, piece.title));

  return {
    element: h(
      "section",
      { className: "progress" },
      h(
        "div",
        { className: "title-row" },
        h("button", { type: "button", className: "ghost-button icon-only progress-back", innerHTML: BACK_ICON, ariaLabel: t.backTo(from), title: t.backTo(from), onclick: back }),
        h("h1", {}, t.progressOf(from)),
        ...(group === "listen" ? [] : [libraryGroups(() => group, pickGroup).element]),
      ),
      ...practised.map((piece) => pieceProgress(piece, entries)),
      ...notPractised(notYet),
    ),
    leave() {},
  };
}

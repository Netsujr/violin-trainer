import { localNumber, t } from "../../i18n";
import { noteLabels, type Meter, type PieceNote } from "../../music/notes";
import { buildEntry, scorePercent } from "../../practice/log";
import type { Session } from "../../practice/session";
import { landingSummary, spotScore, troubleSpots, type TroubleSpot } from "../../practice/trouble";
import { passCents } from "../../storage";
import { h } from "../dom";
import type { Section } from "../highway";

function tally(results: Map<number, boolean>) {
  const hit = [...results.values()].filter(Boolean).length;
  return { hit, missed: results.size - hit, percent: scorePercent(hit, results.size) };
}

// The score and its counts on one line, for the title row. Empty until a note is judged.
function scoreLine(results: Map<number, boolean> | null) {
  if (!results?.size) return "";
  const { hit, missed, percent } = tally(results);
  return `${t.score(percent)} · ${t.hitMissed(hit, missed)}`;
}

// How the finger landed on the notes played, the first time on each: how many in tune, and the notes it landed off most.
// Nothing if it always landed in tune.
function landingLine(session: Session) {
  const { landed, total, off } = landingSummary(session.piece.notes, session.landings, passCents());
  const offText = off.map(({ pitch, times, flat }) => `${noteLabels(pitch).solfege} ${t.tuningWords[flat ? "flat" : "sharp"]}${times > 1 ? ` ×${times}` : ""}`);
  return landed < total ? [t.landed(landed, total), ...offText].join(" · ") : "";
}

// What a run that waited for each note comes to: how many notes and how long they took, how in tune, and the slowest.
function summary(session: Session) {
  const entry = buildEntry(session, performance.now());
  const cents = Math.round(entry.averageCents ?? 0);
  return {
    done: t.notesDone(entry.notesHit, localNumber(session.lastRunSeconds, 0)),
    tuning: t.onAverage(t.tuningWords[Math.abs(cents) < IN_TUNE_CENTS ? "inTune" : cents < 0 ? "littleFlat" : "littleSharp"]),
    slowest: t.slowest(entry.slowest.map((note) => `${noteLabels(note.pitch).solfege} (${localNumber(note.seconds, 1)} s)`).join(", ")),
  };
}

// A scored run's trouble spots are chips: tapping one picks it, shown with onSpot, and each tap after plays it once more, up to 5×.
// Practise then plays the picked spot that many times.
const MOST_ROUNDS = 5;
// A run this near on average reads as in tune.
const IN_TUNE_CENTS = 5;
type SpotActions = { onSpot(spot: TroubleSpot | null): void; onPractise(spot: TroubleSpot, rounds: number): void };

// spotScores: how the last round of each spot practised went, by its notes, shown on its chip.
const spotKey = ({ first, last }: Section) => `${first}-${last}`;

function troubleChips(spots: TroubleSpot[], spotScores: Map<string, number>, { onSpot, onPractise }: SpotActions) {
  let picked: { spot: TroubleSpot; rounds: number } | null = null;
  const practise = h("button", { type: "button", className: "trouble-practise", textContent: t.practise, hidden: true, onclick: () => onPractise(picked!.spot, picked!.rounds) });
  const chips = spots.map((spot) => {
    const chip = h("button", { type: "button", className: "trouble-chip" });
    const practised = spotScores.get(spotKey(spot));
    const label = t.troubleSpot(spot.firstBar, spot.lastBar, spot.missed) + (practised === undefined ? "" : ` · ${practised}%`);
    const draw = () => {
      const on = picked?.spot === spot;
      chip.textContent = on ? `${label} · ${picked!.rounds}×` : label;
      chip.ariaPressed = String(on);
    };
    chip.onclick = () => {
      picked = picked?.spot !== spot ? { spot, rounds: 1 } : picked.rounds < MOST_ROUNDS ? { spot, rounds: picked.rounds + 1 } : null;
      chips.forEach((other) => other.draw());
      practise.hidden = !picked;
      onSpot(picked?.spot ?? null);
    };
    draw();
    return Object.assign(chip, { draw });
  });
  return spots.length ? [h("div", { className: "trouble-spots" }, h("p", {}, t.workOn), ...chips, practise)] : [];
}

type Shown = { results: Map<number, boolean> | null; listening: boolean; notes: PieceNote[]; meter: Meter };

// How a run went, over the lanes it was played on: the score, big, then what to work on and Play again. See the notes
// puts the score in the title row instead. After a trouble spot's rounds (spot given), the card goes back to the whole run's, so another spot can be practised.
export function createResults(board: { showScore(text: string): void }, onPlayAgain: () => void, spotActions: SpotActions) {
  const element = h("div", { className: "stats" });
  let whole: { session: Session; shown: Shown } | null = null;
  const spotScores = new Map<string, number>();

  function render(session: Session, { results, listening, notes, meter }: Shown) {
    const waited = !results && listening ? summary(session) : null;
    const line = !listening ? t.playedAlong : waited ? `${waited.done} · ${waited.tuning}` : scoreLine(results);
    const scored = results && listening ? tally(results) : null;
    // A play-along with nothing heard has only its line.
    const [big, under] = scored ? [`${scored.percent}%`, t.notesRight(scored.hit, scored.hit + scored.missed)] : waited ? [waited.done, waited.tuning] : [line, ""];
    const landing = listening ? landingLine(session) : "";
    const lines = [under, waited?.slowest ?? "", landing].filter(Boolean).map((text) => h("p", {}, text));
    const close = () => {
      element.replaceChildren();
      board.showScore(line);
    };
    board.showScore("");
    element.replaceChildren(
      h("div", { className: "stats-score" }, h("p", { className: "score" }, big), ...lines),
      h("div", { className: "stats-next" }, ...troubleChips(scored ? troubleSpots(notes, results!, meter) : [], spotScores, spotActions), h("div", { className: "stats-buttons" }, h("button", { type: "button", textContent: t.playAgain, onclick: onPlayAgain }), h("button", { type: "button", className: "secondary outline", textContent: t.seeNotes, onclick: close }))),
    );
  }

  return {
    element,
    // The score so far, as notes are judged. A play-along with nothing heard has none.
    live: (results: Map<number, boolean> | null) => board.showScore(scoreLine(results)),
    show(session: Session, shown: Shown & { spot?: Section | null }) {
      if (shown.spot && whole) {
        const score = shown.results && spotScore(shown.results, shown.spot);
        if (score !== null) spotScores.set(spotKey(shown.spot), score);
        return render(whole.session, whole.shown);
      }
      whole = { session, shown };
      spotScores.clear();
      render(session, shown);
    },
    clear() {
      element.replaceChildren();
      board.showScore("");
    },
  };
}

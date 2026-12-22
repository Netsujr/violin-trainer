import { localNumber, localTitle, t } from "../i18n";
import type { Piece } from "../music/notes";
import { piecesOn, planDone, summarise, wholeMinutes } from "../practice/calendar";
import { planOn, type PlannedPiece } from "../practice/plan";
import { OLD_TECHNIQUE } from "../practice/exercises";
import type { LogEntry } from "../practice/log";
import { getRecording, getSettings } from "../storage";
import { planSection } from "./calendarPlan";
import { h } from "./dom";
import { planTitle } from "./planPieces";
import { notPractised, pieceProgress, shortDay } from "./progress";
import { chip, openRecording, timeOf } from "./recordingDialog";
import { CHART_ICON, NOTE_ICON } from "./toggles";

// A day, as "Thursday 26 November".
const longDay = (day: string) => new Date(`${day}T12:00`).toLocaleDateString(t.locale, { weekday: "long", day: "numeric", month: "long" });

// A piece's runs of one kind on a day, added up, each part its own chip.
const describeRuns = (runs: ReturnType<typeof summarise>[number]) =>
  [
    `${t.runs(runs.runs)}, ${localNumber(runs.minutes, 1)} min`,
    ...(runs.playedAlong
      ? [t.playedAlongRuns]
      : runs.scored
        ? [t.score(runs.score), ...(runs.hit + runs.missed ? [t.hitMissed(runs.hit, runs.missed)] : [])]
        : [t.passes(runs.passes), t.hitSkipped(runs.hit, runs.missed)]),
    runs.averageCents === null ? null : t.centsOff(Math.round(runs.averageCents)),
  ]
    .filter((part) => part !== null)
    .map(chip);

// How the day's pieces are coming along, opened from the chart button by its total: each piece practised that day, then
// the rest of its plan, as its Progress card with that day's runs under its name, and planned pieces never practised
// named at the end. Free play, and pieces since deleted, have no card.
function openDayProgress(day: string, entries: LogEntry[], pieces: Piece[]) {
  const practised = piecesOn(entries, day);
  const ids = new Set([...practised.map((piece) => piece.pieceId), ...planOn(getSettings(), day).map((piece) => piece.pieceId)]);
  const known = [...ids].flatMap((id) => [...pieces, OLD_TECHNIQUE].find((piece) => piece.id === id) ?? []);
  const played = (piece: Piece) => entries.some((entry) => entry.pieceId === piece.id);
  const runsOn = (piece: Piece) => {
    const sessions = practised.find((candidate) => candidate.pieceId === piece.id)?.sessions;
    return sessions ? [h("h4", {}, shortDay(day)), h("ul", { className: "day-runs" }, ...summarise(sessions).map((runs) => h("li", { className: "chip-row" }, ...describeRuns(runs))))] : [];
  };
  const heading = t.progressOf(longDay(day));
  const dialog = h(
    "dialog",
    {
      className: "day-progress",
      ariaLabel: heading,
      onclick(event) {
        if (event.target === dialog) dialog.close();
      },
      onclose: () => dialog.remove(),
    },
    h(
      "article",
      {},
      h("header", {}, h("button", { className: "close", ariaLabel: t.close, onclick: () => dialog.close() }), h("strong", {}, heading)),
      ...known.filter(played).map((piece) => pieceProgress(piece, entries, runsOn(piece))),
      ...notPractised(known.filter((piece) => !played(piece)).map((piece) => localTitle(piece.id, piece.title))),
    ),
  );
  document.body.append(dialog);
  dialog.showModal();
}

type Options = {
  entries: LogEntry[];
  pieces: Piece[];
  // Opens a planned piece where it's played.
  open: (planned: PlannedPiece) => void;
  // The plan changed, so the month redraws too.
  onChange: () => void;
};

// The day picked, beside the month: its date and how much of its plan is done, the plan, with its tools and each
// piece's minutes and recordings, then the day's total, with the chart button opening how its pieces are coming along, and
// what was practised that wasn't planned. Today and later days can be planned, and a day still to come has only its plan.
export function createDayPanel({ entries, pieces, open, onChange }: Options) {
  const settings = getSettings();
  const element = h("section", { className: "day-details" });

  function render(selected: string, today: string) {
    const practised = piecesOn(entries, selected);
    const minutesOf = new Map(practised.map((piece) => [piece.pieceId, piece.minutes]));
    const total = practised.reduce((sum, piece) => sum + piece.minutes, 0);
    const plan = planOn(settings, selected);
    const done = plan.length ? planDone(plan, minutesOf) : null;
    const ahead = selected > today;
    const recordings = (pieceId: string) => practised.find((piece) => piece.pieceId === pieceId)?.sessions.filter((session) => session.recordingId).map(recordingButton) ?? [];
    const planned = planSection({ day: selected, today, pieces, practised: minutesOf, recordings, open, onChange });
    const progressButton = h("button", {
      type: "button",
      className: "day-progress-button",
      innerHTML: CHART_ICON,
      title: t.progress,
      ariaLabel: t.progress,
      onclick: () => openDayProgress(selected, entries, pieces),
    });

    const unplanned = practised.filter((piece) => !plan.some((planned) => planned.pieceId === piece.pieceId));
    const pieceBlocks = unplanned.map((piece) =>
      h(
        "div",
        { className: "day-piece" },
        h("div", { className: "day-piece-title" }, h("strong", {}, planTitle(pieces, piece.pieceId, piece.title), ...recordings(piece.pieceId)), chip(`${wholeMinutes(piece.minutes)} min`)),
      ),
    );
    element.replaceChildren(
      h("div", {}, h("h2", { className: "day-title" }, longDay(selected)), ...(done && !ahead ? [h("p", { className: "day-summary" }, t.planDoneOf(done.met, plan.length))] : [])),
      h("div", { className: "day-plan" }, h("div", { className: "panel-top" }, h("p", { className: "panel-heading" }, selected >= today ? t.justThisDay : t.plan, " ", planned.total), h("div", { className: "plan-add" }, ...planned.tools)), ...planned.list),
      ...(ahead ? [] : [h("div", {}, h("p", { className: "panel-heading day-total" }, total > 0 ? t.practisedFor(String(wholeMinutes(total))) : t.nothingPractised, ...(total > 0 ? [progressButton] : [])), ...pieceBlocks)]),
    );
  }

  // A little note by the piece for each recorded run, opening it to play back.
  function recordingButton(entry: LogEntry) {
    const label = t.recordedAt(timeOf(entry));
    const button = h("button", { type: "button", className: "recording-note", innerHTML: NOTE_ICON, title: label, ariaLabel: label });
    getRecording(entry.recordingId!).then((recording) => {
      // One that couldn't be saved, or has since been deleted, has no note.
      if (!recording) return button.remove();
      const piece = pieces.find((candidate) => candidate.id === entry.pieceId);
      button.onclick = () => openRecording(entry, recording, piece, () => button.remove());
    });
    return button;
  }

  return { element, render };
}

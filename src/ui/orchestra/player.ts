import { roomFor, sharedAudioContext } from "../../audio/reference";
import { t } from "../../i18n";
import { fillFingering } from "../../music/fingering";
import { SECOND_STYLES, secondViolin } from "../../music/harmony";
import { COMMON_TIME, midiOf, type Meter, type PieceNote } from "../../music/notes";
import { getSettings } from "../../storage";
import { h } from "../dom";
import { createHighway } from "../highway";
import { COLLAPSED_BEAT_WIDTH, createStaff } from "../staff";
import { createCountInStepper } from "../practice/options";
import { namedChoice } from "../panels";
import { chipGroup, CLOSE_ICON, GROW_ICON, SHRINK_ICON, wordToggle } from "../toggles";

export const PARTS = ["tune", ...SECOND_STYLES] as const;
export type Part = (typeof PARTS)[number];

// The moving line's height, in the staff's units.
const LINE_UNITS = 160;
// The staff is drawn as large as its panel has the height for, up to about this many bars across, but no smaller than
// this scale, so it stays readable.
const BARS_ACROSS = 4;
const SMALLEST_SCALE = 0.75;
// How quickly a player muted or brought back while playing goes or comes in, so it doesn't click.
const SWITCH_SECONDS = 0.03;

type Deps = {
  // The part changed, so what's heard must be written again.
  onPart: () => void;
  // Muted, unmuted, or taken as the player's own seat.
  onMix: () => void;
  onYou: () => void;
  onRemove: () => void;
};

// One player in the orchestra, a panel: its name and part along the top, Staff or Lanes, Mute and I play this, then its
// staff or lanes, which move with the rest. Its corner buttons make it small, down to its top row, and close it. I play
// this makes it the player's own seat: silent, picked out, and counted in.
export function createPlayer(startPart: Part, { onPart, onMix, onYou, onRemove }: Deps) {
  const settings = getSettings();
  let part: Part = startPart;
  let view: "staff" | "lanes" = "staff";
  let notes: PieceNote[] = [];
  let starts = [0];
  let current = -1;
  let small = false;
  let beatNow = 0;
  let meter = COMMON_TIME;
  // Its volume, kept until it first plays, as the sound only starts once something is pressed.
  let level = 1;
  let output: GainNode | null = null;

  const staff = createStaff(600, true);
  const highway = createHighway(() => {}, () => {});
  // The lanes move by the beat alone, rather than gliding to each note.
  highway.showResults(new Map());
  const name = h("h2", { className: "player-name" });
  const mute = wordToggle(t.mute, false, (on) => {
    element.classList.toggle("muted", on);
    onMix();
  });
  const you = wordToggle(t.iPlay, false, (on) => {
    takeSeat(on);
    if (on) onYou();
    onMix();
  });
  const switches = h("div", { role: "group", className: "switches" }, mute, you);
  const countIn = namedChoice(t.countIn, createCountInStepper(() => {}));
  const views = chipGroup(t.view, ["staff", "lanes"] as const, (value) => t[value], () => view, (value) => {
    view = value;
    layOut();
  });
  // The first one's also has what's on the notes, which goes for them all.
  const choices = h("div", { className: "panel-choices" }, views, countIn, switches);
  const size = h("button", { type: "button", className: "panel-size", onclick: () => { small = !small; layOut(); } });
  const remove = h("button", { type: "button", className: "panel-close", innerHTML: CLOSE_ICON, onclick: onRemove });
  const element = h(
    "section",
    { className: "stage-panel orchestra-player" },
    h(
      "div",
      { className: "panel-head" },
      name,
      chipGroup(t.part, [...PARTS], (value) => t.parts[value], () => part, (value) => {
        part = value;
        onPart();
      }),
      choices,
    ),
    staff.element,
    highway.element,
    size,
    remove,
  );

  // The seat is silent anyway, so it has no Mute, and only it is counted in.
  function takeSeat(on: boolean) {
    you.ariaPressed = String(on);
    element.classList.toggle("you", on);
    mute.hidden = on;
    countIn.hidden = !on;
  }

  // Its staff or its lanes, or only its top row when it's small.
  function layOut() {
    element.classList.toggle("small", small);
    element.classList.toggle("staff-panel", !small && view === "staff");
    element.classList.toggle("lanes-panel", !small && view === "lanes");
    staff.element.hidden = small || view !== "staff";
    highway.element.hidden = small || view !== "lanes";
    views.hidden = small;
    size.innerHTML = small ? GROW_ICON : SHRINK_ICON;
    size.ariaPressed = String(!small);
  }
  takeSeat(false);
  layOut();

  // The staff and the lanes fit their panel. One that's hidden is fitted when it's shown.
  function refit() {
    const { clientWidth, clientHeight } = staff.element;
    if (clientWidth > 0) {
      const scale = Math.max(SMALLEST_SCALE, Math.min(clientHeight / LINE_UNITS, clientWidth / (BARS_ACROSS * meter.beatsPerBar * COLLAPSED_BEAT_WIDTH)));
      element.style.setProperty("--timeline-scale", String(scale));
      staff.resize(clientWidth / scale, scale);
    }
    if (highway.element.clientWidth > 0) highway.resize();
    draw();
    moveTo(beatNow);
  }

  function moveTo(beat: number) {
    beatNow = beat;
    staff.follow(beat);
    highway.moveToBeat(beat);
  }
  // Switching between them, or showing them again, changes their size, which fits them afresh.
  const observer = new ResizeObserver(refit);
  observer.observe(staff.element);
  observer.observe(highway.element);

  function draw() {
    if (notes.length === 0) return;
    staff.draw(notes, current, { names: settings.toggles.noteNames, fingers: settings.toggles.fingers });
    highway.draw(notes, current, 0);
  }

  return {
    element,
    choices,
    get part() {
      return part;
    },
    get you() {
      return you.ariaPressed === "true";
    },
    // Heard: not muted, and not the seat the player plays themselves.
    get audible() {
      return mute.ariaPressed !== "true" && you.ariaPressed !== "true";
    },
    // Where the player's notes go, with its own volume.
    get output() {
      const context = sharedAudioContext();
      if (!output) {
        output = new GainNode(context, { gain: level });
        output.connect(roomFor(context));
      }
      return output;
    },
    setLevel(next: number) {
      level = next;
      output?.gain.setTargetAtTime(level, output.context.currentTime, SWITCH_SECONDS);
    },
    // Another player took the seat.
    leaveSeat() {
      takeSeat(false);
    },
    // Its number in the orchestra, and whether it can be made small or removed, which the last one can't.
    place(number: number, removable: boolean) {
      name.textContent = t.violinNumber(number);
      switches.ariaLabel = name.textContent;
      size.ariaLabel = t.panelBig(name.textContent);
      remove.ariaLabel = t.removePlayer(name.textContent);
      size.hidden = remove.hidden = !removable;
      if (!removable) small = false;
      layOut();
    },
    // The part for a tune, or a stretch of it starting on a beat, in the piece's key, with fingers to read it by.
    compose(tune: PieceNote[], tonic: number, startBeat = 0) {
      return part === "tune" ? tune : secondViolin(tune, part, tonic, meter, startBeat).map(fillFingering);
    },
    // The piece's notes for this player, shown from its start.
    load(tune: PieceNote[], tonic: number, pieceMeter: Meter) {
      meter = pieceMeter;
      notes = this.compose(tune, tonic);
      starts = [0];
      for (const note of notes) starts.push(starts.at(-1)! + (note.beats ?? 1));
      staff.setMeter(meter);
      highway.setMeter(meter);
      this.follow(null);
      refit();
    },
    // Moves to a beat, with the note there picked out, or back to the start with none at null.
    follow(beat: number | null) {
      const index = beat === null ? -1 : Math.min(notes.length - 1, starts.findLastIndex((start) => start <= beat));
      if (index !== current) {
        current = index;
        draw();
      }
      moveTo(beat ?? 0);
    },
    // What it's sounding, and the note before, whose echo may still be heard, as pitches; none when it's not heard.
    sounding() {
      if (!this.audible || current < 0) return [];
      return [notes[current], notes.slice(0, current).findLast((note) => note.pitch)].flatMap((note) => (note?.pitch ? [midiOf(note.pitch)] : []));
    },
    draw,
    leave: () => observer.disconnect(),
  };
}

import { roomFor, sharedAudioContext } from "../../audio/reference";
import { t } from "../../i18n";
import { fillFingering } from "../../music/fingering";
import { SECOND_STYLES, secondViolin } from "../../music/harmony";
import { COMMON_TIME, midiOf, type Meter, type PieceNote } from "../../music/notes";
import { getSettings } from "../../storage";
import { h } from "../dom";
import { BEAT_WIDTH, createHighway, HEIGHT as LANES_HEIGHT } from "../highway";
import { COLLAPSED_BEAT_WIDTH, createStaff } from "../staff";
import { chipGroup, DRONE_ICON, iconsOnly, LANES_ICON, NOTE_ICON, OCTAVE_ICON, SIXTHS_ICON, STAFF_ICON, THIRDS_ICON, TRASH_ICON, wordToggle } from "../toggles";

export const PARTS = ["tune", ...SECOND_STYLES] as const;
export type Part = (typeof PARTS)[number];

// The moving line's height, in the staff's units.
const LINE_UNITS = 160;
// The staff and the lanes are drawn large enough for about this many bars to fit across, but no smaller than this
// scale, so a phone still shows them readably, with fewer bars.
const BARS_ACROSS = 4;
const SMALLEST_SCALE = 0.55;
const PART_ICONS: Record<Part, string> = { tune: NOTE_ICON, thirds: THIRDS_ICON, sixths: SIXTHS_ICON, octave: OCTAVE_ICON, drone: DRONE_ICON };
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

// One player in the orchestra: a header with its name, its part, Staff or Lanes, Mute, Hide, You and a bin, over its
// staff or lanes, which move with the rest. You is the seat the player plays themselves: silent, and picked out.
export function createPlayer(startPart: Part, { onPart, onMix, onYou, onRemove }: Deps) {
  const settings = getSettings();
  let part: Part = startPart;
  let view: "staff" | "lanes" = "staff";
  let notes: PieceNote[] = [];
  let starts = [0];
  let current = -1;
  let beatNow = 0;
  let meter = COMMON_TIME;
  // Its volume, kept until it first plays, as the sound only starts once something is pressed.
  let level = 1;
  let output: GainNode | null = null;

  const staff = createStaff(600, true);
  const highway = createHighway(() => {}, () => {});
  // The lanes move by the beat alone, rather than gliding to each note.
  highway.showResults(new Map());
  const staffPanel = h("div", { className: "stage-panel staff-panel" }, staff.element);
  const lanesPanel = h("div", { className: "stage-panel lanes-panel", hidden: true }, highway.element);
  const display = h("div", { className: "player-display" }, staffPanel, lanesPanel);

  const name = h("h2", { className: "player-name" });
  const mute = wordToggle(t.mute, false, onMix);
  const hide = wordToggle(t.hide, false, (on) => (display.hidden = on));
  const you = wordToggle(t.you, false, (on) => {
    element.classList.toggle("you", on);
    if (on) onYou();
    onMix();
  });
  const switches = h("div", { role: "group", className: "segments player-switches" }, mute, hide, you);
  const remove = h("button", { type: "button", className: "ghost-button player-remove", innerHTML: TRASH_ICON, onclick: onRemove });
  const element = h(
    "section",
    { className: "orchestra-player" },
    h(
      "div",
      { className: "player-head" },
      name,
      iconsOnly(
        chipGroup(t.part, [...PARTS], (value) => t.parts[value], () => part, (value) => {
          part = value;
          onPart();
        }),
        PARTS.map((value) => PART_ICONS[value]),
      ),
      iconsOnly(
        chipGroup(t.view, ["staff", "lanes"] as const, (value) => t[value], () => view, (value) => {
          view = value;
          staffPanel.hidden = view !== "staff";
          lanesPanel.hidden = view !== "lanes";
        }),
        [STAFF_ICON, LANES_ICON],
      ),
      switches,
      remove,
    ),
    display,
  );

  // The staff and the lanes are sized by their width, for about BARS_ACROSS bars across, and their row's height
  // follows. One that's hidden is fitted when it's shown.
  function refit() {
    const across = (width: number, beatWidth: number) => Math.max(SMALLEST_SCALE, width / (BARS_ACROSS * meter.beatsPerBar * beatWidth));
    if (staff.element.clientWidth > 0) {
      const scale = across(staff.element.clientWidth, COLLAPSED_BEAT_WIDTH);
      staffPanel.style.setProperty("--timeline-scale", String(scale));
      staffPanel.style.setProperty("--line-height", `${LINE_UNITS * scale}px`);
      staff.resize(staff.element.clientWidth / scale, scale);
    }
    if (highway.element.clientWidth > 0) {
      lanesPanel.style.setProperty("--lanes-height", `${LANES_HEIGHT * across(highway.element.clientWidth, BEAT_WIDTH)}px`);
      highway.resize();
    }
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
  observer.observe(staffPanel);
  observer.observe(lanesPanel);

  function draw() {
    if (notes.length === 0) return;
    staff.draw(notes, current, { names: settings.toggles.noteNames, fingers: settings.toggles.fingers });
    highway.draw(notes, current, 0);
  }

  return {
    element,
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
      you.ariaPressed = "false";
      element.classList.remove("you");
    },
    // Its number in the orchestra, and whether it can be removed, which the last one can't.
    place(number: number, removable: boolean) {
      name.textContent = t.violinNumber(number);
      switches.ariaLabel = name.textContent;
      remove.ariaLabel = t.removePlayer(name.textContent);
      remove.hidden = !removable;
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

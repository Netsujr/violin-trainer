import { t } from "../i18n";
import type { PieceNote, StringName } from "../music/notes";
import { beatInBar, COMMON_TIME, noteLabels, type Meter } from "../music/notes";
import { getSettings } from "../storage";
import { h } from "./dom";
import { scaleToFit } from "./layout";

const LANES: StringName[] = ["E", "A", "D", "G"];
const LANE_HEIGHT = 84;
export const HEIGHT = LANE_HEIGHT * LANES.length;
export const HIT_X = 130;
export const BEAT_WIDTH = 120;
const TILE_GAP = 8;
const TILE_HEIGHT = 74;
const OUTLINE_GAP = 3;
const OUTLINE_CORNER = 11;
// Matches the palette in styles/base.css: dark tiles with light labels, the note to play brass, a hit pale blue and a
// miss a muted red, those three with dark labels.
const TILE_COLOR = "#222a37";
const CURRENT_COLOR = "#e6ae48";
const HIT_TILE_COLOR = "#9ed8ff";
const MISS_TILE_COLOR = "#e8a3a3";
const LIGHT_INK = { finger: "#e8ecf2", lowFinger: "#f08a8d", name: "#e8ecf2", letter: "#98a2b3" };
const DARK_INK = { finger: "#1a1405", lowFinger: "#9b2226", name: "#1a1405", letter: "#4a3a12" };
const HOLD_COLOR = "#6cc4ff";
// The arrow beside the note to play, saying which way to move the finger: its circle, and how far before the hit line.
const ARROW_RADIUS = 19;
const ARROW_GAP = 28;
// Pale enough to keep a tile's labels readable.
const SECTION_COLOR = "rgba(230, 174, 72, 0.12)";
const SECTION_EDGE_COLOR = "rgba(230, 174, 72, 0.6)";
const LANE_COLORS = ["#131821", "#171d27"];
// The strings' names keep to this much of the left edge, with the notes passing under them.
const LANE_LABEL_WIDTH = 36;
const LANE_LABEL_COLOR = "#98a2b3";
const HIT_LINE_COLOR = "#e6ae48";
const BEAT_LINE_COLOR = "#222a37";
const BAR_LINE_COLOR = "#3a4456";
const FONT = "Barlow, system-ui, sans-serif";

const tileWidth = (note: PieceNote) => (note.beats ?? 1) * BEAT_WIDTH - TILE_GAP;

export type Section = { first: number; last: number };

// The lanes, drawn as large as their box, the panel's drawing area, allows.
export function createHighway(onPick: (noteIndex: number, extend: boolean) => void, onMove: (beat: number) => void) {
  const canvas = h("canvas");
  const context = canvas.getContext("2d")!;
  let scale = 1;
  let viewWidth = 0;
  const track = h("div");
  // The canvas stays put. This clear layer on top scrolls natively, and the canvas repaints to match it.
  const scroller = h(
    "div",
    {
      className: "highway-scroll",
      tabIndex: 0,
      role: "region",
      ariaLabel: t.timelineLabel,
      onscroll() {
        paint();
        onMove(position());
      },
      onclick(event) {
        // Mouse clicks don't keep focus, or holding Shift for the next one draws the keyboard focus ring.
        scroller.blur();
        const noteIndex = noteAt(event);
        if (noteIndex !== null) onPick(noteIndex, event.shiftKey);
      },
      // Otherwise Shift+click also selects the page's text.
      onmousedown(event) {
        if (event.shiftKey) event.preventDefault();
      },
      onpointermove(event) {
        scroller.style.cursor = noteAt(event) === null ? "" : "pointer";
      },
      onkeydown(event) {
        if (event.key !== "Enter") return;
        // A little past the line, so a view that rounded just short of a note still picks it. Over a rest, the note before it.
        const beat = position() + 0.02;
        onPick(Math.max(0, notes.findLastIndex((note, index) => note.pitch && starts[index] <= beat)), event.shiftKey);
      },
    },
    track,
  );
  const element = h("div", { className: "highway" }, canvas, scroller);
  let notes: PieceNote[] = [];
  // The beat each note starts on, then the total, so index notes.length is the end of the piece.
  let starts = [0];
  let meter = COMMON_TIME;
  let currentIndex = 0;
  let holdProgress = 0;
  let glideFrame = 0;
  // How far off the note to play the sound is, in cents, or null when it's right or there's none.
  let offBy: number | null = null;
  // While the lanes keep moving: each finished note's result, and the lanes are moved by moveToBeat alone.
  let results: Map<number, boolean> | null = null;
  let section: Section | null = null;

  const pixelsPerBeat = () => BEAT_WIDTH * scale;
  const fitTrack = () => (track.style.width = `calc(100% + ${starts.at(-1)! * pixelsPerBeat()}px)`);

  function fitToScreen() {
    scale = scaleToFit(element, HEIGHT);
    viewWidth = element.clientWidth / scale;
    canvas.width = viewWidth * scale * devicePixelRatio;
    canvas.height = HEIGHT * scale * devicePixelRatio;
    context.setTransform(scale * devicePixelRatio, 0, 0, scale * devicePixelRatio, 0, 0);
    fitTrack();
  }

  const position = () => scroller.scrollLeft / pixelsPerBeat();
  const scrollLeftOf = (index: number) => starts[index] * pixelsPerBeat();
  const tileX = (noteIndex: number) => HIT_X + (starts[noteIndex] - position()) * BEAT_WIDTH + TILE_GAP / 2;
  const laneCenter = (note: PieceNote) => (LANES.indexOf(note.string!) + 0.5) * LANE_HEIGHT;
  const noteAtBeat = (beat: number) => starts.findLastIndex((start) => start <= beat);

  function noteAt(event: MouseEvent) {
    const box = canvas.getBoundingClientRect();
    const x = (event.clientX - box.left) / scale;
    const y = (event.clientY - box.top) / scale;
    const noteIndex = noteAtBeat(position() + (x - HIT_X) / BEAT_WIDTH);
    const note = notes[noteIndex];
    if (!note) return null;

    return Math.abs(laneCenter(note) - y) <= TILE_HEIGHT / 2 ? noteIndex : null;
  }

  function drawGrid() {
    const at = position();
    const first = Math.max(0, Math.ceil(at - HIT_X / BEAT_WIDTH));
    const last = Math.min(starts.at(-1)!, Math.floor(at + (viewWidth - HIT_X) / BEAT_WIDTH));
    for (let beat = first; beat <= last; beat++) {
      context.fillStyle = beatInBar(beat, meter) === 0 ? BAR_LINE_COLOR : BEAT_LINE_COLOR;
      context.fillRect(HIT_X + (beat - at) * BEAT_WIDTH, 0, 1, HEIGHT);
    }
  }

  function drawLanes() {
    LANES.forEach((_, index) => {
      context.fillStyle = LANE_COLORS[index % 2];
      context.fillRect(0, index * LANE_HEIGHT, viewWidth, LANE_HEIGHT);
    });
    drawGrid();
    context.fillStyle = HIT_LINE_COLOR;
    context.fillRect(HIT_X - 1, 0, 2, HEIGHT);
  }

  function drawLaneNames() {
    LANES.forEach((lane, index) => {
      context.fillStyle = LANE_COLORS[index % 2];
      context.fillRect(0, index * LANE_HEIGHT, LANE_LABEL_WIDTH, LANE_HEIGHT);
      context.fillStyle = LANE_LABEL_COLOR;
      context.font = `600 18px ${FONT}`;
      context.textAlign = "left";
      context.fillText(t.strings[lane], 12, index * LANE_HEIGHT + LANE_HEIGHT / 2 + 6);
    });
  }

  // Up is higher, as on the staff.
  function drawArrow(note: PieceNote, cents: number) {
    const [x, y] = [HIT_X - ARROW_GAP, laneCenter(note)];
    context.fillStyle = MISS_TILE_COLOR;
    context.beginPath();
    context.arc(x, y, ARROW_RADIUS, 0, 2 * Math.PI);
    context.fill();
    context.fillStyle = DARK_INK.finger;
    context.font = `700 26px ${FONT}`;
    context.textAlign = "center";
    context.fillText(cents < 0 ? "↑" : "↓", x, y + 9);
  }

  function drawTile(note: PieceNote, x: number, current: boolean, result?: boolean) {
    const { toggles } = getSettings();
    const y = laneCenter(note);
    const width = tileWidth(note);
    context.fillStyle = current ? CURRENT_COLOR : result === undefined ? TILE_COLOR : result ? HIT_TILE_COLOR : MISS_TILE_COLOR;
    const ink = current || result !== undefined ? DARK_INK : LIGHT_INK;
    context.beginPath();
    context.roundRect(x, y - TILE_HEIGHT / 2, width, TILE_HEIGHT, 8);
    context.fill();
    context.textAlign = "center";

    // Labels stay at the front of a long tile, the end that reaches the hit line first.
    const textX = x + Math.min(width, BEAT_WIDTH - TILE_GAP) / 2;
    const { solfege, letter } = noteLabels(note.pitch!);
    if (toggles.fingers) {
      context.fillStyle = note.finger?.startsWith("L") ? ink.lowFinger : ink.finger;
      context.font = `700 22px ${FONT}`;
      context.fillText(note.finger?.replace("L", "") ?? "?", textX, y - 12);
    }
    if (toggles.noteNames) {
      context.fillStyle = ink.name;
      context.font = `600 16px ${FONT}`;
      context.fillText(solfege, textX, y + 10);
    }
    if (toggles.letterNames) {
      context.fillStyle = ink.letter;
      context.font = `12px ${FONT}`;
      context.fillText(letter, textX, y + 27);
    }
  }

  function outlineTile(note: PieceNote, x: number, color: string, portion = 1) {
    const width = tileWidth(note) + OUTLINE_GAP * 2;
    const height = TILE_HEIGHT + OUTLINE_GAP * 2;
    const perimeter = 2 * (width + height);
    context.strokeStyle = color;
    context.lineWidth = 4;
    context.setLineDash([portion * perimeter, perimeter]);
    context.beginPath();
    context.roundRect(x - OUTLINE_GAP, laneCenter(note) - height / 2, width, height, OUTLINE_CORNER);
    context.stroke();
    context.setLineDash([]);
  }

  // Behind the tiles, so a note's result still shows on it.
  function drawSection() {
    if (!section) return;

    const x = HIT_X + (starts[section.first] - position()) * BEAT_WIDTH;
    const width = (starts[section.last + 1] - starts[section.first]) * BEAT_WIDTH;
    context.fillStyle = SECTION_COLOR;
    context.fillRect(x, 0, width, HEIGHT);
    context.fillStyle = SECTION_EDGE_COLOR;
    context.fillRect(x, 0, 2, HEIGHT);
    context.fillRect(x + width - 2, 0, 2, HEIGHT);
  }

  function paint() {
    context.clearRect(0, 0, viewWidth, HEIGHT);
    drawLanes();
    drawSection();
    notes.forEach((note, noteIndex) => {
      const x = tileX(noteIndex);
      // A rest leaves the lanes empty.
      if (!note.pitch || x + tileWidth(note) < 0 || x > viewWidth) return;

      drawTile(note, x, noteIndex === currentIndex, results?.get(noteIndex));
      // How long the note's been held, as an outline going round it.
      if (noteIndex === currentIndex && holdProgress > 0) outlineTile(note, x, HOLD_COLOR, holdProgress);
    });
    drawLaneNames();
    const note = notes[currentIndex];
    if (offBy !== null && note?.pitch) drawArrow(note, offBy);
  }

  function jumpTo(index: number) {
    cancelAnimationFrame(glideFrame);
    glideFrame = 0;
    currentIndex = index;
    scroller.scrollLeft = scrollLeftOf(index);
  }

  fitToScreen();

  return {
    element,
    // How large the lanes are drawn, and how wide they are on the page, for the waveform lined up under them.
    get scale() {
      return scale;
    },
    get width() {
      return element.clientWidth;
    },
    // The piece's bars, for its bar lines.
    setMeter(next: Meter) {
      meter = next;
    },
    draw(pieceNotes: PieceNote[], index: number, progress: number) {
      if (pieceNotes !== notes) {
        notes = pieceNotes;
        starts = [0];
        for (const note of notes) starts.push(starts.at(-1)! + (note.beats ?? 1));
        fitTrack();
      }
      holdProgress = progress;
      if (index !== currentIndex) {
        currentIndex = index;
        if (!results) scroller.scrollTo({ left: scrollLeftOf(index), behavior: "smooth" });
      }
      paint();
    },
    // What's heard against the note to play, in cents, for the next draw. Null takes the arrow away.
    hear(cents: number | null) {
      offBy = cents;
    },
    glideTo(index: number, ms: number) {
      const from = scroller.scrollLeft;
      const to = scrollLeftOf(index);
      const startedAt = performance.now();
      const step = () => {
        const progress = Math.min(1, (performance.now() - startedAt) / ms);
        scroller.scrollLeft = from + (to - from) * progress * progress * (3 - 2 * progress);
        glideFrame = progress < 1 ? requestAnimationFrame(step) : 0;
      };
      cancelAnimationFrame(glideFrame);
      glideFrame = requestAnimationFrame(step);
    },
    jumpTo,
    showSection(value: Section | null) {
      section = value;
      paint();
    },
    showResults(value: Map<number, boolean> | null) {
      results = value;
    },
    moveToBeat(beat: number) {
      scroller.scrollLeft = beat * pixelsPerBeat();
    },
    // Stays on the beat it was on, or goes straight to the note it was gliding to.
    resize() {
      const beat = position();
      fitToScreen();
      if (glideFrame) jumpTo(currentIndex);
      else scroller.scrollLeft = beat * pixelsPerBeat();
      paint();
    },
  };
}

import { sharedMetronome as metronome } from "../../audio/metronome";
import { playNotes, sharedAudioContext } from "../../audio/reference";
import { t } from "../../i18n";
import { beatInBar, type PieceNote } from "../../music/notes";
import { h } from "../dom";
import type { createHighway } from "../highway";
import { PLAY_ICON, STOP_ICON } from "../toggles";
import { beatMs } from "./timing";

type Deps = {
  notes: () => PieceNote[];
  // Where a run would start, and the note after where it would end, so a section plays on its own.
  from: () => number;
  to: () => number;
  highway: ReturnType<typeof createHighway>;
  // Called with each note as it sounds, and with null once playing stops.
  show: (index: number | null) => void;
  // Stops a run or Hear the note first, so only the piece is heard.
  beforePlay: () => Promise<unknown>;
};

// Play, beside the title: the piece heard on the violin recordings at the BPM, played as a player would, with the
// lanes, the staff and the fingerboard following each note. Pressed again, it stops.
export function createPiecePlayer({ notes, from, to, highway, show, beforePlay }: Deps) {
  let stopSound: (() => void) | null = null;
  let frame = 0;
  const button = h("button", { type: "button", className: "piece-play", onclick: () => (stopSound ? stop() : void play()) });

  function label(playing: boolean) {
    button.innerHTML = playing ? STOP_ICON : PLAY_ICON;
    button.ariaLabel = playing ? t.stop : t.play;
  }
  label(false);

  async function play() {
    await beforePlay();
    const pieceNotes = notes();
    const [first, end, ms] = [from(), to(), beatMs()];
    const starts = [0];
    for (const note of pieceNotes) starts.push(starts.at(-1)! + (note.beats ?? 1));
    let shown = first;
    label(true);
    // The lanes move with the beat, rather than gliding to each note.
    highway.showResults(new Map());
    show(first);
    stopSound = playNotes(pieceNotes.slice(first, end), ms, stop, { meter: metronome.meter, startBeat: starts[first], onStart(at) {
      const context = sharedAudioContext();
      // The metronome, if it's on, clicks on the piece's beats, accenting each bar's first.
      const nextBeat = Math.ceil(starts[first]);
      const firstClickAt = performance.now() + (at - context.currentTime) * 1000 + (nextBeat - starts[first]) * ms;
      metronome.reset(metronome.meter.beatsPerBar - beatInBar(nextBeat, metronome.meter), firstClickAt);
      const step = () => {
        const beat = Math.max(starts[first], starts[first] + ((context.currentTime - at) * 1000) / ms);
        highway.moveToBeat(beat);
        const index = Math.min(end - 1, starts.findLastIndex((start) => start <= beat));
        if (index !== shown) show((shown = index));
        frame = requestAnimationFrame(step);
      };
      step();
    } });
  }

  function stop() {
    const stopping = stopSound;
    if (!stopping) return;
    stopSound = null;
    cancelAnimationFrame(frame);
    stopping();
    label(false);
    highway.showResults(null);
    show(null);
  }

  return { button, stop };
}

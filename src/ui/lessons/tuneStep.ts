import { startMic } from "../../audio/mic";
import { t } from "../../i18n";
import { stringFor } from "../../music/fingering";
import { centsFrom, midiOf } from "../../music/notes";
import { holdAfter, type Hold } from "../../practice/technique";
import { getSettings } from "../../storage";
import { h, type Screen } from "../dom";
import { createTuner } from "../tuner";

// A string counts as tuned once it's sounded in tune this long, which a plucked one still can.
const TUNED_MS = 400;
// The needle measures against the nearest of the strings, up to this far from it. They're 700 cents apart.
const NEAREST_CENTS = 350;

// Tuning open strings one at a time: the tuner, listening from the start, and the strings to tune, each ticked once
// it's in tune. onDone is called once they all are.
export function tuneStep(strings: string[], onDone: () => void): Screen {
  const tuner = createTuner();
  const message = h("p", { className: "warning" });
  const list = strings.map((pitch) => ({ midi: midiOf(pitch), hold: null as Hold | null, tuned: false, chip: h("li", { className: "tune-string" }, t.strings[stringFor(midiOf(pitch))]) }));
  let left = false;
  let mic: Awaited<ReturnType<typeof startMic>> | null = null;

  function onReading(frequency: number | null, now: number) {
    const near = frequency === null ? undefined : list.find(({ midi }) => Math.abs(centsFrom(frequency, midi)) < NEAREST_CENTS);
    tuner.hear(frequency, near?.midi);
    for (const string of list) {
      const inTune = string === near && Math.abs(centsFrom(frequency!, string.midi)) <= getSettings().greenCents;
      string.hold = holdAfter(string.hold ?? { ms: 0, outSince: null, at: now }, inTune, now);
      if (string.tuned || string.hold.ms < TUNED_MS) continue;
      string.tuned = true;
      string.chip.classList.add("tuned");
      if (list.every(({ tuned }) => tuned)) onDone();
    }
  }

  startMic(() => getSettings().minRms, onReading).then(
    (started) => (left ? started.stop() : (mic = started)),
    (error: Error) => (message.textContent = t.micUnavailable(error.message)),
  );

  return {
    element: h("section", { className: "tune-step" }, message, h("ul", { className: "tune-strings" }, ...list.map(({ chip }) => chip)), tuner.element),
    leave() {
      left = true;
      mic?.stop();
    },
  };
}

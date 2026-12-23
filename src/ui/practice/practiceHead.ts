import { t } from "../../i18n";
import { PATTERNS } from "../../music/patterns";
import { getSettings, saveSettings } from "../../storage";
import { namedChoice, panelHead } from "../panels";
import { chipGroup, noteLabelToggles } from "../toggles";
import { createCountInStepper } from "./options";

type Deps = {
  // Waits for a run that's just ended to be saved, before the piece changes.
  stopRun: () => Promise<unknown>;
  // Draws the notes again, for the labels and the count-in.
  render: () => void;
  // Builds the piece again, for the top note and the pattern.
  loadPiece: () => void;
  // Shows what applies now, after Pace or Repeat changes.
  changed: () => void;
  // The backing track's switches, shown only when the piece has one.
  trackSwitches: HTMLElement;
};

// Practice's controls, along the top of its top panel: what's written on the notes, then how a run goes. show hides what
// doesn't apply.
export function createPracticeHead({ stopRun, render, loadPiece, changed, trackSwitches }: Deps) {
  const settings = getSettings();
  // A choice of two, kept.
  const pair = (key: "followOn" | "loopOn" | "repeatTopOn", label: string, names: [string, string], apply: () => void, stops = false) =>
    chipGroup(label, [false, true], (on) => names[Number(on)], () => settings[key], async (on) => {
      settings[key] = on;
      saveSettings();
      if (stops) await stopRun();
      apply();
    });
  const pace = pair("followOn", t.pace, [t.waitForMe, t.keepMoving], changed, true);
  const topNote = namedChoice(t.topNote, pair("repeatTopOn", t.topNote, [t.once, t.twice], loadPiece, true));
  const pattern = namedChoice(
    t.pattern,
    chipGroup(t.pattern, PATTERNS.map((_, index) => index), (index) => String(index + 1), () => settings.pattern, async (index) => {
      settings.pattern = index;
      saveSettings();
      await stopRun();
      loadPiece();
    }),
  );
  const countIn = namedChoice(t.countIn, createCountInStepper(render));

  return {
    ...panelHead(noteLabelToggles(render), [trackSwitches, pace, pair("loopOn", t.repeat, [t.once, t.loop], changed), topNote, countIn, pattern]),
    // A backing track sets the pace, so there's no Pace or count-in with one; with Keep moving, no count-in either, as
    // nothing waits. The top note and the patterns are for scales.
    show(scale: boolean, trackActive: boolean) {
      pace.hidden = trackActive;
      countIn.hidden = trackActive || settings.followOn;
      topNote.hidden = pattern.hidden = !scale;
    },
  };
}

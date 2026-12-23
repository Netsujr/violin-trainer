import { playNotes } from "../../audio/reference";
import { t } from "../../i18n";
import { fillFingering } from "../../music/fingering";
import { noteLabels } from "../../music/notes";
import { h, type Screen } from "../dom";
import { createFingerboard } from "../fingerboard";
import { createStaff } from "../staff";
import { SPEAKER_ICON } from "../toggles";

const NOTE_MS = 1500;

// New notes to read: each on the staff with its names, and a line on where it sits. Pressing a line sounds its note and
// lights it on the staff. Notes with a finger show on the fingerboard too, the first one until another's pressed.
export function seeStep(pitches: string[], points: string[]): Screen {
  const staff = createStaff();
  const fingered = pitches.map((pitch) => fillFingering({ pitch }));
  const board = fingered.some(({ finger }) => finger !== "0") ? createFingerboard() : null;
  board?.show(fingered[0]);
  let stop: (() => void) | null = null;
  const draw = (current: number) => staff.draw(pitches.map((pitch) => ({ pitch, beats: 2 })), current, { names: true, letters: true, fingers: false });
  const lines = pitches.map((pitch, index) => {
    const { letter, solfege } = noteLabels(pitch);
    return h(
      "button",
      {
        type: "button",
        className: "see-note",
        onclick() {
          stop?.();
          draw(index);
          board?.show(fingered[index]);
          stop = playNotes([{ pitch, beats: 1 }], NOTE_MS, () => {
            stop = null;
            draw(-1);
          });
        },
      },
      h("span", { className: "icon", innerHTML: SPEAKER_ICON, ariaLabel: t.hearNote }),
      h("strong", {}, `${letter} (${solfege})`),
      h("span", {}, points[index]),
    );
  });
  draw(-1);
  return { element: h("div", { className: "how-card see-card" }, h("div", { className: "how-picture" }, staff.element, ...(board ? [board.element] : [])), h("div", { className: "see-notes" }, ...lines)), leave: () => stop?.() };
}

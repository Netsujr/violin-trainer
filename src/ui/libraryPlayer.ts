import { playNotes } from "../audio/reference";
import { t } from "../i18n";
import { meterOf, type Piece } from "../music/notes";
import { h } from "./dom";
import { beatMs } from "./practice/timing";
import { PLAY_ICON, STOP_ICON } from "./toggles";

// Play on Library's lines: a piece heard as Practice plays it, on the violin recordings at the BPM, one piece at a time.
// Pressed again, it stops. The line being heard is lit, so it's found again after scrolling.
export function createLibraryPlayer() {
  // The piece being heard, so its line keeps Stop until it ends, even when the lines are drawn again.
  let playing: { pieceId: string; button: HTMLButtonElement; stop: () => void } | null = null;

  const label = (button: HTMLButtonElement, on: boolean) => {
    button.innerHTML = on ? STOP_ICON : PLAY_ICON;
    button.ariaLabel = on ? t.stop : t.play;
    button.classList.toggle("playing", on);
  };

  function stop() {
    const was = playing;
    playing = null;
    was?.stop();
    if (was) label(was.button, false);
  }

  return {
    stop,
    // Stops a piece whose line is no longer on show, as its Stop would be gone with it.
    keepTo(pieces: Piece[]) {
      if (playing && !pieces.some((piece) => piece.id === playing!.pieceId)) stop();
    },
    button(piece: Piece) {
      const button = h("button", { type: "button", className: "piece-play" });
      if (playing?.pieceId === piece.id) playing.button = button;
      label(button, playing?.pieceId === piece.id);
      button.onclick = () => {
        const again = playing?.pieceId === piece.id;
        stop();
        if (again) return;
        const stopNotes = playNotes(piece.notes, beatMs(), () => {
          if (playing?.stop === stopNotes) stop();
        }, { meter: meterOf(piece), startBeat: 0, onStart() {} });
        playing = { pieceId: piece.id, button, stop: stopNotes };
        label(button, true);
      };
      return button;
    },
  };
}

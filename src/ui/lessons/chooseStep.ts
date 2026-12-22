import { localTitle, t } from "../../i18n";
import { songsWith } from "../../practice/lessons";
import { songsAtLevel } from "../../practice/suggest";
import { allPieces, getSettings, lessonPieces, loadLog } from "../../storage";
import { h, type Screen } from "../dom";
import { gauge } from "../gauge";
import { listenScreen } from "../listen";
import { practiceScreen } from "../practice";

// How many songs from the player's own level join the ones with only the notes taught.
const FROM_LEVEL = 5;

// A song to pick, or something to make up, which opens under it, with the way back to pick another.
export function chooseStep(notes: string[]): Screen {
  const pieces = allPieces();
  const songs = [...new Set([...songsWith([...lessonPieces(), ...pieces], notes), ...songsAtLevel(pieces, loadLog(), getSettings().favorites, FROM_LEVEL)])];
  const element = h("div", { className: "choose-step" });
  let tool: Screen | null = null;

  // What was open is closed, saving what was played, before anything else opens.
  async function open(name: string, build: () => Screen) {
    await close();
    tool = build();
    element.replaceChildren(h("div", { className: "choose-bar" }, h("strong", {}, name), h("button", { type: "button", className: "ghost-button", textContent: t.lessons.chooseAnother, onclick: () => close().then(showSongs) })), tool.element);
  }
  async function close() {
    const closing = tool;
    tool = null;
    await closing?.leave();
  }

  const choice = (name: string, about: Node, onclick: () => void) => h("li", {}, h("button", { type: "button", className: "week-step choice", onclick }, h("span", { className: "week-name" }, name), about));
  function showSongs() {
    element.replaceChildren(
      h(
        "ul",
        { className: "week-steps" },
        ...songs.map((piece) => {
          const name = localTitle(piece.id, piece.title);
          return choice(name, gauge(piece), () => void open(name, () => practiceScreen(piece.id)));
        }),
        choice(t.lessons.makeUp, h("span", { className: "week-minutes" }, t.lessons.makeUpHint), () => void open(t.lessons.makeUp, () => listenScreen(() => {}))),
      ),
    );
  }

  showSongs();
  return { element, tempoChanged: () => tool?.tempoChanged?.(), ownsMetronome: () => tool?.ownsMetronome?.() ?? false, leave: close };
}

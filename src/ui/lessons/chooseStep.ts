import { localTitle, t } from "../../i18n";
import { difficulty } from "../../music/difficulty";
import { songsWith } from "../../practice/lessons";
import { songsAtLevel } from "../../practice/suggest";
import { allPieces, getSettings, isScale, lessonPieces, loadLog } from "../../storage";
import { h, type Screen } from "../dom";
import { gauge } from "../gauge";
import { listenScreen } from "../listen";
import { practiceScreen } from "../practice";

// How many songs with only what's been taught there are to pick from, the hardest first, and how many from the player's own
// level join them.
const FROM_LESSONS = 10;
const FROM_LEVEL = 5;

// A song to pick, or something to make up, which opens under it, with the way back to pick another.
export function chooseStep(notes: string[], beats?: number[]): Screen {
  const pieces = allPieces();
  const taught = songsWith([...lessonPieces(), ...pieces.filter((piece) => !isScale(piece))], notes, beats).sort((a, b) => difficulty(b) - difficulty(a));
  const songs = [...new Set([...taught.slice(0, FROM_LESSONS), ...songsAtLevel(pieces, loadLog(), getSettings().favorites, FROM_LEVEL)])];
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

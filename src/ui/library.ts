import { playNotes } from "../audio/reference";
import { localTitle, t } from "../i18n";
import { difficulty, levelOf } from "../music/difficulty";
import { countNotes, meterOf, type Piece } from "../music/notes";
import { dayKey } from "../practice/calendar";
import { allPieces, deletePiece, getSettings, isFavorite, isScale, libraryShelves, loadDraft, loadLog, saveDraft, toggleFavorite } from "../storage";
import { draftOf, hasUnsavedWork } from "./addPiece";
import { confirmAction } from "./confirm";
import { h, type Screen } from "./dom";
import { createCardTracks } from "./libraryTracks";
import { shortDay, type GroupKey } from "./progress";
import { beatMs } from "./practice/timing";
import { downloadSheet } from "./sheetPdf";
import { CHART_ICON, chipGroup, DOWNLOAD_ICON, HEART_ICON, MORE_ICON, PENCIL_ICON, PLAY_ICON, STOP_ICON, TRASH_ICON, VIOLIN_ICON } from "./toggles";

const PLUS_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

// The group shown last, to come back to, and the order.
let shownGroup: GroupKey = "scales";
let sort: keyof typeof t.sorts = "easiest";

const shelves = () => libraryShelves(allPieces()).filter(([, pieces]) => pieces.length > 0);

// Library's groups, for the sidebar under Library: each with its count, the one shown marked. pick shows a group.
export function libraryGroups(current: () => GroupKey, pick: (key: GroupKey) => void) {
  const element = h("div", { role: "group", ariaLabel: t.screens.Library });
  const show = () =>
    element.replaceChildren(
      ...shelves().map(([key, pieces]) =>
        h(
          "button",
          { type: "button", className: "sub-item", ariaPressed: String(key === current()), onclick: () => pick(key) },
          h("span", { className: "sub-name" }, t[key]),
          h("span", { className: "sub-hint" }, t.pieceCount(pieces.length)),
        ),
      ),
    );
  show();
  return { element, show };
}

// How hard a piece is, as a line: longer the harder it is, in five shades from green to red.
const gauge = (piece: Piece) => {
  const level = levelOf(piece);
  return h("span", { className: `gauge level-${level}`, role: "img", ariaLabel: t.difficultyLevel(level) });
};

type Actions = {
  practise: (pieceId: string) => void;
  align: (pieceId: string) => void;
  progress: (group: GroupKey) => void;
  // Add piece, with what's on its staff, a new piece or one to edit.
  addPiece: () => void;
};

// Library: one group of pieces at a time, the groups in the sidebar under Library with their counts. Each piece is a
// line: a heart to make it a favorite, its title, how hard it is, its subtitle, Play and Practice, with the rest
// of its buttons and when it was last practiced under it once ••• is pressed.
// group, when given, is the group to show.
export function libraryScreen(actions: Actions, group?: GroupKey): Screen {
  const settings = getSettings();
  if (group) shownGroup = group;
  const heading = h("h1");
  const count = h("p", { className: "title-caption" });
  const rows = h("div", { className: "piece-list" });
  const tracks = createCardTracks(actions.align, () => render());
  const subtitle = (piece: Piece) => t.pieces[piece.id]?.subtitle ?? piece.subtitle ?? t.noteCount(countNotes(piece.notes));
  // The day each piece was last practised.
  const lastDays = new Map(loadLog().map((entry) => [entry.pieceId, dayKey(new Date(entry.startedAt))]));
  const button = (icon: string, text: string, onclick: () => void, className = "") =>
    h("button", { type: "button", className: `card-button ${className}`, innerHTML: icon, onclick }, text);

  // The piece being heard, so its line keeps Stop until it ends, even when the lines are drawn again.
  let playing: { pieceId: string; button: HTMLButtonElement; stop: () => void } | null = null;
  const label = (button: HTMLButtonElement, on: boolean) => {
    button.innerHTML = on ? STOP_ICON : PLAY_ICON;
    button.ariaLabel = on ? t.stop : t.play;
  };
  function stopPlaying() {
    const was = playing;
    playing = null;
    was?.stop();
    if (was) label(was.button, false);
  }
  // Play, beside the title: the piece heard as Practice plays it, on the violin recordings at the BPM, one piece at a
  // time. Pressed again, it stops.
  const playButton = (piece: Piece) => {
    const button = h("button", { type: "button", className: "piece-play" });
    if (playing?.pieceId === piece.id) playing.button = button;
    label(button, playing?.pieceId === piece.id);
    button.onclick = () => {
      const again = playing?.pieceId === piece.id;
      stopPlaying();
      if (again) return;
      const stop = playNotes(piece.notes, beatMs(), () => {
        if (playing?.stop === stop) stopPlaying();
      }, { meter: meterOf(piece), startBeat: 0, onStart() {} });
      playing = { pieceId: piece.id, button, stop };
      label(button, true);
    };
    return button;
  };

  const favoriteButton = (piece: Piece) => {
    const button = h("button", { type: "button", className: "row-button favorite", innerHTML: HEART_ICON, ariaLabel: `${t.favorite}: ${localTitle(piece.id, piece.title)}`, ariaPressed: String(isFavorite(piece)) });
    button.onclick = () => {
      toggleFavorite(piece);
      button.ariaPressed = String(isFavorite(piece));
      // Taken out of the favorites on show, its line goes.
      if (shownGroup === "favorites") render();
      else sidebar.show();
    };
    return button;
  };

  const row = (piece: Piece) => {
    const name = localTitle(piece.id, piece.title);
    const track = tracks.name(piece.id);
    const last = lastDays.get(piece.id);
    const extras = h(
      "div",
      { className: "card-buttons", hidden: true },
      ...(isScale(piece) ? [] : [button(DOWNLOAD_ICON, t.pdf, () => downloadSheet(name, piece.notes, { names: settings.toggles.noteNames, fingers: settings.toggles.fingers }, meterOf(piece)))]),
      ...tracks.buttons(piece),
      ...(piece.source === "imported" ? [button(PENCIL_ICON, t.edit, () => edit(piece)), button(TRASH_ICON, t.delete, () => remove(piece))] : []),
      ...(last ? [h("span", { className: "piece-last" }, t.lastPractisedOn(shortDay(last)))] : []),
    );
    const more = h("button", { type: "button", className: "row-button piece-more", innerHTML: MORE_ICON, ariaLabel: `${t.more}: ${name}`, ariaExpanded: "false" });
    more.onclick = () => {
      extras.hidden = !extras.hidden;
      more.ariaExpanded = String(!extras.hidden);
    };
    return h(
      "div",
      { className: "piece" },
      favoriteButton(piece),
      h("strong", { className: "piece-name" }, name),
      gauge(piece),
      h("span", { className: "piece-about" }, track ? `${subtitle(piece)} · ♪ ${track}` : subtitle(piece)),
      playButton(piece),
      button(VIOLIN_ICON, t.practise, () => actions.practise(piece.id), "main"),
      more,
      extras,
    );
  };

  // The easiest first, the hardest first, or by title. Equally hard ones keep the order they come in.
  function sorted(pieces: Piece[]) {
    if (sort === "name") return pieces.toSorted((a, b) => localTitle(a.id, a.title).localeCompare(localTitle(b.id, b.title), t.locale));
    const way = sort === "easiest" ? 1 : -1;
    const scores = new Map(pieces.map((piece) => [piece, difficulty(piece)]));
    return pieces.toSorted((a, b) => way * (scores.get(a)! - scores.get(b)!));
  }

  function render() {
    const groups = shelves();
    const [key, pieces] = groups.find(([key]) => key === shownGroup) ?? groups[0];
    shownGroup = key;
    sidebar.show();
    heading.textContent = t[key];
    count.textContent = t.pieceCount(pieces.length);
    rows.replaceChildren(...sorted(pieces).map(row));
  }

  async function remove(piece: Piece) {
    if (!(await confirmAction(t.deleteConfirm(localTitle(piece.id, piece.title)), t.delete))) return;
    deletePiece(piece.id);
    // A piece deleted while it's on the staff isn't being edited any more.
    const draft = loadDraft();
    if (draft.editingId === piece.id) saveDraft({ title: "", notes: [] });
    render();
  }

  // Edit puts the piece on Add piece's staff, asking first if that would replace work there.
  async function edit(piece: Piece) {
    const draft = loadDraft();
    if (draft.editingId !== piece.id) {
      if (hasUnsavedWork(draft) && !(await confirmAction(t.replaceConfirm, t.replace))) return;
      saveDraft(draftOf(piece));
    }
    actions.addPiece();
  }

  const sidebar = libraryGroups(
    () => shownGroup,
    (key) => {
      shownGroup = key;
      render();
    },
  );

  render();
  return {
    element: h(
      "section",
      { className: "library" },
      h(
        "div",
        { className: "title-row" },
        h("div", {}, heading, count),
        h(
          "div",
          { className: "title-tools" },
          chipGroup(t.sortBy, ["easiest", "hardest", "name"] as const, (order) => t.sorts[order], () => sort, (order) => {
            sort = order;
            render();
          }),
          h("button", { type: "button", className: "ghost-button", innerHTML: CHART_ICON, onclick: () => actions.progress(shownGroup) }, t.progress),
          h("button", { type: "button", className: "start-button icon-only", innerHTML: PLUS_ICON, ariaLabel: t.addPiece, title: t.addPiece, onclick: actions.addPiece }),
        ),
      ),
      tracks.message,
      rows,
      tracks.file,
    ),
    sidebar: sidebar.element,
    leave: stopPlaying,
  };
}

import { localTitle, t } from "../i18n";
import { difficulty, levelOf } from "../music/difficulty";
import { countNotes, meterOf, type Piece } from "../music/notes";
import { dayKey } from "../practice/calendar";
import { wholeRun } from "../practice/lessons";
import { levelFrom } from "../practice/suggest";
import { allPieces, deletePiece, getSettings, isFavorite, isScale, libraryShelves, loadDraft, loadLog, saveDraft, toggleFavorite } from "../storage";
import { draftOf, hasUnsavedWork } from "./addPiece";
import { confirmAction } from "./confirm";
import { h, type Screen } from "./dom";
import { gauge } from "./gauge";
import { createLibraryPlayer } from "./libraryPlayer";
import { createCardTracks } from "./libraryTracks";
import { shortDay, type GroupKey } from "./progress";
import { downloadSheet } from "./sheetPdf";
import { CHART_ICON, chipGroup, DOWNLOAD_ICON, HEART_ICON, MORE_ICON, PENCIL_ICON, TRASH_ICON, VIOLIN_ICON, screenTabs } from "./toggles";

const PLUS_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

// A list longer than this gets a heading for each difficulty.
const SHORT_LIST = 12;

// The group shown last, to come back to, the order, and what's being looked for.
let shownGroup: GroupKey = "scales";
let sort: keyof typeof t.sorts = "easiest";
let wanted = "";

// A title as it's typed in a hurry: no capitals, accents, spaces or punctuation.
const plain = (text: string) => text.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "");

const shelves = () => libraryShelves(allPieces()).filter(([, pieces]) => pieces.length > 0);

// Library's groups, as choices by its title, the one shown lit. pick shows a group. Favorites comes and goes, so show
// draws them again.
export function libraryGroups(current: () => GroupKey | null, pick: (key: GroupKey) => void) {
  const element = h("div", { className: "library-groups" });
  const show = () => {
    const focused = element.contains(document.activeElement);
    element.replaceChildren(screenTabs<GroupKey | null>(t.screens.Library, shelves().map(([key]) => key), (key) => t[key!], current, (key) => pick(key!)));
    if (focused) element.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
  };
  show();
  return { element, show };
}

type Actions = {
  practise: (pieceId: string) => void;
  align: (pieceId: string) => void;
  progress: (group: GroupKey) => void;
  // Add piece, with what's on its staff, a new piece or one to edit.
  addPiece: () => void;
};

// Library: one group of pieces at a time, picked under the title, or whatever matches the search from them all. Each
// piece has a heart to make it a favorite, its title, with how hard it is and its subtitle under it, its best score once
// it has one, Play and Practice, with the rest of its buttons and when it was last practiced under it once ••• is pressed.
// group, when given, is the group to show, which ends a search.
export function libraryScreen(actions: Actions, group?: GroupKey): Screen {
  const settings = getSettings();
  if (group) {
    shownGroup = group;
    wanted = "";
  }
  const count = h("span", { className: "piece-count", role: "status" });
  const rows = h("div", { className: "piece-list" });
  const tracks = createCardTracks(actions.align, () => render());
  const subtitle = (piece: Piece) => t.pieces[piece.id]?.subtitle ?? piece.subtitle ?? t.noteCount(countNotes(piece.notes));
  // The day each piece was last practised.
  const log = loadLog();
  const lastDays = new Map(log.map((entry) => [entry.pieceId, dayKey(new Date(entry.startedAt))]));
  const best = (piece: Piece) => Math.max(-1, ...log.filter((entry) => entry.pieceId === piece.id && entry.score !== undefined && wholeRun(entry, piece)).map((entry) => entry.score!));
  // How hard the hardest piece played well is, to say which heading is the player's level.
  const { top } = levelFrom(allPieces(), log);
  const button = (icon: string, text: string, onclick: () => void, className = "") =>
    h("button", { type: "button", className: `card-button ${className}`, innerHTML: icon, onclick }, text);

  const player = createLibraryPlayer();

  const favoriteButton = (piece: Piece) => {
    const button = h("button", { type: "button", className: "row-button favorite", innerHTML: HEART_ICON, ariaLabel: `${t.favorite}: ${localTitle(piece.id, piece.title)}`, ariaPressed: String(isFavorite(piece)) });
    button.onclick = () => {
      toggleFavorite(piece);
      button.ariaPressed = String(isFavorite(piece));
      // Taken out of the favorites on show, its line goes.
      if (shownGroup === "favorites") render();
      else groups.show();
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
      h("div", { className: "piece-text" }, h("strong", { className: "piece-name" }, name), h("span", { className: "piece-about" }, gauge(piece), track ? `${subtitle(piece)} · ♪ ${track}` : subtitle(piece))),
      h("span", { className: "piece-best" }, best(piece) < 0 ? "" : t.bestScore(best(piece))),
      player.button(piece),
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

  // The lines, and in a long list sorted by difficulty, a heading where each level starts.
  function lines(pieces: Piece[]) {
    const headed = sort !== "name" && pieces.length > SHORT_LIST;
    return pieces.flatMap((piece, index) => {
      const level = levelOf(piece);
      if (!headed || (index > 0 && levelOf(pieces[index - 1]) === level)) return [row(piece)];
      return [h("h2", { className: "level-heading" }, t.levelNames[level - 1], h("span", {}, String(pieces.filter((other) => levelOf(other) === level).length)), ...(top && levelOf(top) === level ? [h("span", { className: "your-level" }, t.suggest.level)] : [])), row(piece)];
    });
  }

  function render() {
    const shown = shelves();
    const [key, group] = shown.find(([key]) => key === shownGroup) ?? shown[0];
    shownGroup = key;
    groups.show();
    const looking = plain(wanted);
    const pieces = looking ? allPieces().filter((piece) => plain(`${localTitle(piece.id, piece.title)} ${piece.title} ${subtitle(piece)}`).includes(looking)) : group;
    player.keepTo(pieces);
    count.textContent = t.pieceCount(pieces.length);
    rows.replaceChildren(...(pieces.length ? lines(sorted(pieces)) : [h("p", { className: "piece-none" }, t.nothingFound(wanted.trim()))]));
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

  // A search looks through every group, so none is lit until one's picked, which ends the search.
  const groups = libraryGroups(
    () => (plain(wanted) ? null : shownGroup),
    (key) => {
      shownGroup = key;
      search.value = wanted = "";
      render();
    },
  );
  const search = h("input", { type: "search", className: "piece-search", value: wanted, placeholder: t.findPiece, ariaLabel: t.findPiece, autocomplete: "off", oninput() {
    wanted = search.value;
    render();
  } });

  render();
  return {
    element: h(
      "section",
      { className: "library" },
      h(
        "div",
        { className: "title-row" },
        h("h1", {}, t.screens.Library),
        h(
          "div",
          { className: "title-tools" },
          search,
          h("button", { type: "button", className: "ghost-button", innerHTML: CHART_ICON, onclick: () => actions.progress(shownGroup) }, t.progress),
          h("button", { type: "button", className: "ghost-button", innerHTML: PLUS_ICON, onclick: actions.addPiece }, t.addPiece),
        ),
      ),
      h(
        "div",
        { className: "library-bar" },
        groups.element,
        count,
        chipGroup(t.sortBy, ["easiest", "hardest", "name"] as const, (order) => t.sorts[order], () => sort, (order) => {
          sort = order;
          render();
        }),
      ),
      tracks.message,
      rows,
      tracks.file,
    ),
    leave: player.stop,
  };
}

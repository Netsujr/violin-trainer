import { t } from "../i18n";
import type { PanelSize } from "../storage";
import { h } from "./dom";
import { CLOSE_ICON, GROW_ICON, SHRINK_ICON } from "./toggles";

// A small panel takes this share of the height it takes when big, so stepping it down plainly gives the others room.
const SMALL_SHARE = 0.5;

// A panel and how much of the height it takes when big, as against the others, with its corner button for its size.
type Panel = { element: HTMLElement; size: PanelSize; weight: number; sizeButton?: HTMLButtonElement };

// Lays out panels in grid in their own order, whatever their size, so none moves when another changes: each big one a
// row of its own, and two small ones side by side sharing a row. With no big one, the small ones stack instead of
// squeezing into thin columns. Each corner button shows which way it would go, and goes when its panel is alone. side,
// if given, sits at the end of the last row only, as tall as it, leaving the rows above the whole width.
export function arrangePanels(grid: HTMLElement, panels: Panel[], side?: HTMLElement) {
  const shown = panels.filter((panel) => panel.size !== "off");
  for (const panel of panels) {
    panel.element.hidden = panel.size === "off";
    if (!panel.sizeButton) continue;
    // A panel alone fills the room whatever its size, so its button has nothing to do.
    panel.sizeButton.hidden = shown.length < 2;
    panel.sizeButton.ariaPressed = String(panel.size === "big");
    panel.sizeButton.innerHTML = panel.size === "big" ? SHRINK_ICON : GROW_ICON;
  }
  const anyBig = shown.some((panel) => panel.size === "big");
  const rows: number[] = [];
  let paired = false;
  let lastFull: HTMLElement | null = null;
  for (let index = 0; index < shown.length; index++) {
    const [panel, next] = [shown[index], shown[index + 1]];
    if (anyBig && panel.size === "small" && next?.size === "small") {
      rows.push(Math.max(panel.weight, next.weight) * SMALL_SHARE);
      panel.element.style.gridColumn = next.element.style.gridColumn = "";
      paired = true;
      lastFull = null;
      index++;
    } else {
      rows.push(anyBig && panel.size === "small" ? panel.weight * SMALL_SHARE : panel.weight);
      panel.element.style.gridColumn = "1 / -1";
      lastFull = panel.element;
    }
  }
  const columns = paired ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)";
  grid.style.gridTemplateColumns = side ? `${columns} var(--side-width)` : columns;
  if (side) {
    if (lastFull) lastFull.style.gridColumn = "1 / -2";
    side.style.gridRow = String(rows.length);
    side.style.gridColumn = "-2 / -1";
  }
  grid.style.gridTemplateRows = rows.map((weight) => `minmax(0, ${weight}fr)`).join(" ");
}

// A panel's own button, in its top right corner: makes it small, or big again. Its icon and pressed state follow
// the panel's size as arrangePanels lays it out. set keeps the change.
export function sizeButton(key: string, name: string, panels: Record<string, PanelSize | boolean>, set: () => void) {
  const sizes = panels as Record<string, PanelSize>;
  return h("button", {
    type: "button",
    className: "panel-size",
    ariaLabel: t.panelBig(name),
    onclick() {
      sizes[key] = sizes[key] === "big" ? "small" : "big";
      set();
    },
  });
}

// The screen's controls, in one row along the top of its top panel: what's written on the notes on the left, and how a
// round or a run goes on the right, which hides while one is going.
export const panelHead = (labels: HTMLElement, choices: HTMLElement[]) => ({ element: h("div", { className: "panel-head" }, labels, h("div", { className: "panel-choices" }, ...choices)), labels });

// A choice in that row with its name beside it, for one its options don't explain, like numbers.
export const namedChoice = (name: string, choice: HTMLElement) => h("div", { className: "named-choice" }, h("span", {}, name), choice);

// Closing panels, and bringing them back: a cross in each one's corner, and under them all, in row, a button for each
// one closed. A panel opened again comes back big. The last one with notes on it has no cross, so one always shows. head
// is in the top one of those, and moves on when it's closed. set keeps the change and lays the panels out.
export function createClosing(list: { key: string; name: string; element: HTMLElement }[], panels: Record<string, PanelSize | boolean>, head: ReturnType<typeof panelHead>, set: () => void) {
  const isOpen = (key: string) => panels[key] !== "off" && panels[key] !== false;
  const items = list.map(({ key, name, element }) => {
    const show = (on: boolean, event: MouseEvent) => {
      panels[key] = key === "tuner" ? on : on ? "big" : "off";
      set();
      // The button pressed has gone, so the keyboard carries on from the one that undoes it. A click from it has no detail.
      if (!event.detail) (on ? close : open).focus();
    };
    const close = h("button", { type: "button", className: "panel-close", innerHTML: CLOSE_ICON, ariaLabel: t.closePanel(name), onclick: (event) => show(false, event) });
    const open = h("button", { type: "button", className: "panel-open", onclick: (event) => show(true, event) }, `+ ${name}`);
    element.append(close);
    return { key, element, close, open };
  });
  const row = h("div", { className: "closed-panels" }, ...items.map((item) => item.open));

  return {
    row,
    arrange() {
      const withNotes = items.filter(({ key }) => key !== "tuner" && isOpen(key));
      for (const { key, close, open } of items) {
        close.hidden = withNotes.length === 1 && withNotes[0].key === key;
        open.hidden = isOpen(key);
      }
      row.hidden = items.every(({ key }) => isOpen(key));
      const [top] = withNotes;
      if (head.element.parentElement !== top.element) top.element.prepend(head.element);
      // Fingers, names and letters are written on the staff and the lanes, not on the fingerboard.
      head.labels.hidden = top.key === "board";
    },
  };
}

// One setting of Free quiz's or Add piece's, docked under what it sets: its name beside its control, and a line after it when it needs one.
export const dockOption = (label: string, control: HTMLElement, caption?: HTMLElement) =>
  h("div", { className: "dock-option" }, h("p", { className: "dock-label" }, label), control, ...(caption ? [caption] : []));

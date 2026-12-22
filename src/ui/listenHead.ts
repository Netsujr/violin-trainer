import type { ListenMode } from "../storage";
import { h } from "./dom";
import { panelHead } from "./panels";
import { noteLabelToggles } from "./toggles";

// Listen's controls, along the top of its top panel: what's written on the notes, then the mode's own settings, from
// modeOptions. labelsChanged redraws the notes.
export function createListenHead(labelsChanged: () => void, modeOptions: Record<ListenMode, HTMLElement[]>) {
  const modes = Object.entries(modeOptions).map(([mode, options]) => ({ mode, element: h("div", { className: "panel-mode" }, ...options) }));
  return {
    ...panelHead(noteLabelToggles(labelsChanged), modes.map((options) => options.element)),
    // Shows only the mode's own settings.
    showMode: (mode: ListenMode) => modes.forEach((options) => (options.element.hidden = options.mode !== mode)),
  };
}

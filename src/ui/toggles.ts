import { t } from "../i18n";
import { getSettings, saveSettings, type Settings } from "../storage";
import { h } from "./dom";

const svgIcon = (paths: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const EXPAND_ICON = svgIcon('<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>');
export const COMPRESS_ICON = svgIcon('<path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3"/>');
// A panel's size: arrows out to make it big, in to make it small.
export const GROW_ICON = svgIcon('<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>');
export const SHRINK_ICON = svgIcon('<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>');
export const STAFF_ICON = svgIcon('<path d="M3 6h18M3 10h18M3 14h18M3 18h18"/><ellipse cx="10" cy="16" rx="2.5" ry="2"/><path d="M12.5 16V6"/>');
export const TRASH_ICON = svgIcon('<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1L5 6M10 11v6M14 11v6"/>');
export const PLAY_ICON = svgIcon('<path d="M7 4v16l13-8z"/>');
// After the name of something that opens.
export const OPEN_ICON = svgIcon('<path d="m9 18 6-6-6-6"/>');
export const STOP_ICON = svgIcon('<rect x="6" y="6" width="12" height="12" rx="1"/>');
export const CHART_ICON = svgIcon('<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 6-6"/>');
export const PAUSE_ICON = svgIcon('<path d="M8 5v14M16 5v14"/>');
// A violin, tilted as it's held: its body, corners at the waist, then the neck and the scroll.
export const VIOLIN_ICON = svgIcon(
  '<g transform="rotate(40 12 12)"><path d="M12 8C14.6 8 16 9 16 10.6C16 11.6 15.8 12.2 15.6 12.6C14.4 13.2 14.4 16 15.9 16.6C16.6 17.2 17 18.2 17 19.4C17 21.6 15 23 12 23C9 23 7 21.6 7 19.4C7 18.2 7.4 17.2 8.1 16.6C9.6 16 9.6 13.2 8.4 12.6C8.2 12.2 8 11.6 8 10.6C8 9 9.4 8 12 8Z" fill="currentColor" stroke="none"/><path d="M12 3.6V8"/><circle cx="12" cy="2.3" r="1.3" fill="currentColor" stroke="none"/></g>',
);
export const HEART_ICON = svgIcon('<path d="M12 20.5C5 15.5 3 12 3 8.8A4.8 4.8 0 0 1 12 6.6a4.8 4.8 0 0 1 9 2.2c0 3.2-2 6.7-9 11.7z"/>');
export const MORE_ICON = svgIcon('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.5"/>');
export const DOWNLOAD_ICON = svgIcon('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>');
export const RECORD_ICON = svgIcon('<circle cx="12" cy="12" r="6" fill="currentColor"/>');
export const LANES_ICON = svgIcon('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18"/>');
export const NOTE_ICON = svgIcon('<ellipse cx="8" cy="18" rx="3.5" ry="2.75" fill="currentColor"/><path d="M11.5 18V3c1.5 3 6 4 6 9"/>');
export const SHEET_ICON = svgIcon('<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M7 7h10M7 10h10M7 15h10M7 18h10"/>');
export const MUSIC_ICON = svgIcon('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>');
export const UPLOAD_ICON = svgIcon('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>');
export const ALIGN_ICON = svgIcon('<path d="M2 13a2 2 0 0 0 2-2V7a2 2 0 0 1 4 0v13a2 2 0 0 0 4 0V4a2 2 0 0 1 4 0v13a2 2 0 0 0 4 0v-4a2 2 0 0 1 2-2"/>');
export const REMOVE_TRACK_ICON = svgIcon('<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6M9 9l6 6"/>');
export const SPEAKER_ICON = svgIcon('<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>');
export const GEAR_ICON = svgIcon('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>');
export const METRONOME_ICON = svgIcon('<path d="M9 3h6l4 18H5z"/><path d="M5.5 18h13M12 18l5-11"/>');
// The sidebar's screens: a microphone for Listen, a book for Library, a calendar, and a question mark for Quiz; Practice
// is MUSIC_ICON. A panel
// for the button that shrinks the sidebar to icons.
export const MIC_ICON = svgIcon('<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/>');
export const BOOK_ICON = svgIcon('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>');
export const CALENDAR_ICON = svgIcon('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>');
// Players side by side, for the orchestra.
export const ORCHESTRA_ICON = svgIcon('<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M16 3.13a4 4 0 0 1 0 7.75M22 21v-2a4 4 0 0 0-3-3.87"/>');
// The parts an orchestra player can play: the tune as one note, thirds and sixths as two notes on a stem, close and
// further apart, an octave as a low note and a high one, and a drone as a note held on.
export const THIRDS_ICON = svgIcon('<ellipse cx="9" cy="18.5" rx="3.5" ry="2.5" fill="currentColor"/><ellipse cx="9" cy="13" rx="3.5" ry="2.5" fill="currentColor"/><path d="M12.5 18.5V3"/>');
export const SIXTHS_ICON = svgIcon('<ellipse cx="9" cy="19" rx="3.5" ry="2.5" fill="currentColor"/><ellipse cx="9" cy="8" rx="3.5" ry="2.5" fill="currentColor"/><path d="M12.5 19V2"/>');
export const OCTAVE_ICON = svgIcon('<ellipse cx="6" cy="19" rx="3" ry="2.25" fill="currentColor"/><path d="M9 19V9"/><ellipse cx="16" cy="9" rx="3" ry="2.25" fill="currentColor"/><path d="M19 9V2"/>');
export const DRONE_ICON = svgIcon('<ellipse cx="6.5" cy="12" rx="4" ry="3"/><path d="M12 12h10"/>');
// What's written on the notes: fingers as a hand, Do Ré Mi and letter names as their own first letters.
export const FINGERS_ICON = svgIcon('<path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-6-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.83L7 15"/>');
export const SOLFEGE_ICON = svgIcon('<text x="12" y="16.5" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor" stroke="none">Do</text>');
export const LETTERS_ICON = svgIcon('<text x="12" y="15.5" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" stroke="none">ABC</text>');
// A graduation cap, for Lessons.
export const LESSONS_ICON = svgIcon('<path d="M22 9 12 4 2 9l10 5z"/><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5M22 9v6"/>');
export const PANEL_ICON = svgIcon('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>');
export const PENCIL_ICON = svgIcon('<path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>');

// A switch with its word on it, pressed when on.
export function wordToggle(label: string, on: boolean, onToggle: (on: boolean) => void) {
  const button = h("button", {
    type: "button",
    textContent: label,
    ariaPressed: String(on),
    onclick() {
      const next = button.ariaPressed !== "true";
      button.ariaPressed = String(next);
      onToggle(next);
    },
  });
  return button;
}

// Each button in a group shown as its icon alone, its word kept as its name for screen readers and on hover.
export function iconsOnly(group: HTMLElement, icons: string[]) {
  group.classList.add("icon-choices");
  group.querySelectorAll("button").forEach((button, index) => {
    button.ariaLabel = button.title = button.textContent!;
    button.innerHTML = icons[index];
  });
  return group;
}

// A screen's own choices, like Listen's modes, beside its title.
export function screenTabs<T>(...choice: Parameters<typeof chipGroup<T>>) {
  const tabs = chipGroup(...choice);
  tabs.classList.add("screen-tabs");
  return tabs;
}

// A choice as joined segments, with the one picked pressed. label names the group for screen readers.
export function chipGroup<T>(label: string, values: T[], name: (value: T) => string, current: () => T, pick: (value: T) => void) {
  const buttons = values.map((value) =>
    h("button", {
      type: "button",
      textContent: name(value),
      onclick() {
        pick(value);
        show();
      },
    }),
  );
  const show = () => buttons.forEach((button, at) => (button.ariaPressed = String(values[at] === current())));
  show();
  return h("div", { role: "group", className: "segments", ariaLabel: label }, ...buttons);
}

// The labels on the notes, their fingers, names and letters, each switched on and off with its word. Full screen moves
// the group into the title row, as the settings panel it's in is hidden there.
export function noteLabelToggles(onChange: () => void) {
  const { toggles } = getSettings();
  const toggle = (key: keyof Settings["toggles"]) =>
    wordToggle(t.toggles[key], toggles[key], (on) => {
      toggles[key] = on;
      saveSettings();
      onChange();
    });
  return h("div", { role: "group", className: "segments note-labels", ariaLabel: t.onTheNotes }, toggle("fingers"), toggle("noteNames"), toggle("letterNames"));
}

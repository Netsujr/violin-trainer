import { del, get, getMany, keys, set } from "idb-keyval";
import scales from "./content/scales.json";
import { fillFingering } from "./music/fingering";
import type { Language } from "./i18n";
import type { Piece, PieceNote, StringName } from "./music/notes";
import { dayKey } from "./practice/calendar";
import type { LogEntry } from "./practice/log";
import { plansFromDays, type Plans } from "./practice/plan";

export type Settings = {
  language: Language;
  // The sidebar shrunk to its icons.
  sidebarIcons: boolean;
  // How far off, in cents, is in tune (green), and still counts (yellow). Yellow no wider than green is off.
  greenCents: number;
  toleranceCents: number;
  holdMs: number;
  minRms: number;
  followOn: boolean;
  loopOn: boolean;
  repeatTopOn: boolean;
  countInOn: boolean;
  countInBeats: number;
  metronomeOn: boolean;
  bpm: number;
  pattern: number;
  // The staff panel's whole sheet, rather than one line moving with the lanes.
  staffOpen: boolean;
  // Practice's panels: the lanes, staff and fingerboard each big, small or off, and the tuner on or off.
  practicePanels: { lanes: PanelSize; staff: PanelSize; board: PanelSize; tuner: boolean };
  toggles: { fingers: boolean; noteNames: boolean; letterNames: boolean };
  // Favorite pieces, in no particular order.
  favorites: string[];
  // The routine, each version from the day it started, earliest first, and changes to single days, by date as
  // "2026-11-10". See practice/plan.ts.
  routines: Plans["routines"];
  dayChanges: Plans["dayChanges"];
  // The minutes each piece last had, for when it's planned again.
  lastTargets: Record<string, number>;
  // The piece Practice had open last, to open on again.
  lastPieceId?: string;
  // What Listen does: show the note heard, the note guesser, or technique exercises.
  listenMode: ListenMode;
  // Free play: whether a note picked on the staff sounds.
  // The note guesser: the level of its random notes, and notes shown at a time.
  guesserLevel: GuesserLevel;
  guesserCount: number;
  // The note guesser by eye, the notes shown, or by ear, the notes heard and shown once played right.
  guesserBy: GuessBy;
  // The quiz: how many names to pick from, more being harder.
  quizChoices: number;
  // Technique: the notes played in one bow (one is a long bow, more are slurs), the string, and the beats each note lasts.
  bowNotes: number;
  bowString: StringName;
  bowBeats: number;
  // Technique: a long bow's notes each one beat with a beat's pause before the next, to place the finger before bowing.
  // Listen's panels: the staff and fingerboard each big, small or off, and the tuner on or off.
  listenPanels: { staff: PanelSize; board: PanelSize; tuner: boolean };
  // Tapes on the fingerboard.
  fingerboardTapes: boolean;
  // The day each step of the lessons was last done, by the step's id, as "2026-11-10".
  lessonDone: Record<string, string>;
  // The day each of a lesson's days was gone through, by lesson and day, as "1.2".
  lessonDays: Record<string, string>;
  // Only while a lesson has a tool open: the notes it asks for, in place of the level's or the exercise's. Never saved.
  lessonNotes?: string[];
};

type OldPlans = { plan: Record<string, string[]>; planTargets?: Record<string, Record<string, number>> };

export type ListenMode = "free" | "guesser" | "technique";
export type GuesserLevel = "easy" | "medium" | "hard";
export type PanelSize = "big" | "small" | "off";
// What Listen's one view button showed before it had panels.
type ListenView = "staff" | "both" | "board";
const LISTEN_PANELS_FROM_VIEW: Record<ListenView, Settings["listenPanels"]> = {
  staff: { staff: "big", board: "off", tuner: true },
  both: { staff: "big", board: "small", tuner: true },
  board: { staff: "off", board: "big", tuner: true },
};
export type GuessBy = "eye" | "ear";

// view and fullscreen: how the practice screen looked when it was recorded. Older recordings have neither.
// notes, heard and start replay it on the moving line: the notes as played, the pitch heard through it (null for
// silence), and where playing starts, a second before the first note hit. Older recordings have none of them, and
// markers without index.
export type RecordingView = "lanes" | "bigStaff" | "staffOnly";
export type Recording = {
  blob: Blob;
  markers: { pitch: string; seconds: number; index?: number }[];
  view?: RecordingView;
  fullscreen?: boolean;
  notes?: PieceNote[];
  heard?: { seconds: number; frequency: number | null }[];
  start?: number;
};

export const COUNT_IN_CHOICES = [2, 4, 6, 8, 10];

const DEFAULT_SETTINGS: Omit<Settings, "language"> = {
  sidebarIcons: false,
  greenCents: 10,
  toleranceCents: 40,
  holdMs: 200,
  minRms: 0.01,
  followOn: false,
  loopOn: false,
  repeatTopOn: false,
  countInOn: true,
  countInBeats: 4,
  metronomeOn: false,
  bpm: 60,
  pattern: 0,
  staffOpen: false,
  practicePanels: { lanes: "big", staff: "small", board: "off", tuner: false },
  toggles: { fingers: true, noteNames: true, letterNames: true },
  favorites: [],
  routines: [],
  dayChanges: {},
  lastTargets: {},
  listenMode: "free",
  guesserLevel: "easy",
  guesserCount: 1,
  guesserBy: "eye",
  quizChoices: 3,
  bowNotes: 1,
  bowString: "A",
  bowBeats: 4,
  listenPanels: { staff: "big", board: "small", tuner: true },
  fingerboardTapes: true,
  lessonDone: {},
  lessonDays: {},
};

const read = <T>(key: string, fallback: T): T => {
  const stored = localStorage.getItem(key);
  return stored === null ? fallback : JSON.parse(stored);
};
const write = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));

let settings: Settings | undefined;

export function getSettings() {
  if (!settings) {
    const stored = read<Partial<Settings>>("settings", {});
    settings = {
      language: navigator.language.startsWith("pt") ? "pt" : "en",
      ...DEFAULT_SETTINGS,
      ...stored,
      // Merged separately, so a switch added later still gets its default on settings saved before it existed.
      toggles: { ...DEFAULT_SETTINGS.toggles, ...stored.toggles },
      // A count-in saved before the choices changed moves up to the next one offered.
      countInBeats: COUNT_IN_CHOICES.find((beats) => beats >= (stored.countInBeats ?? DEFAULT_SETTINGS.countInBeats)) ?? COUNT_IN_CHOICES.at(-1)!,
      // Pieces highlighted before favorites replaced it, or given a target day before that, are favorites.
      favorites: stored.favorites ?? (stored as { highlighted?: string[] }).highlighted ?? Object.keys((stored as { targetDays?: object }).targetDays ?? {}),
      // The note guesser was a switch before Listen had three modes.
      listenMode: stored.listenMode ?? ((stored as { guesserOn?: boolean }).guesserOn ? "guesser" : "free"),
      // Listen had one button stepping through its views before it had panels, and before that it was the note guesser's.
      listenPanels: stored.listenPanels ?? listenPanelsFrom(stored as { listenView?: ListenView; guesserView?: ListenView }),
      // Practice had a button stepping through the lanes and staff, a bigger staff, and the staff alone, before it had panels.
      practicePanels: stored.practicePanels ?? practicePanelsFrom(stored as { staffBig?: boolean; staffOnly?: boolean }),
      // Close enough had its own switch before sliding it down to in tune turned it off.
      ...((stored as { yellowOn?: boolean }).yellowOn === false && { toleranceCents: stored.greenCents ?? DEFAULT_SETTINGS.greenCents }),
      // Plans were saved for each date before the routine.
      ...(!stored.routines && "plan" in stored && plansFromDays((stored as OldPlans).plan, (stored as OldPlans).planTargets ?? {}, dayKey(new Date()))),
    };
    // Settings that are gone, the views panels replaced, the drawer today's plan was and switches since removed, aren't kept.
    for (const old of ["listenView", "guesserView", "staffBig", "staffOnly", "todayPlanOpen", "yellowOn", "listenReferenceOn", "bowPause", "tempoOn", "sheetFill", "plan", "planTargets", "highlighted"]) delete (settings as Record<string, unknown>)[old];
  }
  return settings;
}

function listenPanelsFrom({ listenView, guesserView }: { listenView?: ListenView; guesserView?: ListenView }) {
  const view = listenView ?? guesserView;
  return view ? LISTEN_PANELS_FROM_VIEW[view] : DEFAULT_SETTINGS.listenPanels;
}

function practicePanelsFrom({ staffBig, staffOnly }: { staffBig?: boolean; staffOnly?: boolean }): Settings["practicePanels"] {
  if (staffOnly) return { lanes: "off", staff: "big", board: "off", tuner: false };
  if (staffBig) return { lanes: "small", staff: "big", board: "off", tuner: false };
  return DEFAULT_SETTINGS.practicePanels;
}

// While a lesson has a tool open, the lesson's settings are in place of the player's, whose own are kept here: they're
// what gets saved, and they come back after.
let own: Partial<Settings> = {};

export function lendSettings(lesson: Partial<Settings>) {
  returnSettings();
  const settings = getSettings();
  own = Object.fromEntries((Object.keys(lesson) as (keyof Settings)[]).map((key) => [key, settings[key]]));
  Object.assign(settings, lesson);
}

export function returnSettings() {
  Object.assign(getSettings(), own);
  own = {};
}

export const saveSettings = () => write("settings", { ...getSettings(), ...own });

// How far off a note still counts: out to yellow's edge, or green's with yellow off or inside green.
export const passCents = ({ greenCents, toleranceCents }: Pick<Settings, "greenCents" | "toleranceCents"> = getSettings()) => Math.max(greenCents, toleranceCents);

// Practice opens on the piece it had open last.
export function rememberPiece(pieceId: string) {
  getSettings().lastPieceId = pieceId;
  saveSettings();
}

const withWayDown = (notes: PieceNote[]) => [...notes, ...notes.slice(0, -1).reverse()];

const fingered = (piece: Piece): Piece => ({ ...piece, notes: piece.notes.map(fillFingering) });

export const isScale = (piece: Piece) => piece.source === "built-in";

export const isFavorite = (piece: Piece) => getSettings().favorites.includes(piece.id);

export function toggleFavorite(piece: Piece) {
  const settings = getSettings();
  settings.favorites = isFavorite(piece) ? settings.favorites.filter((id) => id !== piece.id) : [...settings.favorites, piece.id];
  saveSettings();
}

// Scales, the songs that come with the app, and songs added later or imported.
export const pieceGroups = (pieces: Piece[]) =>
  [
    ["scales", pieces.filter(isScale)],
    ["songs", pieces.filter((piece) => piece.source === "song")],
    ["customSongs", pieces.filter((piece) => !isScale(piece) && piece.source !== "song")],
  ] as const;

// Library's groups: the favorites, from any group, then the rest.
export const libraryShelves = (pieces: Piece[]) => [["favorites", pieces.filter(isFavorite)], ...pieceGroups(pieces)] as const;

export const builtInPieces = () =>
  (scales as Piece[]).map((scale) => fingered({ ...scale, notes: withWayDown(scale.notes) }));

export const committedPieces = () =>
  Object.values(import.meta.glob<Piece>("./content/pieces/*.json", { eager: true, import: "default" })).map(fingered);

// The short pieces written for the lessons, which only the lessons open.
export const lessonPieces = () => Object.values(import.meta.glob<Piece>("./content/lessons/*.json", { eager: true, import: "default" })).map(fingered);

const savedPieces = () => read<Piece[]>("pieces", []);

export const allPieces = () => [...builtInPieces(), ...committedPieces(), ...savedPieces()];

export const savePiece = (piece: Piece) => write("pieces", [...savedPieces(), piece]);

export const updatePiece = (updated: Piece) =>
  write("pieces", savedPieces().map((piece) => (piece.id === updated.id ? updated : piece)));

export const deletePiece = (id: string) =>
  write("pieces", savedPieces().filter((piece) => piece.id !== id));

// The piece being written on the staff, so a tab switch or reload doesn't lose it.
export type PieceDraft = { title: string; notes: PieceNote[]; editingId?: string };
export const loadDraft = () => read<PieceDraft>("pieceDraft", { title: "", notes: [] });
export const saveDraft = (draft: PieceDraft) => write("pieceDraft", draft);

// A backup: settings (with the plans), your own pieces, and the log, as JSON. Not recordings or backing tracks.
const BACKUP_APP = "violin-trainer";
const BACKUP_KEYS = ["settings", "pieces", "log"] as const;
export const backupJson = () =>
  JSON.stringify({ app: BACKUP_APP, savedAt: new Date().toISOString(), ...Object.fromEntries(BACKUP_KEYS.map((key) => [key, read(key, null)])) });

// Puts a backup back, in place of what's here, and says whether the file was one. The page reloads after, to read it.
export function restoreBackup(text: string) {
  let backup: Record<string, unknown>;
  try {
    backup = JSON.parse(text);
  } catch {
    return false;
  }
  const valid = backup?.app === BACKUP_APP && Array.isArray(backup.log) && (backup.pieces === null || Array.isArray(backup.pieces)) && typeof backup.settings === "object";
  if (!valid) return false;
  for (const key of BACKUP_KEYS) {
    if (backup[key] === null) localStorage.removeItem(key);
    else write(key, backup[key]);
  }
  return true;
}

export const loadLog = () => read<LogEntry[]>("log", []);

export function appendLog(entry: LogEntry) {
  write("log", [...loadLog(), entry]);
  logListeners.forEach((listener) => listener(entry));
}

// Calls listener with each run as it's logged, until the function it returns is called.
const logListeners = new Set<(entry: LogEntry) => void>();
export function onLogged(listener: (entry: LogEntry) => void) {
  logListeners.add(listener);
  return () => void logListeners.delete(listener);
}

export const saveRecording = (id: string, recording: Recording) => set(id, recording);

export const getRecording = (id: string) => get<Recording>(id);

export const deleteRecording = (id: string) => del(id);

// A recording to play along with, linked to a piece: its tempo, where the piece's first note falls in it (in seconds),
// whether a run uses it, how fast it plays, and whether the mic listens and scores meanwhile.
export type Track = { name: string; blob: Blob; bpm: number; offset: number; on: boolean; speed: number; listen: boolean };
const trackKey = (pieceId: string) => `track:${pieceId}`;
export const getTrack = (pieceId: string) => get<Track>(trackKey(pieceId));
export const saveTrack = (pieceId: string, track: Track) => set(trackKey(pieceId), track);
export const deleteTrack = (pieceId: string) => del(trackKey(pieceId));
// The pieces that have a backing track, without loading the recordings.
export const piecesWithTracks = async () =>
  new Set((await keys()).map(String).filter((key) => key.startsWith("track:")).map((key) => key.slice("track:".length)));
export async function listTracks() {
  const ids = (await keys()).map(String).filter((key) => key.startsWith("track:"));
  const tracks = await getMany<Track>(ids);
  return ids.map((key, index) => ({ pieceId: key.slice("track:".length), track: tracks[index]! }));
}

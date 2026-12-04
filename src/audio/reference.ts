import { beatInBar, midiOf, type Meter, type PieceNote } from "../music/notes";

const VOLUME = 0.9;
const FADE_SECONDS = 0.02;
// A note ends over this long, as a bow leaves the string, rather than cutting off.
const RELEASE_SECONDS = 0.08;
// A moment's silence at the end of each note played in turn, so a repeated note is heard again.
const NOTE_GAP_SECONDS = 0.05;

// A piece played as a player would: each note a little quieter than a lone one, the first beat of a bar a little
// stronger, the bow swelling into the middle of a note that's long enough, and a held note given vibrato.
const NOTE_LEVEL = 0.65;
const ACCENT_LEVEL = 0.8;
const SWELL = 1.15;
const SHORTEST_SWELL_SECONDS = 0.3;
const VIBRATO_HZ = 5.5;
const VIBRATO_CENTS = 15;
// Vibrato comes in this long into a note, and takes this long to reach its full width.
const VIBRATO_DELAY_SECONDS = 0.2;
const VIBRATO_RAMP_SECONDS = 0.3;
// The recordings were made in a room with no echo. This much of a room's echo, dying away over ROOM_SECONDS, is mixed in.
const ROOM_MIX = 0.25;
const ROOM_SECONDS = 2;
const ROOM_DECAY = 3;
// In a piece, a note goes straight on to the next, fading into it over this long, and the next starts from its
// recording's steady sound, past the bow's start, as a finger change in the same bow would. The same note again
// fades out first and back in, so it's heard twice.
const CROSSFADE_SECONDS = 0.08;

// Real violin notes, one for each note of first position, G3 to B5, named by MIDI number. src/assets/violin/README.md
// says where they're from. Each plays its bow's start once, then loops from LOOP_START_SECONDS to its end, so a note
// sounds for as long as it's needed. They're decoded at their own rate, which keeps the loop exact.
const SAMPLE_URLS = import.meta.glob<string>("../assets/violin/*.flac", { eager: true, query: "?url", import: "default" });
const SAMPLES = new Map(Object.entries(SAMPLE_URLS).map(([path, url]) => [Number(path.match(/(\d+)\.flac$/)![1]), url]));
export const SAMPLE_MIDIS = [...SAMPLES.keys()].sort((a, b) => a - b);
const SAMPLE_RATE = 32000;
const LOOP_START_SECONDS = 0.26;

let context: AudioContext | undefined;

export function sharedAudioContext() {
  context ??= new AudioContext();
  // Safari can start one suspended.
  if (context.state === "suspended") context.resume().catch(() => {});
  return context;
}

// The recording for a note, and how much faster to play it: the note's own, as recorded, or outside first position,
// the nearest one's, retuned.
export function sampleFor(midi: number) {
  const nearest = SAMPLE_MIDIS.reduce((best, sample) => (Math.abs(sample - midi) < Math.abs(best - midi) ? sample : best));
  return { midi: nearest, rate: 2 ** ((midi - nearest) / 12) };
}

let recordings: Map<number, Promise<AudioBuffer>> | undefined;
// Fetches and decodes every recording, once, so the first note asked for is ready, or nearly.
export function loadRecordings() {
  recordings ??= new Map(
    SAMPLE_MIDIS.map((midi) => [midi, fetch(SAMPLES.get(midi)!).then((response) => response.arrayBuffer()).then((data) => new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(data))]),
  );
  return recordings;
}

let room: AudioNode | undefined;
// Where a phrased part goes: straight out, and into an echo of noise dying away, as a room would ring.
export function roomFor(context: AudioContext) {
  if (room) return room;
  const length = ROOM_SECONDS * context.sampleRate;
  const echo = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = echo.getChannelData(channel);
    for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / length) ** ROOM_DECAY;
  }
  const input = new GainNode(context);
  const wet = new GainNode(context, { gain: ROOM_MIX });
  input.connect(context.destination);
  input.connect(new ConvolverNode(context, { buffer: echo })).connect(wet).connect(context.destination);
  return (room = input);
}

// A wobble in pitch, as the left hand rocks, coming in a moment into a held note.
function vibrato(context: AudioContext, source: AudioBufferSourceNode, at: number, end: number) {
  const start = at + VIBRATO_DELAY_SECONDS;
  if (end - start < VIBRATO_RAMP_SECONDS) return;
  const wobble = new OscillatorNode(context, { frequency: VIBRATO_HZ });
  const width = new GainNode(context, { gain: 0 });
  width.gain.setValueAtTime(0, start);
  width.gain.linearRampToValueAtTime(VIBRATO_CENTS, start + VIBRATO_RAMP_SECONDS);
  wobble.connect(width).connect(source.detune);
  wobble.start(start);
  wobble.stop(end);
}

// One note from `at`: its recording, looping for as long as it sounds, faded in so it doesn't click, and ended by
// `end` if given, or else when it's stopped. A phrased note is played as a player would: level is how loud, from where
// in its recording it starts, fadeIn and fadeOut how long it takes to come in and go, and output where it's heard.
type Phrased = { level: number; from: number; fadeIn: number; fadeOut: number; output: AudioNode };
function bow(buffer: AudioBuffer, rate: number, at: number, end?: number, phrased?: Phrased) {
  const context = sharedAudioContext();
  const source = context.createBufferSource();
  const gain = context.createGain();
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = LOOP_START_SECONDS;
  source.loopEnd = buffer.duration;
  source.playbackRate.value = rate;
  const level = phrased?.level ?? VOLUME;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(level, at + (phrased?.fadeIn ?? FADE_SECONDS));
  source.connect(gain).connect(phrased?.output ?? context.destination);
  source.start(at, phrased?.from ?? 0);
  if (end !== undefined) {
    if (phrased) {
      if (end - at >= SHORTEST_SWELL_SECONDS) gain.gain.linearRampToValueAtTime(level * SWELL, (at + end) / 2);
      vibrato(context, source, at, end);
    }
    gain.gain.linearRampToValueAtTime(level, end - (phrased?.fadeOut ?? RELEASE_SECONDS));
    gain.gain.linearRampToValueAtTime(0, end);
    source.stop(end);
  }
  let done = false;
  source.onended = () => (done = true);

  return {
    stop() {
      if (done) return;
      const now = context.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + RELEASE_SECONDS);
      source.stop(now + RELEASE_SECONDS);
    },
  };
}

// A note that sounds until it's stopped. A new note is bowed afresh, once its recording is ready, unless by then it's
// been stopped or moved on again.
export function startReference(midi: number) {
  let playing: number | null = null;
  let note: ReturnType<typeof bow> | null = null;

  async function play(next: number) {
    if (next === playing) return;
    playing = next;
    const { midi: sample, rate } = sampleFor(next);
    const buffer = await loadRecordings().get(sample)!;
    if (playing !== next) return;
    note?.stop();
    note = bow(buffer, rate, sharedAudioContext().currentTime);
  }
  void play(midi);

  return {
    setNote: (next: number) => void play(next),
    stop() {
      playing = null;
      note?.stop();
      note = null;
    },
  };
}

// Plays notes one after another, each for its beats, with a rest silent for its own, once their recordings are ready.
// Returns how to stop early, and calls onEnd once it has stopped, at the end or early. Given phrasing, the notes are
// played as a player would, with the beat they start on in the piece and its bars setting the accents. parts, if given,
// are what's heard instead, each going to its own output, as an orchestra's players do; the notes keep the time.
// onStart gets the audio clock's time the first note starts at, so what's on screen can keep time with it.
type Phrasing = { meter: Meter; startBeat: number; parts?: { notes: PieceNote[]; output: AudioNode }[]; onStart: (at: number) => void };
export function playNotes(notes: PieceNote[], beatMs: number, onEnd: () => void, phrasing?: Phrasing) {
  const bowed: ReturnType<typeof bow>[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let ended = false;
  function end(early = true) {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    if (early) bowed.forEach((note) => note.stop());
    onEnd();
  }

  const parts = phrasing?.parts ?? [{ notes, output: phrasing && roomFor(sharedAudioContext()) }];
  const samples = parts.flatMap((part) => part.notes).flatMap((note) => (note.pitch ? [sampleFor(midiOf(note.pitch)).midi] : []));
  void Promise.all(samples.map((midi) => loadRecordings().get(midi)!)).then((loaded) => {
    if (ended) return;
    const buffers = new Map(samples.map((midi, index) => [midi, loaded[index]]));
    const context = sharedAudioContext();
    const start = context.currentTime;
    phrasing?.onStart(start);
    // In a piece, a note flows into the one straight after it. One after a rest is bowed afresh.
    const flows = (from?: PieceNote, to?: PieceNote) => Boolean(phrasing && from?.pitch && to?.pitch);
    for (const { notes: part, output } of parts) {
      let at = start;
      let beat = phrasing?.startBeat ?? 0;
      for (const [index, note] of part.entries()) {
        const until = at + ((note.beats ?? 1) * beatMs) / 1000;
        const [joined, flowsOn] = [flows(part[index - 1], note), flows(note, part[index + 1])];
        const phrased = phrasing && {
          level: beatInBar(beat, phrasing.meter) === 0 ? ACCENT_LEVEL : NOTE_LEVEL,
          from: joined ? LOOP_START_SECONDS : 0,
          fadeIn: joined ? CROSSFADE_SECONDS : FADE_SECONDS,
          fadeOut: flowsOn ? CROSSFADE_SECONDS : RELEASE_SECONDS,
          output: output!,
        };
        const repeated = part[index + 1]?.pitch === note.pitch;
        const end = flowsOn ? until + (repeated ? 0 : CROSSFADE_SECONDS) : until - NOTE_GAP_SECONDS;
        if (note.pitch) {
          const { midi, rate } = sampleFor(midiOf(note.pitch));
          bowed.push(bow(buffers.get(midi)!, rate, at, end, phrased));
        }
        at = until;
        beat += note.beats ?? 1;
      }
    }
    const beats = notes.reduce((sum, note) => sum + (note.beats ?? 1), 0);
    timer = setTimeout(() => end(false), (start + (beats * beatMs) / 1000 - context.currentTime) * 1000);
  });
  return () => end();
}

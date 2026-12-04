import { HIGHEST_MIDI, LOWEST_MIDI } from "./fingering";
import { BEAT_LENGTHS, beatInBar, COMMON_TIME, midiOf, pitchOf, type Meter, type PieceNote } from "./notes";

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
// A note outside the key moves by these semitones for 0, 1, 2 or 3 scale steps.
const OUT_OF_KEY_SEMITONES = [0, 2, 3, 5];

// The major key a tune fits best, as the pitch class of its home note: the one with the most of its beats in the
// key's scale. A minor tune finds the major key with the same notes, which is all a third in the key needs. On a
// tie, the key its last note is home in wins.
export function keyOf(notes: PieceNote[]) {
  const pitched = notes.filter((note) => note.pitch);
  const last = midiOf(pitched.at(-1)!.pitch!) % 12;
  const fit = (tonic: number) =>
    pitched.reduce((sum, note) => sum + (MAJOR.includes((midiOf(note.pitch!) - tonic + 12) % 12) ? (note.beats ?? 1) : 0), 0) + (tonic === last ? 0.1 : 0);
  return [...Array(12).keys()].reduce((best, tonic) => (fit(tonic) > fit(best) ? tonic : best));
}

// The note `steps` notes of the key's scale above a note, or below for fewer than none.
export function moveInKey(midi: number, steps: number, tonic: number) {
  const scale = MAJOR.map((interval) => (tonic + interval) % 12);
  let degree = scale.indexOf(midi % 12);
  if (degree < 0) return midi + Math.sign(steps) * OUT_OF_KEY_SEMITONES[Math.abs(steps)];

  let moved = midi;
  for (let step = 0; step < Math.abs(steps); step++) {
    const next = (degree + Math.sign(steps) + 7) % 7;
    moved += steps > 0 ? (scale[next] - scale[degree] + 12) % 12 : -((scale[degree] - scale[next] + 12) % 12);
    degree = next;
  }
  return moved;
}

// What a second violin can play: a third or a sixth below the tune, the tune an octave away, or the key's home note
// held under it.
export const SECOND_STYLES = ["thirds", "sixths", "octave", "drone"] as const;
export type SecondStyle = (typeof SECOND_STYLES)[number];

// The note a second violin plays with one of the tune's. A third below settles a fourth below on the last note, on the
// home chord, as a tune almost always ends on its home note. Anything below the violin's lowest note goes a third above
// the tune instead, and an octave goes up when down is too low.
function partner(midi: number, style: Exclude<SecondStyle, "drone">, last: boolean, tonic: number) {
  if (style === "octave") return midi - 12 >= LOWEST_MIDI ? midi - 12 : Math.min(midi + 12, HIGHEST_MIDI);
  const below = moveInKey(midi, style === "sixths" ? -5 : last ? -3 : -2, tonic);
  return below >= LOWEST_MIDI ? below : moveInKey(midi, 2, tonic);
}

// A drone: the home note, from the open G up, held through each phrase between rests. It's bowed again at each bar
// line, in lengths the staff can write, from the beat the notes start on in their piece.
function drone(notes: PieceNote[], tonic: number, meter: Meter, startBeat: number) {
  const home = pitchOf(LOWEST_MIDI + ((tonic - LOWEST_MIDI + 120) % 12));
  const phrases = notes.reduce<PieceNote[]>((part, note) => {
    const held = part.at(-1);
    if (note.pitch && held?.pitch) held.beats! += note.beats ?? 1;
    else part.push(note.pitch ? { pitch: home, beats: note.beats ?? 1 } : { beats: note.beats });
    return part;
  }, []);
  let beat = startBeat;
  return phrases.flatMap((phrase) => {
    if (!phrase.pitch) {
      beat += phrase.beats ?? 1;
      return [phrase];
    }
    const bowed: PieceNote[] = [];
    for (let left = phrase.beats!; left > 0; ) {
      const room = Math.min(left, meter.beatsPerBar - beatInBar(beat, meter));
      const beats = BEAT_LENGTHS.findLast((length) => length <= room) ?? room;
      bowed.push({ pitch: home, beats });
      beat += beats;
      left -= beats;
    }
    return bowed;
  });
}

// A second violin's part for a tune, in the tune's rhythm with its rests. tonic is the tune's key, which a section
// passes in from its whole piece. A drone needs the piece's bars, and the beat the notes start on in it.
export function secondViolin(notes: PieceNote[], style: SecondStyle, tonic = keyOf(notes), meter = COMMON_TIME, startBeat = 0): PieceNote[] {
  const last = notes.findLastIndex((note) => note.pitch);
  if (last < 0) return notes;

  if (style === "drone") return drone(notes, tonic, meter, startBeat);
  return notes.map((note, index) => (note.pitch ? { pitch: pitchOf(partner(midiOf(note.pitch), style, index === last, tonic)), beats: note.beats } : { beats: note.beats }));
}

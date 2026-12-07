import { sharedMetronome as metronome } from "../../audio/metronome";
import { loadRecordings, playNotes, sharedAudioContext } from "../../audio/reference";
import { localTitle, t } from "../../i18n";
import { keyOf, SECOND_STYLES } from "../../music/harmony";
import { beatInBar, meterOf, nearestMidi } from "../../music/notes";
import { allPieces, getSettings } from "../../storage";
import { h, type Screen } from "../dom";
import { createFreeMic } from "../freeMic";
import { createFullscreen } from "../practice/fullscreen";
import { createPieceMenu } from "../practice/pieceMenu";
import { beatMs } from "../practice/timing";
import { FINGERS_ICON, iconsOnly, LETTERS_ICON, noteLabelToggles, PLAY_ICON, SOLFEGE_ICON, STOP_ICON } from "../toggles";
import { createPlayer, type Part } from "./player";

// Played together, the players are each quieter, so they don't distort, and the tune a little louder than the rest,
// to stay on top.
const TUNE_LEVEL = 1.1;
const PART_LEVEL = 0.85;

// Orchestra: a piece played by a row of violins, each with its part and its own staff or lanes, all moving as one.
// One seat can be the player's own, left silent for them to play. The mic listens all the while, and time spent
// playing counts as practice of the piece. Nothing else here is kept: it starts afresh each visit.
export function orchestraScreen(): Screen {
  const settings = getSettings();
  const pieces = allPieces();
  let piece = pieces.find((candidate) => candidate.id === settings.lastPieceId) ?? pieces[0];
  let starts = [0];
  // While playing: how to stop the sound, the frame moving the players, and the beat they're on.
  let run: { stop: () => void; frame: number; beat: number } | null = null;
  // The violins recordings start loading now, so Play starts at once.
  loadRecordings();

  const title = h("h1");
  const playButton = h("button", { type: "button", className: "piece-play", onclick: () => (run ? stop() : play(0)) });
  const pieceMenu = createPieceMenu(pieces, t.changePiece, (picked) => {
    piece = picked;
    loadPiece();
  });
  // Full screen leaves the players filling the window, two to a screen, with Play and what's on the notes.
  const fullscreen = createFullscreen(() => {});
  // What's on the notes, as icons, before Change piece. Its own box is where full screen puts it back.
  const labels = iconsOnly(noteLabelToggles(() => players.forEach((player) => player.draw())), [FINGERS_ICON, SOLFEGE_ICON, LETTERS_ICON]);
  const stage = h("div", { className: "orchestra-stage" });
  const message = h("p", { className: "warning orchestra-message" });
  // Listening, as free play does: a note heard starts or carries on a stretch of playing, logged as practice of the
  // piece, minutes only. The orchestra's own notes coming through the speakers, or their echo, aren't the player, in
  // any octave, as the mic can mistake one for another.
  const freeMic = createFreeMic(() => piece, (frequency, now) => {
    if (frequency === null) return;
    const heard = nearestMidi(frequency) % 12;
    if (!players.some((player) => player.sounding().some((midi) => midi % 12 === heard))) freeMic.heard(now);
  }, (error) => (message.textContent = t.micUnavailable(error)), { playedAlong: true });
  const addButton = h("button", { type: "button", className: "ghost-button orchestra-add", textContent: `+ ${t.addViolin}`, onclick: () => addPlayer() });

  const players: ReturnType<typeof createPlayer>[] = [];
  function addPlayer(part: Part = SECOND_STYLES.find((style) => !players.some((player) => player.part === style)) ?? "thirds") {
    const player = createPlayer(part, {
      onPart() {
        loadPlayer(player);
        changed();
      },
      onMix: mix,
      onYou: () => players.forEach((other) => other !== player && other.leaveSeat()),
      onRemove() {
        players.splice(players.indexOf(player), 1);
        player.leave();
        player.element.remove();
        placePlayers();
        changed();
      },
    });
    players.push(player);
    stage.append(player.element);
    loadPlayer(player);
    placePlayers();
    changed();
  }

  const loadPlayer = (player: ReturnType<typeof createPlayer>) => player.load(piece.notes, keyOf(piece.notes), meterOf(piece));
  const placePlayers = () => players.forEach((player, index) => player.place(index + 1, players.length > 1));

  // A change to who's playing what, heard at once: a run under way starts again from the note it's on.
  function changed() {
    mix();
    if (!run) return;
    const from = Math.max(0, starts.findLastIndex((start) => start <= run!.beat));
    halt();
    play(from);
  }

  function mix() {
    const heard = players.filter((player) => player.audible);
    for (const player of players) {
      const level = player.part === "tune" ? TUNE_LEVEL : PART_LEVEL;
      player.setLevel(!player.audible ? 0 : heard.length < 2 ? 1 : level / Math.sqrt(heard.length));
    }
  }

  function label(playing: boolean) {
    playButton.innerHTML = playing ? STOP_ICON : PLAY_ICON;
    playButton.ariaLabel = playing ? t.stop : t.play;
  }

  // Plays from a note to the end, every player at once, moving them all to the same beat.
  function play(from: number) {
    const ms = beatMs();
    const tune = piece.notes.slice(from);
    const tonic = keyOf(piece.notes);
    const current = { stop: () => {}, frame: 0, beat: starts[from] };
    run = current;
    label(true);
    current.stop = playNotes(tune, ms, () => run === current && stop(), {
      meter: metronome.meter,
      startBeat: starts[from],
      parts: players.map((player) => ({ notes: player.compose(tune, tonic, starts[from]), output: player.output })),
      onStart(at) {
        const context = sharedAudioContext();
        // The metronome, if it's on, clicks on the piece's beats, accenting each bar's first.
        const nextBeat = Math.ceil(starts[from]);
        metronome.reset(metronome.meter.beatsPerBar - beatInBar(nextBeat, metronome.meter), performance.now() + (at - context.currentTime) * 1000 + (nextBeat - starts[from]) * ms);
        const step = () => {
          current.beat = Math.max(starts[from], starts[from] + ((context.currentTime - at) * 1000) / ms);
          players.forEach((player) => player.follow(current.beat));
          current.frame = requestAnimationFrame(step);
        };
        step();
      },
    });
  }

  // Stops the sound and the players where they are.
  function halt() {
    const stopping = run;
    run = null;
    if (!stopping) return;
    cancelAnimationFrame(stopping.frame);
    stopping.stop();
  }

  function stop() {
    halt();
    label(false);
    players.forEach((player) => player.follow(null));
  }

  function loadPiece() {
    stop();
    title.textContent = localTitle(piece.id, piece.title);
    metronome.meter = meterOf(piece);
    starts = [0];
    for (const note of piece.notes) starts.push(starts.at(-1)! + (note.beats ?? 1));
    players.forEach(loadPlayer);
  }

  label(false);
  loadPiece();
  freeMic.start();
  // The tune, and a second violin in thirds under it.
  addPlayer("tune");
  addPlayer("thirds");

  return {
    element: h(
      "section",
      { className: "orchestra fills-window" },
      h(
        "div",
        { className: "title-row" },
        h("div", { className: "practice-heading" }, title, playButton),
        h("div", { className: "title-tools" }, h("div", { className: "orchestra-labels" }, labels), pieceMenu.button, pieceMenu.menu, fullscreen.button),
      ),
      message,
      h("div", { className: "orchestra-scroll" }, stage, addButton),
    ),
    leave() {
      halt();
      freeMic.leave();
      fullscreen.leave();
      players.forEach((player) => player.leave());
    },
  };
}

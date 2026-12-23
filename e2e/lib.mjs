import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
const URL = "http://localhost:5199/";
export const D_MAJOR = [62, 64, 66, 67, 69, 71, 73, 74, 73, 71, 69, 67, 66, 64, 62];
// Generated WAVs, screenshots and Chrome profiles. Vite's watcher skips this folder name.
export const OUT = new global.URL("test-results/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
// The count-in is on by default. Most checks are about what comes after it, so they start without one.
export const skipCountIn = (context) =>
  context.addInitScript(() => {
    try {
      const settings = JSON.parse(localStorage.getItem("settings") ?? "{}");
      if (settings.countInOn === undefined) localStorage.setItem("settings", JSON.stringify({ ...settings, countInOn: false }));
    } catch {}
  });
export async function open(wavPath, userDataDir, { keepCountIn = false, ...contextOptions } = {}) {
  const args = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${wavPath}`, "--autoplay-policy=no-user-gesture-required"];
  const browser = userDataDir ? null : await chromium.launch({ channel: "chrome", headless: true, args });
  const context = userDataDir
    ? await chromium.launchPersistentContext(userDataDir, { channel: "chrome", headless: true, args, viewport: { width: 1100, height: 950 } })
    : await browser.newContext({ viewport: { width: 1100, height: 950 }, ...contextOptions });
  if (!keepCountIn) await skipCountIn(context);
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") problems.push("console: " + m.text()); });
  await page.goto(URL);
  await page.waitForSelector("nav button");
  return { page, context, problems, close: async () => { await context.close(); await browser?.close(); } };
}
// Saves settings and pieces as if a person had set them earlier, then loads the app with them.
export async function seed(page, { settings, pieces, log } = {}) {
  await page.evaluate(({ settings, pieces, log }) => {
    if (settings) localStorage.setItem("settings", JSON.stringify(settings));
    if (pieces) localStorage.setItem("pieces", JSON.stringify(pieces));
    if (log) localStorage.setItem("log", JSON.stringify(log));
  }, { settings, pieces, log });
  await page.reload();
  await page.waitForSelector("nav button");
}
// Records when the progress line changes, once a frame, from inside the page.
export const trackNotes = (page) =>
  page.evaluate(() => {
    window.noteTimes = [];
    window.noteOrder = [];
    let last = document.querySelector(".practice-progress").textContent;
    const tick = () => {
      const text = document.querySelector(".practice-progress")?.textContent;
      if (text && text !== last) {
        window.noteTimes.push(performance.now());
        window.noteOrder.push(text);
        last = text;
      }
      requestAnimationFrame(tick);
    };
    tick();
  });
export const noteGaps = async (page) => {
  const times = await page.evaluate(() => window.noteTimes);
  return times.slice(1).map((time, index) => Math.round(time - times[index]));
};
// A synthetic violinist standing in for the microphone. It watches the current note and plays it, as a
// person would, so a timing check doesn't depend on when the mic starts relative to a fixed audio file.
// delayMs is how long it takes to come in on each new note, and delays overrides that for a note number.
export const followNotes = (page, { midis, delayMs = 0, delays = {} }) =>
  page.evaluate(({ midis, delayMs, delays }) => {
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sawtooth";
    gain.gain.value = 0;
    oscillator.connect(gain);
    oscillator.start();
    // A fresh stream each time, because stopping a session ends the one it was using.
    // On the prototype, because WebKit can ignore this set directly on navigator.mediaDevices.
    MediaDevices.prototype.getUserMedia = async () => {
      await context.resume(); // Safari starts it suspended.
      const output = context.createMediaStreamDestination();
      gain.connect(output);
      return output.stream;
    };
    let current = 0;
    const tick = () => {
      const note = Number(document.querySelector(".practice-progress")?.textContent.match(/^Note (\d+) of/)?.[1] ?? 0);
      if (note !== current) {
        current = note;
        const wait = delays[note] ?? delayMs;
        const play = () => {
          if (current !== note || midis[note - 1] === undefined) return;
          oscillator.frequency.value = 440 * 2 ** ((midis[note - 1] - 69) / 12);
          gain.gain.value = 0.3;
        };
        if (note === 0) gain.gain.value = 0;
        else if (wait > 0) {
          gain.gain.value = 0;
          setTimeout(play, wait);
        } else play();
      }
      requestAnimationFrame(tick);
    };
    tick();
  }, { midis, delayMs, delays });
export const near = (values, expected, tolerance = 60) => values.length > 0 && values.every((value, index) => Math.abs(value - (expected[index % expected.length])) <= tolerance);
export const progress = (page) => page.locator(".practice-progress").first().innerText();
// Watches the violin recordings the app plays, for recordings() to read.
export const spyOnRecordings = (page) => page.evaluate(() => {
  window.recordings = [];
  const start = AudioBufferSourceNode.prototype.start, stop = AudioBufferSourceNode.prototype.stop;
  AudioBufferSourceNode.prototype.start = function (...args) { window.recordings.push(this); this.stopped = false; return start.apply(this, args); };
  AudioBufferSourceNode.prototype.stop = function (...args) { this.stopped = true; return stop.apply(this, args); };
});
// Each recording played so far: its pitch, as heard, read from its own samples with YIN, and the nearest note's MIDI
// number, whether it loops, and whether it's been stopped.
export const recordings = (page) => page.evaluate(() => window.recordings.map((source) => {
  const data = source.buffer.getChannelData(0), rate = source.buffer.sampleRate, from = Math.round(0.6 * rate), size = 2048, maxLag = Math.ceil(rate / 150);
  const d = new Float64Array(maxLag + 2), c = new Float64Array(maxLag + 2);
  for (let lag = 1; lag <= maxLag + 1; lag++) { let sum = 0; for (let i = 0; i < size; i++) { const v = data[from + i] - data[from + i + lag]; sum += v * v; } d[lag] = sum; }
  let run = 0;
  for (let lag = 1; lag <= maxLag + 1; lag++) { run += d[lag]; c[lag] = (d[lag] * lag) / run; }
  let lag = Math.floor(rate / 1500);
  while (lag < maxLag && !(c[lag] < 0.15 && c[lag] <= c[lag + 1])) lag++;
  const [a, b, e] = [c[lag - 1], c[lag], c[lag + 1]];
  const period = lag + ((a - e) / (2 * (a - 2 * b + e)) || 0);
  const hz = (rate / period) * source.playbackRate.value;
  return { hz: Math.round(hz), midi: Math.round(69 + 12 * Math.log2(hz / 440)), loop: source.loop, stopped: source.stopped, state: source.context.state };
}));
// Arms recording for the next run, or disarms it, with the record button in the header.
export async function setRecord(page, on) {
  const button = page.locator('button[aria-label="Record"]').first();
  if ((await button.getAttribute("aria-pressed")) !== String(on)) await button.click();
}
// The run's result, in the title row: its score so far during one, and empty before it. A finished run shows its results
// over the notes, so this presses See the notes first, which moves the score to the title row and uncovers the lanes.
export async function laneScore(page) {
  const seeNotes = page.locator('.stats button:text-is("See the notes")');
  if (await seeNotes.count()) await seeNotes.click();
  return page.locator(".lane-score").innerText();
}
// Menu items only show on hover, so this clicks the piece's item directly, as a tap would.
export const pickPiece = (page, id) => page.locator(`.piece-menu button[value="${id}"]`).first().evaluate((item) => item.click());
// Library shows one group at a time, picked by its title.
export const showGroup = (page, name) => page.click(`.screen-tabs button:text-is("${name}")`);
// A piece's other buttons in Library, PDF and the rest, opened with ••• if they aren't yet. press is a click, or a tap.
export async function openMore(row, press = (locator) => locator.click()) {
  const more = row.locator(".piece-more");
  if ((await more.getAttribute("aria-expanded")) === "false") await press(more);
  return row;
}
// A piece's line in Library, from whichever group holds it, its other buttons open.
export async function cardOf(page, title) {
  const card = page.locator(".piece", { hasText: title }).first();
  for (const group of ["Scales", "Classic tunes", "My songs"]) {
    if (await card.count()) break;
    await showGroup(page, group);
  }
  return openMore(card);
}
// The count-in, along the top panel: − down to Off, then + up to the beats wanted, or left Off with 0.
export async function setCountIn(page, beats) {
  const value = () => page.locator(".count-in .stepper-value").innerText();
  for (let i = 0; i < 6 && (await value()) !== "Off"; i++) await page.locator('.count-in button[aria-label="Fewer beats"]').click();
  for (let i = 0; i < 6 && beats && (await value()) !== `${beats} beats`; i++) await page.locator('.count-in button[aria-label="More beats"]').click();
}
// Clicks the lanes at a spot in their own units, before scaling, as x across and y down from their top left corner:
// they draw as large as their panel allows, 84 units a lane. scrolled is how far they've moved, in pixels on screen.
export async function clickLanes(page, x, y, scrolled = 0) {
  const box = await page.locator(".highway canvas").boundingBox();
  const scale = box.height / (84 * 4);
  await page.mouse.click(box.x + x * scale - scrolled, box.y + y * scale);
}
// How large the lanes are drawn, as against their own units: beats are 120 units wide.
export const laneScale = async (page) => (await page.locator(".highway canvas").boundingBox()).height / (84 * 4);
// One of a choice's buttons along the top panel, like Pace's, by its group's name and its words. They hide during a run.
export const choiceOf = (page, group, name) => page.locator(`.panel-head [aria-label="${group}"] button:text-is("${name}")`);
export const setChoice = (page, group, name) => choiceOf(page, group, name).click();
export const isPressed = async (button) => (await button.getAttribute("aria-pressed")) === "true";
// Pace, along the top panel: "Wait for me" or "Keep moving".
export const setPace = (page, name) => setChoice(page, "Pace", name);
export const nav = (page, name) => page.click(`nav button:has(.nav-word:text-is("${name}"))`);
// Picks one of Listen's modes, by its title.
export const pickMode = (page, name) => page.click(`.screen-tabs button:text-is("${name}")`);
// A panel's own corner button, making it big or small, by the panel's selector.
export const sizeOf = (page, panel) => page.locator(`${panel} .panel-size`);
// Closes a panel with its cross, and opens one again with its button under the panels, by its name.
export const closePanel = (page, name) => page.click(`button[aria-label="Close ${name}"]`);
export const openPanel = (page, name) => page.click(`.panel-open:text-is("+ ${name}")`);
// Switches the language in Settings, then goes back to the screen it was on.
export const setLanguage = async (page, language) => {
  const screen = await page.locator("header > nav > button").evaluateAll((buttons) => buttons.findIndex((button) => button.ariaCurrent === "page"));
  await openSettings(page);
  await page.click(`.settings button:text-is("${{ EN: "English", PT: "Português" }[language]}")`);
  await page.locator("header > nav > button").nth(screen).click();
  await sleep(250);
};
// The Settings screen, from the foot of the menu, in either language.
export const openSettings = async (page) => {
  await page.click("header .settings-nav button");
  await page.waitForSelector(".settings");
};
// The tuner's own settings, on the screen shown, if they aren't open already.
export const openTuning = async (page) => {
  const toggle = page.locator(".tuner-toggle");
  if ((await toggle.getAttribute("aria-pressed")) !== "true") await toggle.click();
};
export const start = (page) => page.click('button:text-is("Start")');
// Stops a run if one is going. A finished run has already stopped by itself, and one can finish just as this clicks.
export const stop = (page) => page.locator('button:text-is("Stop")').click({ timeout: 1000 }).catch(() => {});
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export function check(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  " + detail : ""}`);
  if (!ok) process.exitCode = 1;
}
// Puts notes on the Add piece staff, as if clicked in there, written like "D4:2 E4 | F#4" (no number is 1 beat).
export const staffNotes = async (page, title, text) => {
  const notes = text.split(/\s+/).filter((token) => token && token !== "|").map((token) => ({ pitch: token.split(":")[0], beats: Number(token.split(":")[1] ?? 1) }));
  await page.evaluate((draft) => localStorage.setItem("pieceDraft", JSON.stringify(draft)), { title, notes });
  await nav(page, "Library"); await page.click('.library button[aria-label="Add piece"]'); await sleep(150);
};
export const saveStaff = (page) => page.locator('.title-tools button:text-is("Save piece")');
// Answers the question that's up, by the name of its button.
export const answer = async (page, label) => {
  // The last dialog opened, as a question can open over a recording's.
  await page.locator("dialog[open]").last().getByRole("button", { name: label, exact: true }).click();
  await sleep(100);
};
export const begin = async (page) => {
  await start(page);
  await page.waitForSelector('button:text-is("Stop")');
};
export const waitForText = (page, text, timeout = 30000) =>
  page.waitForFunction((text) => document.querySelector(".practice-progress").textContent.includes(text), text, { timeout }).catch(async (error) => {
    // A timeout alone doesn't say how far the run got.
    error.message += ` | waiting for "${text}", showing "${await progress(page).catch(() => "nothing")}"`;
    throw error;
  });
// Practice from a fresh page load, which also ends the last run's synthetic player.
// It opens on the first piece: Practice would otherwise reopen the one practised last.
export const freshPractice = async (page, bpm) => {
  await page.evaluate(() => {
    const settings = JSON.parse(localStorage.getItem("settings") ?? "{}");
    delete settings.lastPieceId;
    localStorage.setItem("settings", JSON.stringify(settings));
  });
  await page.reload();
  await page.waitForSelector("nav button");
  await nav(page, "Practice");
  await sleep(250);
  if (bpm) await setBpm(page, bpm);
};
// The top bar metronome's BPM, from its name, as in "Metronome 60".
export const bpmShown = async (page) => Number((await page.locator("header .metronome-button").innerText()).match(/\d+/)[0]);
// Sets the top bar's BPM, a step at a time with the arrow keys on the metronome, as a keyboard can.
export async function setBpm(page, bpm) {
  const button = page.locator("header .metronome-button");
  const now = await bpmShown(page);
  await button.focus();
  for (let step = 0; step < Math.abs(bpm - now); step++) await page.keyboard.press(bpm > now ? "ArrowRight" : "ArrowLeft");
}
// What Listen's staff says about the note heard in free play: its finger, name and letter, or "" when nothing is heard.
export const heard = async (page) => (await page.locator(".listen .staff text[font-family^=Barlow]").allTextContents()).join(" ");
export const savedLog = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("log") ?? "[]"));
export const savedSettings = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("settings")));
export const canvasHasColor = (page, r, g, b) =>
  page.locator("canvas").evaluate((canvas, [r, g, b]) => {
    const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < data.length; i += 4) if (Math.abs(data[i] - r) < 4 && Math.abs(data[i + 1] - g) < 4 && Math.abs(data[i + 2] - b) < 4) return true;
    return false;
  }, [r, g, b]);

// What a person would notice on the current view: sideways scroll, things off the edge, cut-off labels, covered or tiny controls.
// scope limits the covered and tap checks, because an open dropdown is meant to cover what's under it.
const MIN_TOUCH_TARGET = 24; // WCAG 2.5.8
export const audit = (page, scope = "#app") =>
  page.evaluate(async ({ scope, minTarget }) => {
    const seen = (element) => element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    const name = (element) => `${element.tagName.toLowerCase()}${element.className && typeof element.className === "string" ? "." + element.className.split(" ")[0] : ""}"${(element.textContent || element.title || "").trim().slice(0, 18)}"`;
    const scrolls = (element) => { for (let e = element.parentElement; e; e = e.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(e).overflowX)) return true; return false; };
    const result = { sideways: document.documentElement.scrollWidth - innerWidth, offEdge: [], cut: [], covered: [], small: [] };
    for (const element of document.querySelectorAll("#app *")) {
      if (!seen(element) || element.closest("svg") || scrolls(element)) continue;
      const box = element.getBoundingClientRect();
      if (box.width && box.height && (box.right > innerWidth + 1 || box.left < -1)) result.offEdge.push(name(element));
    }
    const controls = [...document.querySelector(scope).querySelectorAll("button, select, summary, a[download], textarea, input:not([type=checkbox]), label:has(> input[type=checkbox])")].filter(seen);
    for (const control of controls) {
      // Only words can be cut off: an icon or a + has a wider area to touch around it, which counts as its width.
      if (control.matches("button, summary") && control.textContent.trim().length > 1 && control.scrollWidth > control.clientWidth + 1) result.cut.push(name(control));
      control.scrollIntoView({ block: "center", behavior: "instant" });
      const box = control.getBoundingClientRect();
      const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      if (!top || !(control === top || control.contains(top) || top.contains(control))) result.covered.push(`${name(control)} by ${top ? name(top) : "nothing"}`);
      if (Math.min(box.width, box.height) < minTarget && matchMedia("(pointer: coarse)").matches) result.small.push(`${name(control)} ${Math.round(box.width)}x${Math.round(box.height)}`);
    }
    scrollTo({ top: 0, behavior: "instant" });
    return result;
  }, { scope, minTarget: MIN_TOUCH_TARGET });
export const auditCheck = async (page, label, scope) => {
  const r = await audit(page, scope);
  const broken = r.sideways > 0 || r.offEdge.length || r.cut.length || r.covered.length;
  check(`${label}: fits, nothing cut off or covered`, !broken, broken ? JSON.stringify({ sideways: r.sideways, offEdge: r.offEdge.slice(0, 5), cut: r.cut.slice(0, 5), covered: r.covered.slice(0, 5) }) : "");
  if (r.small.length) check(`${label}: controls are big enough to tap (${MIN_TOUCH_TARGET}px)`, false, r.small.slice(0, 6).join(", "));
};

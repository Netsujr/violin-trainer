// Each user flow on a computer, from start to finish, as a person would do it.
import { chromium } from "playwright-core";
import { wav, note, rest } from "./wav.mjs";
import { laneScore, setRecord, begin, nav, start, stop, sleep, check, skipCountIn, trackNotes, progress, D_MAJOR as D, OUT, answer, saveStaff, staffNotes, heard, openSettings, clickLanes, cardOf, setBpm } from "./lib.mjs";
wav(OUT + "q-scale.wav", [...D.flatMap((m) => [note(m, 0.5), rest(0.12)]), rest(0.5)]);
wav(OUT + "q-a4.wav", [note(69, 5)]);
wav(OUT + "q-silent.wav", [rest(3)]);
wav(OUT + "q-open.wav", [55, 62, 69, 76].flatMap((m) => [note(m, 1.5), rest(0.5)]));
async function open(file, { viewport = { width: 1440, height: 900 }, grant = true, profile } = {}) {
  const args = [...(grant ? ["--use-fake-ui-for-media-stream"] : ["--deny-permission-prompts"]), "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${OUT + file}`, "--autoplay-policy=no-user-gesture-required"];
  const browser = await chromium.launch({ channel: "chrome", headless: true, args });
  const context = await browser.newContext({ viewport, acceptDownloads: true });
  await skipCountIn(context);
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (["error", "warning"].includes(m.type())) problems.push(`${m.type()}: ${m.text()}`); });
  await page.goto("http://localhost:5199/");
  await page.waitForSelector("nav button");
  return { page, context, problems, close: () => browser.close() };
}
const log = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("log") ?? "[]"));
const flow = (name) => console.log(`\n=== ${name}`);

flow("1. First visit");
{
  const s = await open("q-silent.wav");
  check("opens on Listen, in English, nothing started", (await s.page.locator('nav button[aria-current="page"]').innerText()) === "Listen" && (await heard(s.page)) === "");
  check("no recording, no log yet", (await log(s.page)).length === 0);
  await s.page.screenshot({ path: OUT + "1-listen.png" });
  for (const name of ["Practice", "Library", "Calendar"]) { await nav(s.page, name); await sleep(250); await s.page.screenshot({ path: `${OUT}1-${name}.png` }); }
  const empty = await s.page.locator("main > section").innerText();
  check("an empty Calendar reads sensibly", empty.includes("Nothing practiced this day.") && !empty.includes("undefined") && !empty.includes("NaN"), empty.replaceAll("\n", " | ").slice(0, 160));
  check("no console problems", s.problems.length === 0, s.problems.join(" | "));
  await s.close();
}

flow("2. Listen: playing the open strings");
{
  const s = await open("q-open.wav");
  const seen = []; const t0 = Date.now();
  while (Date.now() - t0 < 7800) { const shown = await heard(s.page); if (seen.at(-1) !== shown) seen.push(shown); await sleep(20); }
  check("each string shows on the staff, with silence between", ["0 Sol G", "0 Ré D", "0 Lá A", "0 Mi E"].every((n) => seen.includes(n)) && seen.includes(""), seen.join(" > "));
  await nav(s.page, "Practice"); await sleep(200);
  const entries = await log(s.page);
  check("leaving logs it as Free play, no passes", entries.length === 1 && entries[0].pieceId === "free-play" && entries[0].passes === 0);
  check("no console problems", s.problems.length === 0, s.problems.join(" | "));
  await s.close();
}
{
  const s = await open("q-a4.wav");
  const box = (t) => s.page.locator(`.panel-head button:text-is("${t}")`);
  await sleep(800);
  check("reads the note, with its finger, name and letter", (await heard(s.page)) === "0 Lá A", await heard(s.page));
  await box("Do Ré Mi").click(); await sleep(150);
  check("Note names off leaves the finger and letter", (await heard(s.page)) === "0 A", await heard(s.page));
  await box("A B C").click(); await sleep(150);
  check("with both off, only the finger shows", (await heard(s.page)) === "0", await heard(s.page));
  await box("Do Ré Mi").click(); await box("A B C").click();
  await box("Fingers").click(); await sleep(100);
  check("Fingers off takes the finger away", (await heard(s.page)) === "Lá A", await heard(s.page));
  await box("Fingers").click();
  await s.close();
}

flow("3. The microphone is refused");
{
  const s = await open("q-silent.wav", { grant: false });
  await sleep(1500);
  const warning = await s.page.locator(".warning").first().innerText().catch(() => "");
  check("free play says so as it opens", warning.startsWith("Microphone unavailable"), warning);
  check("nothing was logged", (await log(s.page)).length === 0);
  await s.page.screenshot({ path: OUT + "3-denied.png" });
  await nav(s.page, "Practice"); await sleep(200);
  await start(s.page); await sleep(1500);
  const practice = await s.page.locator(".warning").innerText().catch(() => "");
  check("Practice says so too", practice.startsWith("Microphone unavailable"), practice);
  await s.page.screenshot({ path: OUT + "3-denied-practice.png" });
  await s.close();
}

flow("4. Practice: a whole scale, again, and stop");
{
  const s = await open("q-scale.wav");
  await nav(s.page, "Practice"); await sleep(200);
  // The recording plays a note every 0.62 s, so the lanes glide on a quicker beat, to be there before each note.
  await setBpm(s.page, 120);
  await start(s.page); await s.page.waitForSelector('button:text-is("Stop")');
  await s.page.waitForFunction(() => document.querySelector(".practice-progress").textContent.startsWith("All"), null, { timeout: 25000 });
  await sleep(300);
  const stats = await laneScore(s.page);
  check("finishes with useful stats", stats.startsWith("15 notes in") && stats.includes("on average"), stats);
  await s.page.screenshot({ path: OUT + "4-done.png", fullPage: true });
  await s.page.waitForSelector('button:text-is("Start"):not([disabled])');
  await begin(s.page); await sleep(900);
  check("Start goes back to the start, stats cleared, view back", (await laneScore(s.page)) === "" && (await s.page.locator(".highway-scroll").evaluate((e) => e.scrollLeft)) < 240);
  await s.page.waitForFunction(() => document.querySelector(".practice-progress").textContent.startsWith("All"), null, { timeout: 25000 });
  check("a second run counts", (await laneScore(s.page)).startsWith("15 notes in"), await laneScore(s.page));
  await stop(s.page); await sleep(1200);
  const runs = (await log(s.page)).slice(-2);
  check("each run is logged on its own", runs.length === 2 && runs.every((run) => run.passes === 1 && run.notesHit === 15 && run.averagePassSeconds > 5), JSON.stringify(runs.map((run) => [run.passes, run.notesHit])));
  check("no console problems", s.problems.length === 0, s.problems.join(" | "));
  await s.close();
}

flow("5. Practice: the reference tone");
{
  const s = await open("q-silent.wav");
  await nav(s.page, "Practice"); await sleep(200);
  await s.page.click(".reference"); await sleep(150);
  check("Hear the note works before starting, and doesn't start anything", (await progress(s.page)) === "Note 1 of 15" && (await s.page.locator('button:text-is("Start")').count()) === 1 && (await s.page.locator(".reference").getAttribute("aria-pressed")) === "true");
  await s.page.click(".reference"); await sleep(100);
  check("and it turns off again", (await s.page.locator(".reference").getAttribute("aria-pressed")) === "false");
  await s.close();
}

flow("6. Moving between screens during a session");
{
  const s = await open("q-a4.wav");
  await nav(s.page, "Practice"); await sleep(200);
  await setRecord(s.page, true);
  await start(s.page); await s.page.waitForSelector('button:text-is("Stop")'); await sleep(1500);
  await nav(s.page, "Calendar"); await sleep(600);
  const entries = await log(s.page);
  check("leaving logs the session and keeps the recording", entries.length === 1 && (await s.page.locator(".recording-note").count()) === 1);
  await nav(s.page, "Practice"); await sleep(250);
  check("returning finds it stopped", (await s.page.locator('button:text-is("Start")').count()) === 1);
  // Rapid clicks while starting
  await start(s.page);
  await nav(s.page, "Library"); await nav(s.page, "Listen"); await nav(s.page, "Practice");
  await sleep(800);
  const tracks = await s.page.evaluate(async () => document.querySelectorAll("button").length);
  check("clicking away while starting doesn't break the screen", tracks > 3 && (await s.page.locator('button:text-is("Start"), button:text-is("Stop")').count()) === 1);
  check("no console problems", s.problems.length === 0, s.problems.join(" | "));
  await s.close();
}

flow("7. Library: adding a piece, through to practising it");
{
  const s = await open("q-a4.wav");
  await nav(s.page, "Library"); await sleep(200);
  await s.page.click('.library button[aria-label="Add piece"]'); await sleep(200);
  const save = saveStaff(s.page);
  check("+ opens Add piece, with Save off", (await s.page.locator(".add-piece h1").innerText()) === "Add piece" && (await save.isDisabled()));
  await staffNotes(s.page, "", "A4 A4 | B4");
  check("a title is required", await save.isDisabled());
  await s.page.fill('input[aria-label="Title"]', "   ");
  check("a blank title doesn't count", await save.isDisabled());
  await s.page.fill('input[aria-label="Title"]', "My tune");
  check("title plus notes enables Save", await save.isEnabled());
  await save.click(); await sleep(150);
  check("saving clears the staff and goes back to My songs", (await s.page.evaluate(() => JSON.parse(localStorage.getItem("pieceDraft")).notes.length)) === 0 && (await s.page.locator('.library .screen-tabs [aria-pressed="true"]').innerText()) === "My songs");
  const row = s.page.locator(".piece", { hasText: "My tune" });
  check("listed with a note count and Delete", (await row.innerText()).includes("3 notes") && (await row.locator('button:text-is("Delete")').count()) === 1);
  check("built-ins can't be deleted", (await (await cardOf(s.page, "D (Ré) major")).locator('button:text-is("Delete")').count()) === 0);
  await (await cardOf(s.page, "My tune")).locator(".favorite").click();
  await s.page.screenshot({ path: OUT + "7-library.png", fullPage: true });
  await s.page.reload(); await s.page.waitForSelector("nav button"); await nav(s.page, "Library"); await sleep(200);
  check("it survives a reload, still a favorite", (await (await cardOf(s.page, "My tune")).locator(".favorite").getAttribute("aria-pressed")) === "true");
  await (await cardOf(s.page, "My tune")).locator('button:text-is("Practice")').click(); await sleep(300);
  check("Practice opens that piece", (await s.page.locator(".practice-title h1").innerText()) === "My tune" && (await progress(s.page)) === "Note 1 of 3");
  await start(s.page); await s.page.waitForSelector('button:text-is("Stop")'); await sleep(1200);
  check("playing it works: the first A clears, the repeat waits for a fresh bow", (await progress(s.page)) === "Note 2 of 3", await progress(s.page));
  await stop(s.page); await sleep(150);
  await nav(s.page, "Calendar"); await sleep(250);
  const text = await s.page.locator(".day-details:not(.routine-panel)").innerText();
  check("today's Calendar lists it", text.includes("My tune"), text.replaceAll("\n", " | ").slice(0, 130));
  await nav(s.page, "Library"); await sleep(200);
  await (await cardOf(s.page, "My tune")).locator('button:text-is("Delete")').click(); await sleep(100);
  await answer(s.page, "Delete");
  check("Delete removes it", (await s.page.locator(".piece", { hasText: "My tune" }).count()) === 0);
  await nav(s.page, "Calendar"); await sleep(250);
  const after = await s.page.locator(".day-details:not(.routine-panel)").innerText();
  check("its history stays in the Calendar", after.includes("My tune"));
  await nav(s.page, "Practice"); await sleep(250);
  check("Practice no longer offers it", (await s.page.locator(".piece-menu button", { hasText: "My tune" }).count()) === 0);
  check("no console problems", s.problems.length === 0, s.problems.join(" | "));
  await s.close();
}

flow("8. Calendar: recordings");
{
  const s = await open("q-scale.wav");
  await nav(s.page, "Practice"); await sleep(200);
  // The recording plays a note every 0.62 s, so the lanes glide on a quicker beat, to be there before each note.
  await setBpm(s.page, 120);
  await setRecord(s.page, true);
  await start(s.page); await s.page.waitForSelector('button:text-is("Stop")');
  check("Record locks during a session", await s.page.locator('header button[aria-label="Record"]').isDisabled());
  await s.page.waitForFunction(() => document.querySelector(".practice-progress").textContent.startsWith("All"), null, { timeout: 25000 });
  await stop(s.page);
  await s.page.waitForSelector('button:text-is("Start"):not([disabled])');
  await nav(s.page, "Calendar"); await s.page.waitForSelector(".recording-note"); await s.page.click(".recording-note"); await sleep(800);
  await s.page.screenshot({ path: OUT + "8-log.png", fullPage: true });
  const audio = s.page.locator("audio");
  check("the player knows its length", await audio.evaluate((a) => Number.isFinite(a.duration) && a.duration > 5));
  check("tapping the note opens the recording in a dialog, with its time", (await s.page.locator(".recording-dialog[open] .recording-line").innerText()).startsWith("Recorded at"));
  check("with the moving line to play along", (await s.page.locator(".recording-dialog .staff.collapsed svg").count()) === 1);
  const player = s.page.locator(".waveform-player");
  const play = player.getByRole("button");
  check("the player is the waveform, with play and the time", (await player.locator("canvas.waveform").count()) === 1 && (await play.getAttribute("aria-label")) === "Play" && /^0:00 \/ 0:\d\d$/.test(await player.locator(".waveform-time").innerText()), await player.locator(".waveform-time").innerText());
  await player.locator("canvas").click({ position: { x: (await player.locator("canvas").boundingBox()).width / 2, y: 10 } }); await sleep(200);
  check("tapping the waveform moves to that point", await audio.evaluate((a) => a.currentTime > 2));
  await play.click(); await sleep(600);
  check("Play plays, and becomes Pause", (await audio.evaluate((a) => !a.paused)) && (await play.getAttribute("aria-label")) === "Pause");
  await play.click({ delay: 100 }); await sleep(200);
  check("Pause, pressed while it plays, pauses", (await audio.evaluate((a) => a.paused)) && (await play.getAttribute("aria-label")) === "Play");
  const [download] = await Promise.all([s.page.waitForEvent("download"), s.page.click("a[download]")]);
  check("Download gives a named file", download.suggestedFilename().startsWith("D (Ré) major") && download.suggestedFilename().endsWith(".m4a"), download.suggestedFilename());
  await s.page.click('.recording-actions button:text-is("Delete")'); await sleep(150);
  check("Delete asks first", (await s.page.locator("dialog.confirm[open]").innerText()).includes("Delete this recording?"));
  await answer(s.page, "Delete"); await sleep(150);
  check("and then removes only the recording, leaving the run's summary", (await s.page.locator("dialog[open], audio").count()) === 0 && (await s.page.locator(".recording-note").count()) === 0 && (await s.page.locator(".day-piece").count()) === 1);
  await s.page.reload(); await s.page.waitForSelector("nav button"); await nav(s.page, "Calendar"); await sleep(400);
  check("still gone after a reload", (await s.page.locator(".recording-note").count()) === 0);
  await openSettings(s.page);
  // The browser works out the size a moment after.
  await s.page.waitForFunction(() => document.querySelector(".storage-used").textContent !== "", null, { timeout: 3000 }).catch(() => {});
  const storage = await s.page.locator(".setting:has-text('Storage used') .storage-used").innerText();
  check("Settings shows the storage used", /^\d+\.\d MB$/.test(storage), storage);
  check("no console problems", s.problems.length === 0, s.problems.join(" | "));
  await s.close();
}

flow("9. Settings change how notes are judged");
{
  const s = await open("q-a4.wav");
  await openSettings(s.page);
  await s.page.screenshot({ path: OUT + "9-settings.png" });
  const fill = (name, value) => s.page.locator(`.setting:has-text("${name}") input`).fill(String(value));
  await fill("Hold time", 500);
  await nav(s.page, "Practice"); await sleep(200);
  const box = await s.page.locator("canvas").boundingBox();
  await clickLanes(s.page, 130 + 4 * 120 + 40, 126); await sleep(800);
  check("note 5 is an A", (await progress(s.page)) === "Note 5 of 15", await progress(s.page));
  await start(s.page); await s.page.waitForSelector('button:text-is("Stop")'); await trackNotes(s.page);
  const t0 = Date.now();
  await s.page.waitForFunction(() => document.querySelector(".practice-progress").textContent === "Note 6 of 15", null, { timeout: 4000 });
  const took = Date.now() - t0;
  check("a longer hold takes longer", took >= 350, `${took} ms`);
  await stop(s.page); await sleep(200);
  check("no console problems", s.problems.length === 0, s.problems.join(" | "));
  await s.close();
}

flow("10. Layout on common computer screens");
for (const viewport of [{ width: 1024, height: 768 }, { width: 1280, height: 720 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }, { width: 2560, height: 1440 }]) {
  const s = await open("q-silent.wav", { viewport });
  const out = [];
  for (const name of ["Listen", "Practice", "Orchestra", "Library", "Calendar", "Lessons"]) {
    await nav(s.page, name); await sleep(200);
    out.push(await s.page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  }
  await nav(s.page, "Practice"); await sleep(200);
  // Centred in the room beside the menu.
  const r = await s.page.evaluate(() => { const c = document.querySelector("canvas").getBoundingClientRect(), m = document.querySelector("main").getBoundingClientRect(); return { canvas: `${Math.round(c.width)}x${Math.round(c.height)}`, left: Math.round(c.left - m.left), right: Math.round(m.right - c.right), bottom: Math.round(c.bottom), fold: innerHeight }; });
  check(`${viewport.width}x${viewport.height}: no sideways scroll, centred`, out.every((value) => value <= 0) && Math.abs(r.left - r.right) <= 1, JSON.stringify(r));
  if (viewport.width === 1920) await s.page.screenshot({ path: OUT + "10-1920.png" });
  await s.close();
}

import { rmSync } from "node:fs";
import { wav, note, rest } from "./wav.mjs";
import { setRecord, laneScore, open, nav, start, stop, sleep, check, followNotes, progress, D_MAJOR, OUT, answer, saveStaff, staffNotes, showGroup, setBpm, setLanguage, openTuning, cardOf } from "./lib.mjs";

const profile = OUT + "profile";
rmSync(profile, { recursive: true, force: true });
wav(OUT + "dmajor.wav", [...D_MAJOR.flatMap((m) => [note(m, 0.5), rest(0.12)]), rest(0.5)]);

const s = await open(OUT + "dmajor.wav", profile);
const page = s.page;

// Library: the groups by the title, one shown whole with its count, and saving one from the staff
await nav(page, "Library");
const groups = await page.locator(".library .screen-tabs button").allInnerTexts();
check("three groups by the title", groups.join() === "Scales,Classic tunes,My songs", groups.join());
const shownGroup = () => page.locator('.library .screen-tabs [aria-pressed="true"]').innerText();
check("the first shown whole, with its count", (await shownGroup()) === "Scales" && (await page.locator(".library .piece").count()) === 17 && (await page.locator(".library .piece-count").innerText()) === "17 pieces");

// Play beside each title: one piece heard at a time, still playing when the lines are drawn again
const plays = page.locator(".library .piece-play");
const playLabels = () => plays.evaluateAll((buttons) => buttons.slice(0, 2).map((button) => button.ariaLabel).join());
await plays.nth(0).click(); await sleep(200);
check("Play beside a title turns to Stop", (await playLabels()) === "Stop,Play", await playLabels());
await plays.nth(1).click(); await sleep(200);
check("playing another stops the first", (await playLabels()) === "Play,Stop", await playLabels());
await page.locator('.library button:text-is("Hardest")').click(); await sleep(100);
await page.locator('.library button:text-is("Easiest")').click(); await sleep(100);
check("sorting doesn't stop it", (await playLabels()) === "Play,Stop", await playLabels());
await plays.nth(1).click(); await sleep(100);
check("Stop goes back to Play", (await playLabels()) === "Play,Play", await playLabels());
await plays.nth(1).click(); await sleep(100);
check("the line playing is the only one lit", (await page.locator(".library .piece:has(.playing)").count()) === 1);
await showGroup(page, "Classic tunes"); await sleep(100);
await showGroup(page, "Scales"); await sleep(100);
check("changing group stops it", (await page.locator(".library .playing").count()) === 0 && (await playLabels()) === "Play,Play", await playLabels());
await page.fill(".piece-search", "scale");
await staffNotes(page, "Pasted D major", "D4 E4 F#4 G4 | A4 B4 C#5 D5");
await saveStaff(page).click(); await sleep(150);
check("a saved piece joins My songs, which Save goes back to, ending any search", (await shownGroup()) === "My songs" && (await page.locator(".library .piece").count()) === 3 && (await page.locator(".piece", { hasText: "Pasted D major" }).count()) === 1);
await (await cardOf(page, "D (Ré) major")).locator(".favorite").click();
await page.screenshot({ path: OUT + "library.png" });

// Settings and toggles survive reload
await nav(page, "Listen");
await openTuning(page);
await page.locator('input[aria-label="Close enough"]').fill("25");
await nav(page, "Practice");
const fingers = () => page.locator('.panel-head button:text-is("Fingers")');
await fingers().click();
await page.reload();
await page.waitForSelector("nav button");
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("settings")));
check("settings survive a reload", saved.toleranceCents === 25 && saved.toggles.fingers === false && saved.favorites.includes("d-major-1oct"), JSON.stringify(saved));
await nav(page, "Practice");
await sleep(100);
await page.screenshot({ path: OUT + "practice-toggled.png" });
check("a saved bar switch comes back off", (await fingers().getAttribute("aria-pressed")) === "false");
await fingers().click();
await nav(page, "Listen");
await openTuning(page);
await page.locator('input[aria-label="Close enough"]').fill("40");

// Record a full practice pass
await nav(page, "Library");
await showGroup(page, "My songs");
check("saved piece survives a reload", (await page.locator(".piece", { hasText: "Pasted D major" }).count()) === 1);
await (await cardOf(page, "D (Ré) major")).locator('button:text-is("Practice")').click();
// The recording plays a note every 0.62 s, so the lanes glide on a quicker beat, to be there before each note.
await setBpm(page, 120);
await setRecord(page, true);
await start(page);
const deadline = Date.now() + 30000;
while (Date.now() < deadline && !(await page.locator(".practice-progress").first().innerText()).startsWith("All")) await sleep(50);
check("recorded pass clears", (await page.locator(".practice-progress").first().innerText()).startsWith("All 15"));
await sleep(500);
await nav(page, "Calendar");
await page.waitForSelector(".recording-note");
await sleep(300);
check("recording ready straight after leaving Practice", (await page.locator(".recording-note").count()) === 1);
await page.reload();
await page.waitForSelector("nav button");
await nav(page, "Calendar");
await page.waitForSelector(".recording-note");
check("recording survives a reload", (await page.locator(".recording-note").count()) === 1);
await page.click(".recording-note");
await sleep(800);
await page.screenshot({ path: OUT + "log.png", fullPage: true });

const info = await page.evaluate(async () => {
  const audio = document.querySelector("audio");
  await new Promise((r) => setTimeout(r, 500));
  return { duration: audio.duration, currentTime: audio.currentTime, readyState: audio.readyState };
});
console.log("  audio:", JSON.stringify(info));
check("duration is known, so seeking works", Number.isFinite(info.duration) && info.duration > 5);

// Each saved note marker: decode the recording and confirm that pitch sounds there
const jump = await page.evaluate(async () => {
  const { createDetector } = await import("/src/audio/detector.ts");
  const { nearestMidi, midiOf } = await import("/src/music/notes.ts");
  const { getRecording, loadLog } = await import("/src/storage.ts");
  const { markers } = await getRecording(loadLog().at(-1).recordingId);
  const audio = document.querySelector("audio");
  const ctx = new OfflineAudioContext(1, 48000, 48000);
  const decoded = await ctx.decodeAudioData(await (await fetch(audio.src)).arrayBuffer());
  const samples = decoded.getChannelData(0);
  const rate = decoded.sampleRate;
  const rows = [];
  for (const marker of markers) {
    // Where a jump there would have played to after 120 ms, as the old marker buttons did.
    const seekTo = marker.seconds + 0.12;
    const detect = createDetector(2048, rate);
    let hz = null;
    const windowStart = Math.floor((seekTo + 0.12) * rate);
    for (let f = 0; f < 5; f++) hz = detect(samples.slice(windowStart + f * 512, windowStart + f * 512 + 2048), 0.01) ?? hz;
    rows.push({ want: marker.pitch, seekTo: +seekTo.toFixed(2), heard: hz ? nearestMidi(hz) === midiOf(marker.pitch) : false });
  }
  return { rows, decodedSeconds: decoded.duration, size: (await (await fetch(audio.src)).blob()).size };
});
console.log("  decoded seconds", jump.decodedSeconds, "size bytes", jump.size);
console.log("  ", jump.rows.map((r) => `${r.want}@${r.seekTo}:${r.heard ? "ok" : "MISS"}`).join("  "));
check("15 markers, each landing on its note", jump.rows.length === 15 && jump.rows.every((r) => r.heard));

// The Calendar: today's minutes on its tile, and what was practised
const dayText = await page.locator(".day-details:not(.routine-panel)").innerText();
check("today's tile shows the minutes, and the day lists the piece", /^\d+ min$/.test(await page.locator(".calendar-day.today .calendar-minutes").innerText()) && dayText.includes("D (Ré) major") && dayText.includes("Practiced for"), dayText.replaceAll("\n", " | ").slice(0, 160));

// Download link and delete
check("download link has a filename", (await page.locator("a[download]").getAttribute("download")).endsWith(".m4a"), await page.locator("a[download]").getAttribute("download"));
await page.click('.recording-actions button:text-is("Delete")');
await answer(page, "Delete"); await sleep(200);
check("Delete, once confirmed, removes the player and note", (await page.locator("audio").count()) === 0 && (await page.locator(".recording-note").count()) === 0);

// Closing mid-session still logs
await nav(page, "Practice");
await start(page);
// Long enough for the first note to land on its beat.
await sleep(1500);
const before = await page.evaluate(() => JSON.parse(localStorage.getItem("log")).length);
await page.reload();
await page.waitForSelector("nav button");
const after = await page.evaluate(() => JSON.parse(localStorage.getItem("log")).length);
check("a reload mid-session still logs it", after === before + 1, `${before} -> ${after}`);
check("no page errors", s.problems.length === 0, s.problems.join(" | "));
await s.close();

// Songs: the columns, the icons, and each song on the staff and played through
{
  const s = await open(OUT + "dmajor.wav");
  const { page } = s;
  await nav(page, "Library"); await sleep(200);
  await showGroup(page, "Classic tunes"); await sleep(150);
  const titles = () => page.locator(".library .piece-name").allInnerTexts();
  const levels = () => page.locator(".library .gauge").evaluateAll((gauges) => gauges.map((gauge) => Number(gauge.ariaLabel.match(/^Difficulty (\d) of 5$/)[1])));
  const [easiest, up] = [await titles(), await levels()];
  check("the easiest come first, each with its gauge", easiest[0] === "Hot Cross Buns" && up.length === 100 && up[0] === 1 && up.at(-1) === 5 && up.every((level, at) => !at || level >= up[at - 1]), `${easiest[0]} ${up.join("")}`);
  await page.locator('.library button:text-is("Hardest")').click();
  const down = await levels();
  check("Hardest turns the order round", down.every((level, at) => !at || level <= down[at - 1]), down.join(""));
  await page.locator('.library button:text-is("A to Z")').click();
  check("A to Z goes by title", (await titles())[0] === "A Bird Came Flying", (await titles())[0]);
  await page.locator('.library button:text-is("Easiest")').click();
  // A long list has a heading where each level starts, but not by title.
  const headings = () => page.locator(".level-heading").allInnerTexts();
  check("each level has its heading", (await headings()).map((text) => text.split(/\s*\d/)[0]).join() === "Very easy,Easy,Medium,Hard,Very hard", (await headings()).join(" | "));
  await page.locator('.library button:text-is("A to Z")').click();
  check("by title there are none", (await headings()).length === 0);
  await page.locator('.library button:text-is("Easiest")').click();

  // The search looks through every group, by title or key, without minding accents or punctuation.
  const search = page.locator(".piece-search");
  const found = async (words) => { await search.fill(words); await sleep(100); return (await titles()).join(); };
  check("the search ignores accents and capitals", (await found("frere JACQUES")) === "Frère Jacques");
  check("and apostrophes", (await found("lavenders")) === "Lavender's Blue");
  check("it finds a scale from another group, with no group lit", (await found("two octaves")).includes("major") && (await page.locator('.library .screen-tabs [aria-pressed="true"]').count()) === 0);
  check("it finds by key", (await found("e minor")).includes("Greensleeves"));
  await found("zzz");
  check("it says when nothing matches", (await page.locator(".piece-none").innerText()).includes("zzz") && (await titles()).length === 0);
  await search.press("Escape"); await sleep(100);
  check("Escape brings the group back", (await titles()).length === 100);
  await found("jig"); await showGroup(page, "Classic tunes"); await sleep(100);
  check("picking a group ends the search", (await search.inputValue()) === "" && (await titles()).length === 100);

  // Practice and back leaves the list where it was.
  const loch = page.locator(".piece", { hasText: "Loch Lomond" }).locator('button:text-is("Practice")');
  await loch.scrollIntoViewIfNeeded(); await sleep(150);
  const left = await page.evaluate(() => scrollY);
  await loch.click(); await sleep(300);
  await nav(page, "Library"); await sleep(200);
  check("back from Practice, the list is where it was", left > 1000 && Math.abs((await page.evaluate(() => scrollY)) - left) < 5, `${left} > ${await page.evaluate(() => scrollY)}`);
  const row = page.locator(".piece", { hasText: "Twinkle" });
  const bunsRow = page.locator(".piece", { hasText: "Hot Cross Buns" });
  check("Practice has its word and its icon", (await row.locator('button:text-is("Practice") svg').count()) === 1);
  check("PDF and Add track wait under •••", !(await row.locator('button:text-is("PDF")').isVisible()));
  await row.locator(".piece-more").click();
  check("which opens them", (await row.locator('button:text-is("PDF")').isVisible()) && (await row.locator('button:text-is("Add track")').isVisible()));
  const favorites = () => page.locator(".screen-tabs button", { hasText: "Favorites" });
  // The scale marked earlier isn't here: this is a new browser.
  check("no Favorites until there's one", (await favorites().count()) === 0);
  await row.locator(".favorite").click();
  await bunsRow.locator(".favorite").click();
  check("hearts fill, and Favorites joins the groups", (await row.locator(".favorite").getAttribute("aria-pressed")) === "true" && (await favorites().count()) === 1);
  check("and the order stays", (await titles()).join() === easiest.join());
  await page.reload(); await page.waitForSelector("nav button"); await nav(page, "Library"); await showGroup(page, "Favorites"); await sleep(200);
  check("favorites survive a reload, in their own group", (await titles()).join() === "Hot Cross Buns,Twinkle Twinkle Little Star", (await titles()).join());
  await nav(page, "Practice"); await sleep(200);
  const starred = await page.locator(".piece-menu button.favorite").evaluateAll((items) => items.map((item) => item.value));
  check("Practice's menu has Favorites first, and stars them in their own groups too", (await page.locator(".piece-group > button").first().innerText()) === "Favorites" && starred.toSorted().join() === "hot-cross-buns,hot-cross-buns,twinkle-twinkle,twinkle-twinkle", starred.join());
  await nav(page, "Library"); await sleep(200);
  await row.locator(".favorite").click();
  check("one taken out leaves Favorites", (await titles()).join() === "Hot Cross Buns");
  await bunsRow.locator(".favorite").click();
  check("and with none left, Favorites goes", (await favorites().count()) === 0 && (await page.locator('.library .screen-tabs [aria-pressed="true"]').innerText()) === "Scales");
  await showGroup(page, "Classic tunes");
  check("a group shows all its pieces", await page.locator(".piece", { hasText: "Ode to Joy" }).isVisible());

  for (const [title, count] of [["Hot Cross Buns", 17], ["Mary Had a Little Lamb", 26], ["Twinkle Twinkle Little Star", 42], ["Lightly Row", 57], ["Frère Jacques", 32], ["Hills and Dales", 47], ["Upstairs, Downstairs", 59], ["Ode to Joy", 62], ["Go Tell Aunt Rhody", 21], ["Song of the Wind", 46], ["Jingle Bells", 51], ["May Song", 44], ["Long, Long Ago", 72], ["Oh! Susanna", 55]]) {
    await nav(page, "Library"); await sleep(150);
    await (await cardOf(page, title)).locator('button:text-is("Practice")').click(); await sleep(300);
    const closed = await page.locator(".staff .vf-stavenote").count();
    await page.click(".staff-toggle"); await sleep(250);
    const sheet = await page.evaluate(() => { const panel = document.querySelector(".staff-panel").getBoundingClientRect(), notes = [...document.querySelectorAll(".staff .vf-stavenote")]; return { notes: notes.length, outside: notes.filter((note) => { const box = note.getBoundingClientRect(); return box.right > panel.right + 1 || box.left < panel.left - 1; }).length }; });
    await page.click(".staff-toggle"); await sleep(150);
    check(`${title}: opens with all its notes on the staff`, (await progress(page)) === `Note 1 of ${count}` && closed === count && sheet.notes === count && sheet.outside === 0, `${await progress(page)} ${closed} ${JSON.stringify(sheet)}`);
  }
  // Note 28 is a dotted E and note 25 a plain D, neither with a sharp, so the dot is the only extra glyph.
  await nav(page, "Library"); await sleep(150);
  await (await cardOf(page, "Ode to Joy")).locator('button:text-is("Practice")').click(); await sleep(300);
  const glyphs = await page.locator(".staff .vf-stavenote").evaluateAll((notes) => [notes[27], notes[24]].map((note) => note.querySelectorAll("text").length));
  check("Ode to Joy draws its dotted notes", glyphs.join() === "2,1", glyphs.join());

  const play = async (title, midis, tempo) => {
    await page.reload(); await page.waitForSelector("nav button"); // Ends the last song's synthetic player.
    await nav(page, "Library"); await sleep(150);
    await (await cardOf(page, title)).locator('button:text-is("Practice")').click(); await sleep(300);
    await setBpm(page, tempo ? 90 : 120);
    await followNotes(page, { midis, delayMs: 150 });
    await start(page); await page.waitForSelector('button:text-is("Stop")');
    await page.waitForFunction(() => document.querySelector(".practice-progress").textContent.startsWith("All"), null, { timeout: 60000 }).catch(() => {});
    const result = await laneScore(page);
    await stop(page); await sleep(200);
    return result;
  };
  const buns = await play("Hot Cross Buns", [66, 64, 62, 66, 64, 62, 62, 62, 62, 62, 64, 64, 64, 64, 66, 64, 62]);
  check("Hot Cross Buns plays through, with its repeated notes", buns.startsWith("17 notes in"), buns.replaceAll("\n", " / "));
  const mary = await play("Mary Had a Little Lamb", [66, 64, 62, 64, 66, 66, 66, 64, 64, 64, 66, 69, 69, 66, 64, 62, 64, 66, 66, 66, 66, 64, 64, 66, 64, 62], true);
  check("Mary plays through, gliding on the beat", mary.startsWith("26 notes in"), mary.replaceAll("\n", " / "));

  await setLanguage(page, "PT");
  await page.locator("header > nav > button").nth(3).click(); await sleep(200);
  let text = await page.locator(".library .screen-tabs").innerText();
  for (const name of ["Escalas", "Melodias clássicas", "Minhas músicas"]) {
    await showGroup(page, name); await sleep(100);
    text += await page.locator(".library").innerText();
  }
  check("pt: groups and song titles are translated", text.includes("Escalas") && text.includes("Melodias clássicas") && text.includes("Minhas músicas") && text.includes("Muito fácil") && text.includes("Colinas e Vales") && text.includes("Brilha, Brilha, Estrelinha") && text.includes("Ode à Alegria") && text.includes("Lá maior · cordas Lá e Mi"));
  check("songs: no page errors", s.problems.length === 0, s.problems.join(" | "));
  await s.close();
}

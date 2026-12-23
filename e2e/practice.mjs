import { wav, note, rest } from "./wav.mjs";
import { begin, laneScore, open, nav, start, stop, sleep, check, progress, freshPractice, canvasHasColor, D_MAJOR, OUT, pickPiece, clickLanes, cardOf, setBpm } from "./lib.mjs";

const indexOf = (text) => Number(text.match(/Note (\d+) of/)?.[1] ?? 99);

// Wait for me: a note slid into tune waits, saying to place it again, and counts once it's placed again.
wav(OUT + "slid.wav", [{ ...note(62, 0.3), hz: note(62).hz * 2 ** (-45 / 1200) }, note(62, 1), rest(0.4), note(62, 1), rest(2)]);
{
  const s = await open(OUT + "slid.wav");
  await nav(s.page, "Practice");
  await s.page.waitForSelector("canvas");
  await start(s.page);
  await s.page.waitForSelector(".landing-cue:not([hidden])", { timeout: 3000 }).catch(() => {});
  check("landing off the note says to lift and place it again", (await s.page.locator(".landing-cue").innerText()) === "Missed the landing: lift and place it again");
  await sleep(600);
  check("and the note waits, though it's slid into tune", (await progress(s.page)).startsWith("Note 1 of"), await progress(s.page));
  const hint = await s.page.locator("main .fingerboard-hint").textContent();
  check("the fingerboard says to place it again, not that it's right there", hint === "Lift and place it again", hint);
  await s.page.waitForFunction(() => document.querySelector(".practice-progress").textContent.startsWith("Note 2"), null, { timeout: 4000 }).catch(() => {});
  check("placed again after the bow stops, it counts", (await progress(s.page)).startsWith("Note 2"), await progress(s.page));
  await stop(s.page);
  await sleep(100);
  check("Stop clears the word", await s.page.locator(".landing-cue").isHidden());
  check("no page errors", s.problems.length === 0, s.problems.join(" | "));
  await s.close();
}

// Full D major, looped
wav(OUT + "dmajor.wav", [...D_MAJOR.flatMap((m) => [note(m, 0.5), rest(0.12)]), rest(0.5)]);
{
  const s = await open(OUT + "dmajor.wav");
  await nav(s.page, "Practice");
  await s.page.waitForSelector("canvas");
  // The recording plays a note every 0.62 s, so the lanes glide on a quicker beat, to be there before each note.
  await setBpm(s.page, 120);
  await sleep(200);
  await s.page.screenshot({ path: OUT + "practice-idle.png" });
  await start(s.page);
  const t0 = Date.now();
  const steps = [];
  let screenshotted = false;
  while (Date.now() - t0 < 25000) {
    const text = await progress(s.page);
    if (steps.at(-1) !== text) steps.push(text);
    if (!screenshotted && text.startsWith("Note 6")) { await s.page.screenshot({ path: OUT + "practice-mid.png" }); screenshotted = true; }
    if (text.startsWith("All")) break;
    await sleep(20);
  }
  const nums = steps.filter((x) => x.startsWith("Note")).map(indexOf);
  check("D major clears all 15, one step at a time", steps.at(-1) === "All 15 notes done" && nums.every((n, i) => i === 0 || n === nums[i - 1] + 1), steps.at(-1) + " | " + nums.join(","));
  const card = await s.page.locator(".lanes-panel .stats").innerText();
  check("the results show over the lanes, with nothing about landings when every note landed in tune", card.startsWith("15 notes in") && card.includes("on average") && !card.includes("Landed"), card.replaceAll("\n", " / "));
  const stats = await laneScore(s.page);
  check("See the notes puts them in the title row instead", stats.startsWith("15 notes in") && (await s.page.locator(".stats").innerText()) === "", stats);
  await s.page.waitForSelector('button:text-is("Start"):not([disabled])', { timeout: 3000 }).catch(() => {});
  check("the run ends by itself, offering Start again", (await s.page.locator('button:text-is("Start")').count()) === 1 && (await progress(s.page)) === "All 15 notes done");
  await s.page.screenshot({ path: OUT + "practice-done.png" });
  await sleep(100);
  const log = await s.page.evaluate(() => JSON.parse(localStorage.getItem("log")));
  console.log("  log:", JSON.stringify(log[0]));
  check("log entry written as it finished", log.length === 1 && log[0].passes === 1 && log[0].notesHit === 15 && log[0].slowest.length === 3);
  await begin(s.page);
  check("Start goes again", (await progress(s.page)).startsWith("Note 1 of") && (await laneScore(s.page)) === "", await progress(s.page));
  await stop(s.page);
  check("no page errors", s.problems.length === 0, s.problems.join(" | "));
  await s.close();
}

// Finishing, then stopping
wav(OUT + "ended.wav", [note(62, 3)]);
{
  const s = await open(OUT + "ended.wav");
  await s.page.evaluate(() => localStorage.setItem("pieces", JSON.stringify([{ id: "one", title: "One", source: "imported", notes: [{ pitch: "D4", string: "D", finger: "0" }] }])));
  await s.page.reload();
  await s.page.waitForSelector("nav button");
  await nav(s.page, "Practice");
  await pickPiece(s.page, "one");
  await start(s.page);
  await s.page.waitForFunction(() => document.querySelector(".practice-progress").textContent.startsWith("All"), null, { timeout: 8000 });
  await s.page.waitForSelector('button:text-is("Start"):not([disabled])');
  await start(s.page);
  await s.page.waitForSelector('button:text-is("Stop")');
  check("Start after a finished run starts a new one", (await laneScore(s.page)) === "");
  await stop(s.page);
  await sleep(150);
  check("a run stopped before anything was played isn't logged", (await s.page.evaluate(() => JSON.parse(localStorage.getItem("log")).length)) === 1);
  await s.close();
}
{
  const s = await open(OUT + "ended.wav");
  await s.page.evaluate(() => localStorage.setItem("pieces", JSON.stringify([{ id: "one", title: "One", source: "imported", notes: [{ pitch: "D4", string: "D", finger: "0" }] }])));
  await s.page.reload();
  await s.page.waitForSelector("nav button");
  await nav(s.page, "Practice");
  await pickPiece(s.page, "one");
  await start(s.page);
  await s.page.waitForFunction(() => document.querySelector(".practice-progress").textContent.startsWith("All"), null, { timeout: 5000 });
  await sleep(300);
  check("finishing clears the played note, even with the note still sounding, and the tuner is off by default", (await s.page.locator(".played-note").count()) === 0 && (await s.page.locator(".practice .needle").isHidden()));
  await s.close();
}
{
  const s = await open(OUT + "ended.wav");
  await nav(s.page, "Practice");
  await start(s.page);
  await s.page.waitForSelector('button:text-is("Stop")');
  // Long enough for the first note to land on its beat.
  await sleep(1500);
  await pickPiece(s.page, "g-major-2oct");
  await s.page.waitForSelector('button:text-is("Start"):not([disabled])');
  const log = await s.page.evaluate(() => JSON.parse(localStorage.getItem("log")));
  check("changing piece ends the session and logs it under the old piece", log.length === 1 && log[0].pieceTitle === "D (Ré) major" && (await progress(s.page)).endsWith("of 29"), JSON.stringify(log.map((entry) => entry.pieceTitle)));
  await s.close();
}

// Wrong note only, target D4, should never leave note 1
wav(OUT + "wrong.wav", [note(63, 3), note(61, 3)]);
{
  const s = await open(OUT + "wrong.wav");
  await nav(s.page, "Practice");
  await start(s.page);
  await sleep(6000);
  check("wrong notes never advance", (await progress(s.page)).startsWith("Note 1 of"), await progress(s.page));
  await s.close();
}

// The mic hears the target the whole time, which mustn't count while the reference sounds.
wav(OUT + "e4.wav", [note(64, 5)]);
{
  const s = await open(OUT + "e4.wav");
  await nav(s.page, "Practice");
  await clickLanes(s.page, 130 + 120 + 40, 2.5 * 84);
  await sleep(600);
  await s.page.click(".reference");
  await start(s.page);
  await s.page.waitForSelector('button:text-is("Stop")');
  await sleep(1500);
  const during = await progress(s.page);
  check("the target doesn't count while the reference sounds", during.startsWith("Note 2 of"), during);
  await s.page.click(".reference");
  // A hit lands on the next beat, up to a second later at 60 BPM.
  await sleep(1800);
  const after = await progress(s.page);
  check("it counts once the reference stops", after.startsWith("Note 3 of"), after);
  await s.close();
}

// The ring that shows a note filling up
wav(OUT + "c4.wav", [note(60, 6)]);
{
  const s = await open(OUT + "c4.wav");
  await s.page.evaluate(() => localStorage.setItem("settings", JSON.stringify({ holdMs: 500 })));
  await freshPractice(s.page);
  await pickPiece(s.page, "c-major-1oct");
  // The ring is blue, as what's heard is everywhere.
  const green = () => canvasHasColor(s.page, 108, 196, 255);
  check("no hold ring before playing", !(await green()));
  await start(s.page);
  await s.page.waitForSelector('button:text-is("Stop")');
  await sleep(320);
  check("the hold ring appears while the note is held", (await green()) && (await progress(s.page)).startsWith("Note 1 of"), await progress(s.page));
  await s.close();
}

// No Skip, and the reference doesn't advance
wav(OUT + "silent.wav", [rest(3)]);
{
  const s = await open(OUT + "silent.wav");
  await nav(s.page, "Practice");
  await start(s.page);
  await s.page.waitForSelector('button:text-is("Stop")');
  check("there's no Skip button", (await s.page.locator('button:text-is("Skip")').count()) === 0);
  await s.page.click(".reference");
  await sleep(200);
  check("Hear the note does not advance", (await progress(s.page)).startsWith("Note 1 of"));
  await s.page.click(".reference");
  await stop(s.page);
  await s.close();
}

// A repeated note on one long bow, via an imported piece D4 D4 E4
wav(OUT + "longbow.wav", [note(62, 4)]);
{
  const s = await open(OUT + "longbow.wav");
  await s.page.evaluate(() => localStorage.setItem("pieces", JSON.stringify([{ id: "r", title: "Repeat", source: "imported", notes: [{ pitch: "D4", string: "D", finger: "0" }, { pitch: "D4", string: "D", finger: "0" }, { pitch: "E4", string: "D", finger: "1" }] }])));
  await s.page.reload();
  await s.page.waitForSelector("nav button");
  await nav(s.page, "Library");
  await (await cardOf(s.page, "Repeat")).locator('button:text-is("Practice")').click();
  await start(s.page);
  // Past the first beat, where the first note's hit lands.
  await sleep(1800);
  const during = await progress(s.page);
  check("one long bow clears only the first repeated note", during.startsWith("Note 2 of 3"), during);
  await sleep(4500);
  const after = await progress(s.page);
  check("the loop's restart click counts as fresh bow only after a real gap", after.startsWith("Note 2 of 3") || after.startsWith("Note 3 of 3"), after);
  await s.close();
}
wav(OUT + "bowed.wav", [note(62, 1), rest(0.15), note(62, 1), rest(0.15), note(64, 1), rest(1)]);
{
  const s = await open(OUT + "bowed.wav");
  await s.page.evaluate(() => localStorage.setItem("pieces", JSON.stringify([{ id: "r", title: "Repeat", source: "imported", notes: [{ pitch: "D4", string: "D", finger: "0" }, { pitch: "D4", string: "D", finger: "0" }, { pitch: "E4", string: "D", finger: "1" }] }])));
  await s.page.reload();
  await s.page.waitForSelector("nav button");
  await nav(s.page, "Library");
  await (await cardOf(s.page, "Repeat")).locator('button:text-is("Practice")').click();
  await start(s.page);
  await sleep(8000);
  check("a fresh bow stroke clears the repeated note", (await progress(s.page)) === "All 3 notes done", await progress(s.page));
  await s.close();
}

// Play beside the title plays the piece: it turns to Stop, the notes move on with it, and Stop goes back to the first.
wav(OUT + "silence.wav", [rest(1)]);
{
  const s = await open(OUT + "silence.wav");
  await freshPractice(s.page, 120);
  const play = s.page.locator(".practice-heading button");
  await play.click();
  await sleep(300);
  check("Play turns to Stop", (await play.getAttribute("aria-label")) === "Stop");
  await s.page.waitForFunction(() => !document.querySelector(".practice-progress").textContent.startsWith("Note 1 "), null, { timeout: 4000 }).catch(() => {});
  check("the notes move on as it plays", indexOf(await progress(s.page)) > 1, await progress(s.page));
  await play.click();
  await sleep(200);
  check("Stop goes back to Play and the first note", (await play.getAttribute("aria-label")) === "Play" && (await progress(s.page)).startsWith("Note 1 of"), await progress(s.page));
  check("no page errors", s.problems.length === 0, s.problems.join(" | "));
  await s.close();
}

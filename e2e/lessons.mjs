import { wav, note } from "./wav.mjs";
import { open, nav, seed, sleep, check, followNotes, OUT, setLanguage } from "./lib.mjs";

wav(OUT + "lesson-tune.wav", [note(62, 2), note(69, 2)]);
const s = await open(OUT + "lesson-tune.wav");
const page = s.page;
const own = { language: "en", bpm: 84, countInOn: false, lastPieceId: "ode-to-joy", listenMode: "guesser", quizChoices: 4 };
await seed(page, { settings: own });
const title = () => page.locator(".lessons h1:visible").first().innerText();
const next = async () => { await page.locator(".lesson-moves button").last().click(); await sleep(400); };
const ticked = () => page.waitForFunction(() => document.querySelector(".lesson-tick")?.textContent, null, { timeout: 45000 }).then(() => true, () => false);
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("settings")));

// The lesson: six days, open on the first, and how far it is from passing
await nav(page, "Lessons"); await sleep(200);
const day = () => page.locator('.lesson-day[aria-pressed="true"] strong').innerText();
check("the lesson shows its six days, the first one's steps and its goal", (await page.locator(".lesson-day").count()) === 6 && (await day()) === "Day 1" && (await page.locator(".week-step").count()) === 6 && (await page.locator(".goal-piece").innerText()) === "Two Strings" && (await page.locator(".good-days > .done").count()) === 0);
// Every lesson, by number and by name
const number = (lesson) => page.locator(".lesson-strip .lesson-number").nth(lesson - 1);
check("a strip has every lesson, open on the first", (await page.locator(".lesson-strip .lesson-number").count()) === 39 && (await page.locator(".lesson-strip .open").innerText()) === "1");
await page.click(".all-lessons"); await sleep(300);
check("All lessons lists them by name with their piece, in five stages", (await page.locator(".lesson-line").count()) === 39 && (await page.locator(".lesson-map h2").count()) === 5 && (await page.locator(".lesson-line", { hasText: "Dotted notes" }).innerText()).includes("Ode to Joy"));
await page.locator(".lesson-line", { hasText: "Fingers 1 and 2 on D" }).click(); await sleep(400);
check("a line opens its lesson, with its piece to pass", (await page.locator(".screen-tabs button").first().innerText()) === "Lesson 3" && (await page.locator(".goal-piece").innerText()) === "Mary Had a Little Lamb");
await page.locator(".week-step", { hasText: "See what's new" }).click(); await sleep(400);
check("new notes show on the staff and the fingerboard, with what to do about them", (await page.locator(".see-note").count()) === 2 && (await page.locator(".see-card .fingerboard").isVisible()) && (await page.locator(".lesson-tip").innerText()).includes("first tape"));
await next();
check("then they're held slowly, with only those notes", (await title()) === "Slow and held" && (await page.locator(".lesson-tool .vf-stavenote").count()) === 4);
await page.click(".lesson-week"); await sleep(400);
await page.locator(".lesson-day").nth(2).click();
await page.locator(".week-step", { hasText: "Find it by ear" }).click(); await sleep(400);
check("by ear, nothing on the staff names the note", (await title()) === "Find it by ear" && (await page.locator(".lesson-tool .staff .vf-stavenote").count()) === 1 && (await page.locator(".lesson-tool .staff").locator(".vf-stavenote:visible, svg > text:visible").filter({ hasNotText: /^\W$/ }).count()) === 0);
await page.click(".lesson-week"); await sleep(400);
await number(1).click(); await sleep(400);

// Next goes through the steps in the same tab
await page.click(".day-head .start-button"); await sleep(400);
check("Start opens the first step, a how-to card, done once it's open", (await title()) === "Hold the violin" && (await page.locator(".how-points li").count()) === 3 && (await ticked()));
await next();
check("Next brings in the tuner, which ticks each string in tune", (await title()) === "Tune D and A" && (await ticked()) && (await page.locator(".tune-string.tuned").count()) === 2);
await page.click(".lesson-week"); await sleep(400);
check("the lesson's link goes back to the steps, from any of them, with the ticks", (await page.locator(".week-step.done").count()) === 2);

// The last step's Finish ends the day, and the next one is tomorrow's
await page.locator(".week-step", { hasText: "See D and A" }).click(); await sleep(400);
check("the reading step shows both notes, each to hear", (await page.locator(".see-note").count()) === 2 && (await page.locator(".see-card .vf-stavenote").count()) === 2 && (await ticked()));
await next();
check("Finish ends the day, and day 2 is next", (await day()) === "Day 2" && (await page.locator(".day-head .week-hint").innerText()).includes("Day 2 is for tomorrow") && (await page.locator(".day-head button").innerText()) === "Start it today");

// A piece, with only what the step needs, at the lesson's tempo and not the player's
await page.locator(".lesson-day").nth(3).click();
await page.locator(".week-step", { hasText: "Two Strings" }).click(); await sleep(400);
check("Practice comes without its menu or settings", !(await page.locator(".lesson-tool .panel-head").isVisible()) && !(await page.locator(".lesson-tool .piece-select").isVisible()));
check("the lesson's BPM shows, and the player's is what's saved", (await page.locator(".metronome-button").innerText()).includes("60") && (await saved()).bpm === 84);
await followNotes(page, { midis: [62, 62, 62, 69, 69, 69, 62, 62, 69, 69, 62, 69, 69, 69, 62, 62, 62, 69, 69, 62, 62, 62] });
await page.click(".lesson-tool .start-button");
check("played to the end, it's ticked", await ticked());
await next();

// The mini test: only the lesson's notes, and ticked only when it's passed. D sits lower on the staff than A.
const answer = () => page.evaluate(() => { const note = document.querySelector(".quiz .vf-notehead").getBoundingClientRect(); return note.y + note.height / 2 > document.querySelector(".quiz .vf-stave").getBoundingClientRect().bottom - 4 ? "D" : "A"; });
for (let index = 0; index < 10; index++) {
  const names = await page.locator(".quiz-answer span").allInnerTexts();
  if (index === 0) check("the test asks only for D and A", names.toSorted().join() === "A,D", names.join());
  await page.locator(`.quiz-answer[value="${await answer()}"]`).click(); await sleep(1300);
}
await page.locator("dialog button", { hasText: "Close" }).click();
check("ten right passes it", await ticked());
await next();
check("Finish goes back to the lesson, one day nearer", (await page.locator(".good-days > .done").count()) === 1 && /Score \d+%/.test(await page.locator(".lesson-day").nth(3).innerText()), await page.locator(".good-days").innerText());

// The bow hold's video: it plays by itself, and a point pressed plays its part and waits there.
await page.locator(".lesson-day").first().click();
await page.locator(".week-step", { hasText: "Hold the bow" }).click(); await sleep(600);
const film = () => page.locator(".film video").evaluate((video) => ({ at: video.currentTime, paused: video.paused }));
check("the bow hold plays by itself, with five points", !(await film()).paused && (await page.locator(".film .how-points button").count()) === 5, JSON.stringify(await film()));
await page.locator(".film .how-points button").nth(2).click(); await sleep(2800);
check("a point plays its part, then waits there", (await film()).paused && (await film()).at < 6.6 && (await page.locator('.film button[aria-current="step"]').innerText()).startsWith("First finger"), JSON.stringify(await film()));
await page.locator(".lesson-week").click(); await sleep(400);

// Leaving partway comes back to the same step, with the player's own settings everywhere else
await page.locator(".week-step", { hasText: "Long bows" }).click(); await sleep(400);
await page.locator(".lesson-week").click(); await sleep(400);
await page.locator(".screen-tabs button", { hasText: "Free quiz" }).click(); await sleep(400);
check("Free quiz has the player's settings", (await page.locator(".quiz-answer").count()) === 4 && (await page.locator(".metronome-button").innerText()).includes("84"));
await page.locator(".screen-tabs button", { hasText: "Lesson 1" }).click(); await sleep(400);
await page.locator(".week-step", { hasText: "Long bows" }).click(); await sleep(400);
await nav(page, "Library"); await sleep(300);
await nav(page, "Lessons"); await sleep(400);
check("Lessons comes back to the step left", (await title()) === "Long bows");
const settings = await saved();
check("nothing of the lesson's is saved over the player's", Object.entries(own).every(([key, value]) => settings[key] === value) && !("lessonNotes" in settings), JSON.stringify(settings));

await page.setViewportSize({ width: 400, height: 860 }); await sleep(300);
check("fits a phone", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
await setLanguage(page, "PT"); await sleep(400);
check("pt: translated", (await title()) === "Arcadas longas", await title());

await setLanguage(page, "EN"); await sleep(300);
// Finished: what it taught is planned for the next 7 days alone
const date = (offset) => { const at = new Date(); at.setDate(at.getDate() + offset); return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`; };
const good = (offset) => ({ id: `g${offset}`, startedAt: new Date(Date.now() + offset * 864e5).toISOString(), pieceId: "lesson-two-strings", pieceTitle: "Two Strings", minutes: 3, passes: 1, notesHit: 22, notesSkipped: 0, averageCents: 5, averagePassSeconds: 30, slowest: [], score: 95, bpm: 60 });
await seed(page, { settings: { ...own, lessonDays: { 1.1: date(-5), 1.2: date(-4), 1.3: date(-3), 1.6: date(-1) } }, log: [good(-3), good(-2)] });
await nav(page, "Lessons"); await sleep(300);
check("once the first is finished, it opens on the second", (await page.locator(".screen-tabs button").first().innerText()) === "Lesson 2");
await number(1).click(); await sleep(400);
check("a finished lesson goes on to the next", (await page.locator(".lesson-name button").innerText()) === "Go to lesson 2");
check("both good days show their score", (await page.locator(".good-days > .done strong").allInnerTexts()).join() === "95%,95%" && (await page.locator(".day-head button").innerText()) === "Go again");
const tomorrow = (new Date(`${date(1)}T12:00`).getDay() + 6) % 7;
await page.locator(".keep-going .weekdays button").nth(tomorrow).click();
await page.locator(".keep-going .ghost-button").click(); await sleep(200);
const { dayChanges, routines } = await saved();
check("a finished lesson plans its week, on the days picked, leaving the routine alone", Object.keys(dayChanges).toSorted().join() === [2, 3, 4, 5, 6, 7].map(date).join() && dayChanges[date(2)].added.map((piece) => piece.step).join() === "longBowsDA,twoStrings,readDA" && !routines?.length, JSON.stringify(dayChanges));

// Free play: a song to pick from what's been taught, no harder, with something of the player's own last
await page.locator(".lesson-day").nth(5).click();
await page.locator(".week-step", { hasText: /song|música/ }).last().click(); await sleep(400);
const songs = await page.locator(".choice .week-name").allInnerTexts();
check("free play has songs on D and A to pick from, then making something up", ["Two Strings", "Echo", "Rocking Boat"].every((song) => songs.includes(song)) && songs.at(-1) === "Make something up", songs.join());
await page.locator(".choice", { hasText: "Echo" }).click(); await sleep(500);
check("the song picked opens ready to play, named over it", (await page.locator(".choose-bar strong").innerText()) === "Echo" && (await page.locator(".lesson-tool .practice .start-button").isVisible()));
await page.locator(".choose-bar button").click(); await sleep(400);
check("Pick another goes back to the songs", (await page.locator(".choice").count()) === songs.length);
await page.locator(".choice").last().click(); await sleep(400);
check("making something up opens free play", await page.locator('.listen[data-mode="free"]').isVisible());
check("no errors", s.problems.length === 0, s.problems.join(" | "));
await s.close();

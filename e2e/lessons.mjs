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

// The week: its steps, none done yet, and how far it is from moving on
await nav(page, "Lessons"); await sleep(200);
check("the week shows its steps and its goal", (await page.locator(".week-step").count()) === 7 && (await page.locator(".week-days").innerText()) === "0 of 2 days");

// Next goes through the steps in the same tab
await page.click(".week-card .start-button"); await sleep(400);
check("Start opens the first step, a how-to card, done once it's open", (await title()) === "Hold the violin" && (await page.locator(".how-points li").count()) === 3 && (await ticked()));
await next();
check("Next brings in the tuner, which ticks each string in tune", (await title()) === "Tune D and A" && (await ticked()) && (await page.locator(".tune-string.tuned").count()) === 2);
await page.click(".lesson-week"); await sleep(400);
check("the week's link goes back to the steps, from any of them, with the ticks", (await page.locator(".week-step.done").count()) === 2);

// A piece, with only what the step needs, at the lesson's tempo and not the player's
await page.locator(".week-step", { hasText: "Two Strings" }).click(); await sleep(400);
check("Practice comes without its menu or settings", !(await page.locator(".lesson-tool .dock").isVisible()) && !(await page.locator(".lesson-tool .piece-select").isVisible()));
check("the lesson's BPM shows, and the player's is what's saved", (await page.locator(".metronome-button").innerText()).includes("60") && (await saved()).bpm === 84);
await followNotes(page, { midis: [62, 62, 62, 69, 69, 69, 62, 62, 69, 69, 62, 69, 69, 69, 62, 62, 62, 69, 69, 62, 62, 62] });
await page.click(".lesson-tool .start-button");
check("played to the end, it's ticked", await ticked());
await next();

// Quiz, with only the lesson's notes
for (let index = 0; index < 10; index++) {
  const names = await page.locator(".quiz-answer span").allInnerTexts();
  if (index === 0) check("Quiz asks only for D and A", names.toSorted().join() === "A,D", names.join());
  await page.locator(".quiz-answer").first().click(); await sleep(2600);
}
await page.locator("dialog button", { hasText: "Close" }).click();
check("a game played ticks it", await ticked());
await next();
check("Finish goes back to the week, one day nearer", (await page.locator(".week-days").innerText()) === "1 of 2 days", await page.locator(".week-days").innerText());

// The bow hold's video: it plays by itself, and a point pressed plays its part and waits there.
await page.locator(".week-step", { hasText: "Hold the bow" }).click(); await sleep(600);
const film = () => page.locator(".film video").evaluate((video) => ({ at: video.currentTime, paused: video.paused }));
check("the bow hold plays by itself, with five points", !(await film()).paused && (await page.locator(".film .how-points button").count()) === 5, JSON.stringify(await film()));
await page.locator(".film .how-points button").nth(2).click(); await sleep(2800);
check("a point plays its part, then waits there", (await film()).paused && (await film()).at < 6.6 && (await page.locator('.film button[aria-current="step"]').innerText()).startsWith("First finger"), JSON.stringify(await film()));
await page.locator(".lesson-week").click(); await sleep(400);

// Leaving partway comes back to the same step, with the player's own settings everywhere else
await page.locator(".week-step", { hasText: "Long bows" }).click(); await sleep(400);
await nav(page, "Quiz"); await sleep(300);
check("Quiz on its own has the player's settings", (await page.locator(".quiz-answer").count()) === 4 && (await page.locator(".metronome-button").innerText()).includes("84"));
await nav(page, "Lessons"); await sleep(400);
check("Lessons comes back to the step left", (await title()) === "Long bows");
const settings = await saved();
check("nothing of the lesson's is saved over the player's", Object.entries(own).every(([key, value]) => settings[key] === value) && !("lessonNotes" in settings), JSON.stringify(settings));

await page.setViewportSize({ width: 400, height: 860 }); await sleep(300);
check("fits a phone", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
await setLanguage(page, "PT"); await sleep(400);
check("pt: translated", (await title()) === "Arcadas longas", await title());
check("no errors", s.problems.length === 0, s.problems.join(" | "));
await s.close();

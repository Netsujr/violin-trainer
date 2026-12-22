// Portuguese across the app, including what only appears with data in it.
import { wav, note } from "./wav.mjs";
import { open, nav, start, stop, sleep, check, seed, heard, OUT, setLanguage } from "./lib.mjs";

wav(OUT + "l-a4.wav", [note(69, 4)]);
const today = new Date().toISOString();
const log = [{ id: "a", startedAt: today, pieceId: "d-major-1oct", pieceTitle: "D major", minutes: 3.2, passes: 2, notesHit: 30, notesSkipped: 1, averageCents: 12, averagePassSeconds: 21, slowest: [{ pitch: "F#4", seconds: 2.1 }] }, { id: "b", startedAt: today, pieceId: "free-play", pieceTitle: "Free play", minutes: 1, passes: 0, notesHit: 0, notesSkipped: 0, averageCents: null, averagePassSeconds: null, slowest: [] }];
const ENGLISH = /\b(the|string|strings|finger|fingers|notes?|pass|passes|hit|skipped|slowest|sessions?|week|planned|trends|storage|used|download|delete|recording|save|title|add|target|day|major|minor|octaves?|below|above|first|position|likely|listening|press|play|again|reference|skip|record|start|stop|settings|options|tolerance|hold|time|sensitivity|practice|library|listen|pattern|metronome|free)\b/i;
const everyText = (page) => page.evaluate(() => [document.body.innerText, ...[...document.querySelectorAll("[placeholder],[title],[aria-label]")].flatMap((element) => [element.getAttribute("placeholder"), element.getAttribute("title"), element.getAttribute("aria-label")])].filter(Boolean).join(" \n "));

const s = await open(OUT + "l-a4.wav");
const page = s.page;
await seed(page, { log, settings: { targetDays: { "d-major-1oct": 0 }, staffOpen: true } });
await setLanguage(page, "PT");
await sleep(250);

check("pt: the page says so", (await page.evaluate(() => document.documentElement.lang)) === "pt-BR");
check("pt: the title is translated", (await page.title()) === "Treinador de Notas para Violino");
check("pt: the choice is saved", await page.evaluate(() => JSON.parse(localStorage.getItem("settings")).language === "pt"));
// Each screen in the menu, then Settings at the bottom of the sidebar.
for (const [index, name] of ["Ouvir", "Praticar", "Orquestra", "Biblioteca", "Calendário", "Quiz", "Aulas", "Configurações"].entries()) {
  await (index < 7 ? page.locator("header > nav > button").nth(index) : page.locator("header .set-row nav button")).click();
  await sleep(250);
  const text = await everyText(page);
  const found = text.match(ENGLISH);
  check(`pt: ${name} has no English left`, !found, found ? `"${found[0]}" in ${text.slice(Math.max(0, found.index - 40), found.index + 40).replaceAll("\n", " ")}` : "");
}

await page.locator("header > nav > button").nth(4).click();
await sleep(200);
// The chart button by the day's total opens the day's pieces, with their runs.
await page.click(".day-progress-button"); await page.locator("dialog.day-progress[open]").waitFor();
const dayText = await everyText(page);
const leftover = dayText.match(ENGLISH);
check("pt: the day's progress has no English left", !leftover, leftover ? `"${leftover[0]}" in ${dayText.slice(Math.max(0, leftover.index - 40), leftover.index + 40).replaceAll("\n", " ")}` : "");
const logText = await page.locator("body").innerText();
await page.keyboard.press("Escape"); await sleep(300);
check("pt: log titles and numbers are translated", logText.includes("Ré maior") && logText.includes("Prática livre") && logText.includes("3,2 min") && logText.includes("2 passadas"), logText.slice(0, 80).replaceAll("\n", " "));
check("pt: saved logs keep the English title", await page.evaluate(() => JSON.parse(localStorage.getItem("log"))[0].pieceTitle === "D major"));

await page.locator("header > nav > button").nth(1).click();
await sleep(250);
const staffLabels = await page.locator(".staff > svg > text").evaluateAll((texts) => texts.map((text) => text.textContent).join(" "));
check("pt: the staff labels use Portuguese names", staffLabels.includes("Fá♯") && staffLabels.includes("Dó♯"), staffLabels.slice(0, 50));
await page.locator('.dock [aria-label="Padrão"] button').nth(1).click();
await sleep(100);

await page.locator("header > nav > button").nth(0).click();
await sleep(150);
// Free play listens on its own; long enough to count as playing.
await sleep(5500);
const shown = await heard(page);
check("pt: Listen names the note on the staff", shown === "0 Lá A", shown);
const hertz = await page.locator("main > section").innerText();
check("pt: a decimal comma", /\d+,\d Hz/.test(hertz));
await setLanguage(page, "EN");
await sleep(500);
check("en: back to English", (await page.locator("nav button").first().innerText()) === "Listen");
const logged = await page.evaluate(() => JSON.parse(localStorage.getItem("log")).at(-1));
check("switching language logs the playing so far", logged.pieceId === "free-play" && logged.minutes > 0, JSON.stringify(logged).slice(0, 80));
check("no page errors", s.problems.length === 0, s.problems.join(" | "));
await s.close();

{
  const pt = await open(OUT + "l-a4.wav", undefined, { locale: "pt-BR" });
  check("a Portuguese browser starts in Portuguese", (await pt.page.locator("nav button").first().innerText()) === "Ouvir");
  await pt.close();
}
{
  const en = await open(OUT + "l-a4.wav", undefined, { locale: "en-GB" });
  check("other browsers start in English", (await en.page.locator("nav button").first().innerText()) === "Listen");
  await en.close();
}

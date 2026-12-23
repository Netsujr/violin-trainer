// The Calendar: this week or the month, the routine, a day's plan from it with its targets and changes for just that
// day, and what was practised.
import { wav, rest } from "./wav.mjs";
import { open, nav, sleep, check, seed, OUT, setLanguage, auditCheck } from "./lib.mjs";

wav(OUT + "calendar-silent.wav", [rest(2)]);
const key = (offset) => {
  const day = new Date();
  day.setDate(day.getDate() + offset);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
};
const at = (hour) => {
  const time = new Date();
  time.setHours(hour, 0, 0, 0);
  return time.toISOString();
};
const run = (id, pieceId, pieceTitle, hour, minutes, extra = {}) => ({ id, startedAt: at(hour), pieceId, pieceTitle, minutes, passes: 1, notesHit: 30, notesSkipped: 0, averageCents: 9, averagePassSeconds: 40, slowest: [], ...extra });

const s = await open(OUT + "calendar-silent.wav");
const { page } = s;
const everyDay = [true, true, true, true, true, true, true];
const routine = [{ pieceId: "d-major-1oct", minutes: 10, days: everyDay }, { pieceId: "hills-and-dales", minutes: 20, days: everyDay }, { pieceId: "twinkle-twinkle", days: everyDay }];
await seed(page, {
  settings: { favorites: ["hills-and-dales"], routines: [{ from: key(-30), items: routine }], dayChanges: {} },
  log: [run("a", "d-major-1oct", "D major", 9, 10), run("b", "hills-and-dales", "Hills and Dales", 10, 6, { passes: 0, notesHit: 40, notesSkipped: 10, score: 80 }), run("c", "hills-and-dales", "Hills and Dales", 11, 4, { passes: 0, notesHit: 20, notesSkipped: 30, score: 40 })],
});
await nav(page, "Calendar"); await sleep(300);
const DAY = ".day-details:not(.routine-panel)", ROUTINE = ".routine-panel";
const cell = (name, where = DAY) => page.locator(`${where} .plan-item`, { hasText: name });
// A planned piece's minutes against its target, and how far its bar has filled.
const minutesDone = (name) => cell(name).locator(".plan-played").innerText();
const target = (name, where) => cell(name, where).locator(".plan-target, .plan-stepper span").innerText();
const progress = (name) => cell(name).locator(".plan-bar > span").evaluate((fill) => fill.style.width);
const toolsShown = () => page.locator(".day-details:not(.routine-panel) .plan-add").evaluate((row) => [...row.children].filter((child) => child.offsetParent).map((child) => child.ariaLabel || child.textContent).join());
const dayTile = (offset) => page.locator(".calendar-day:not(.other-month)").filter({ has: page.locator(".calendar-date", { hasText: new RegExp(`^${new Date(Date.now() + offset * 864e5).getDate()}$`) }) }).first();
const pickDay = (offset) => dayTile(offset).click();
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("settings")));
// Opens a piece's minutes, presses − or + so many times, and locks them.
const setTime = async (name, where, button, times = 1) => { await cell(name, where).locator(".plan-target").click(); for (let tap = 0; tap < times; tap++) { await cell(name, where).locator(`.time-${button}`).click(); await sleep(80); } await cell(name, where).locator(".time-set").click(); await sleep(100); };
const addPiece = async (id, where, on = page) => { await on.locator(`${where} .plan-add .piece-select`).click(); await on.locator(`${where} .plan-add .piece-menu button[value='${id}']`).first().evaluate((item) => item.click()); await sleep(150); };

// This week, and today
check("opens on this week, with today's minutes on its tile", (await page.locator(".calendar-month").innerText()) === "This week" && (await page.locator(".calendar-day").count()) === 7 && (await page.locator(".calendar-day.today .calendar-minutes").innerText()) === "20 min");
check("with the routine first, and today beside it", (await page.locator(".calendar-body > .day-details").evaluateAll((panels) => panels.map((panel) => panel.classList.contains("routine-panel")))).join() === "true,false");
const blocks = await page.locator(".calendar-day.today .plan-blocks i").evaluateAll((items) => items.map((item) => item.className || "empty"));
check("and its plan from the routine as a block a piece: one done, one halfway, one not started", blocks.join() === "full,half,empty", blocks.join());
const order = await page.evaluate(() => { const day = document.querySelector(".day-details:not(.routine-panel)"), [date, plan, total] = [".day-title", ".day-plan", ".day-total"].map((selector) => day.querySelector(selector)); return Boolean(date.compareDocumentPosition(plan) & 4 && plan.compareDocumentPosition(total) & 4); });
check("the day reads: its date, the plan, then what was practised", order);
check("with how much of its plan is done", (await page.locator(`${DAY} .day-summary`).innerText()) === "1 of 3 planned done");
check("and its minutes done are under its name", (await minutesDone("Hills and Dales")) === "10 min done" && (await cell("Twinkle").locator(".plan-played").count()) === 0);
check("the plan has only + over it until the day's changed", (await toolsShown()) === "Add a piece or exercise to this day only", await toolsShown());

// Targets and progress
check("each planned piece shows its target, done or not", (await target("D (Ré) major")) === "10 min" && (await target("Hills and Dales")) === "20 min" && (await target("Twinkle")) === "Any time", `${await target("D (Ré) major")} | ${await target("Hills and Dales")}`);
check("its bar fills to match", (await progress("D (Ré) major")) === "100%" && (await progress("Hills and Dales")) === "50%" && (await progress("Twinkle")) === "0%", `${await progress("D (Ré) major")} ${await progress("Hills and Dales")} ${await progress("Twinkle")}`);
check("the plan adds up its targets", (await page.locator(".plan-total").innerText()) === "20 of 30 min");

// Changing just today
await cell("Twinkle").locator(".plan-remove").click(); await sleep(150);
check("✕ skips a routine piece on the day: struck through, with Put back", (await cell("Twinkle").locator(".plan-target").innerText()) === "Skipped" && (await cell("Twinkle").locator('button:text-is("Put back")').count()) === 1);
check("the day's tile shows it was changed, and Reset is offered", (await page.locator(".calendar-day.today.changed").count()) === 1 && (await toolsShown()) === "Reset,Add a piece or exercise to this day only", await toolsShown());
check("the routine itself is left as it was", (await saved()).routines.length === 1 && (await saved()).dayChanges[key(0)].skipped.join() === "twinkle-twinkle");
await cell("Twinkle").locator('button:text-is("Put back")').click(); await sleep(150);
check("Put back undoes it, and a day with no changes left isn't marked", (await cell("Twinkle").locator(".plan-remove").count()) === 1 && (await page.locator(".calendar-day.today.changed").count()) === 0 && (await saved()).dayChanges[key(0)] === undefined);
await page.locator(".day-details:not(.routine-panel) .plan-add .piece-select").click();
const offered = await page.locator(".day-details:not(.routine-panel) .plan-add .piece-menu button[value]").evaluateAll((items) => items.map((item) => item.value));
check("the add menu leaves out the pieces already planned", !offered.includes("hills-and-dales") && !offered.includes("twinkle-twinkle") && offered.includes("ode-to-joy"), offered.join());
await page.locator(".day-details:not(.routine-panel) .plan-add .piece-menu button[value='ode-to-joy']").first().evaluate((item) => item.click()); await sleep(150);
check("picking one adds it for this day only, at 10 minutes", (await cell("Ode to Joy").innerText()).includes("this day only") && (await target("Ode to Joy")) === "10 min");
await cell("Ode to Joy").locator(".plan-target").click(); await sleep(100);
check("its time opens to −, + and ✓, with ✕ out of the way", (await cell("Ode to Joy").locator(".plan-stepper button").allInnerTexts()).join("") === "−+✓" && (await cell("Ode to Joy").locator(".plan-remove").isHidden()));
await cell("Ode to Joy").locator(".time-set").click(); await sleep(100);
check("✓ locks it", (await page.locator(".plan-stepper").count()) === 0);
await cell("Ode to Joy").locator(".plan-target").click(); await sleep(100);
await page.keyboard.press("Escape"); await sleep(100);
check("and so does Escape", (await page.locator(".plan-stepper").count()) === 0);
await setTime("Ode to Joy", DAY, "more");
check("+ steps its minutes up by five", (await target("Ode to Joy")) === "15 min" && (await saved()).lastTargets["ode-to-joy"] === 15);
await setTime("Ode to Joy", DAY, "less", 3);
check("− steps down to any time", (await target("Ode to Joy")) === "Any time");
await setTime("Hills and Dales", DAY, "more", 2);
check("a routine piece's time is changed for the day alone, in its place, with its usual time under it", (await target("Hills and Dales")) === "30 min" && (await target("Hills and Dales", ROUTINE)) === "20 min" && (await page.locator(`${DAY} .plan-name`).nth(1).innerText()).includes("usually 20 min"));
await page.locator('.day-details:not(.routine-panel) button:text-is("Reset")').click(); await page.locator("dialog[open]").waitFor();
check("Reset asks first", (await page.locator("dialog[open]").innerText()).includes("Undo this day's changes"));
await page.locator("dialog[open]").getByRole("button", { name: "Reset", exact: true }).click(); await sleep(150);
check("and then the day follows the routine again", (await cell("Ode to Joy").count()) === 0 && (await page.locator(".day-details:not(.routine-panel) .plan-item").count()) === 3);

// What was practised: each piece's minutes, and the chart button by the day's total opening how the day's pieces are coming along.
check("planned pieces aren't listed again under the plan", (await page.locator(".day-piece").count()) === 0 && (await page.locator(".day-total").innerText()).includes("20 min"));
await page.click('.day-total button[aria-label="Progress"]'); await page.locator("dialog.day-progress[open]").waitFor();
const dialog = page.locator("dialog.day-progress[open]");
const cards = await dialog.locator(".progress-piece header strong").allInnerTexts();
check("it opens a card for each piece practised that day, in the dialog", cards.join() === "D (Ré) major,Hills and Dales", cards.join());
check("with the planned piece never practised named at the end", (await dialog.locator(".progress-not-yet").innerText()).includes("Twinkle"));
const hillsCard = dialog.locator(".progress-piece", { hasText: "Hills and Dales" });
const hills = (await hillsCard.locator(".day-runs li .info-chip").allInnerTexts()).join(" · ");
check("a piece's runs that day are summed into one line of chips", hills.startsWith("2 runs, 10.0 min · Score: 60% · 60 hit, 40 missed"), hills);
check("with its score over time", (await hillsCard.locator(".progress-chart figcaption").first().innerText()) === "Score");
await page.keyboard.press("Escape"); await sleep(300);
check("Esc closes it", (await page.locator("dialog.day-progress").count()) === 0);

// Month, in the week's place
await page.locator('.title-tools button:text-is("Month")').click(); await sleep(150);
check("Month shows the whole month, pressed", (await page.locator(".calendar-day").count()) >= 28 && (await page.locator('.title-tools button:text-is("Month")').getAttribute("aria-pressed")) === "true" && (await page.locator(".calendar-month").innerText()) !== "This week");

// The routine
check("the routine has a row a piece, with its minutes and its days", (await page.locator(".routine-item").count()) === 3 && (await page.locator(".routine-item", { hasText: "Hills" }).locator(".weekdays button[aria-pressed=true]").count()) === 7);
await setTime("Twinkle", ROUTINE, "more");
check("its time is set the same way", (await target("Twinkle", ROUTINE)) === "5 min");
const tomorrow = (new Date(Date.now() + 864e5).getDay() + 6) % 7;
await page.locator(".routine-item", { hasText: "Hills" }).locator(".weekdays button").nth(tomorrow).click(); await sleep(150);
check("leaving out a weekday takes the piece off that day", (await dayTile(1).locator(".calendar-target").innerText()) === "15 min");
const routines = (await saved()).routines;
check("changes count from today, the days before keep the routine they had", routines.length === 2 && routines[1].from === key(0) && routines[0].items[2].minutes === undefined, JSON.stringify(routines.map((routine) => routine.from)));
await addPiece("ode-to-joy", ROUTINE);
check("+ adds a piece to the routine, every day", (await page.locator(".routine-item").count()) === 4 && (await page.locator(".routine-item", { hasText: "Ode to Joy" }).locator(".weekdays button[aria-pressed=true]").count()) === 7);
await cell("D (Ré) major", ROUTINE).locator(".plan-remove").click(); await sleep(150);
check("✕ takes a piece out, struck through with Put back", (await page.locator(".routine-item").count()) === 3 && (await cell("D (Ré) major", ROUTINE).locator(".plan-target").innerText()) === "Taken out");
await cell("D (Ré) major", ROUTINE).getByRole("button", { name: "Put back" }).click(); await sleep(150);
check("Put back brings it back where it was, with its minutes", (await page.locator(".routine-item").first().innerText()).startsWith("D (Ré) major") && (await target("D (Ré) major", ROUTINE)) === "10 min");
await cell("Ode to Joy", ROUTINE).locator(".plan-remove").click(); await sleep(150);
await pickDay(1); await sleep(150);
check("a coming day has only its plan, with no bars or total done", (await page.locator(`${DAY} .plan-bar, ${DAY} .day-total, ${DAY} .day-summary`).count()) === 0 && (await dayTile(1).locator(".calendar-target").innerText()).endsWith("min"));
check("tomorrow's plan leaves out the piece taken off its weekday", (await page.locator(`${DAY} .plan-item`).count()) === 2);

// Past days
await pickDay(-1); await sleep(150);
check("a past day can't be changed", (await page.locator(".day-details:not(.routine-panel) .plan-add .piece-select").count()) === 0 && (await page.locator(".day-details:not(.routine-panel) .plan-remove").count()) === 0 && (await page.locator(".day-details:not(.routine-panel) .plan-item").count()) === 3);

// Today's names open their piece
await page.locator('.title-tools button:text-is("Today")').click(); await sleep(150);
await cell("Hills and Dales").getByRole("button", { name: "Practice Hills and Dales" }).click(); await sleep(300);
check("a piece's name in today's plan opens it", (await page.locator(".practice-title h1").innerText()) === "Hills and Dales");

// Today's plan, on every screen
await nav(page, "Practice"); await sleep(300);
// In the top bar: the piece to play next, over one bar for the day, in one button that opens the whole day.
const planTop = () => page.locator(".plan-now .plan-top").innerText().then((text) => text.replaceAll("\n", " "));
const parts = () => page.locator(".plan-part > span").evaluateAll((fills) => fills.map((fill) => fill.style.width).join());
const rows = () => page.locator(".plan-list .plan-row").evaluateAll((items) => items.map((item) => `${item.querySelector(".plan-name").textContent} ${item.querySelector(".plan-minutes").textContent}${item.ariaPressed === "true" ? "*" : ""}`).join(" | "));
check("today's plan says what's next, the first piece being done", (await planTop()) === "Next Hills and Dales 10/20 min", await planTop());
check("its bar has a part for each piece, filled as far as it's got", (await parts()) === "100%,50%,0%", await parts());
await page.click(".plan-now"); await sleep(100);
check("pressing it shows the whole day, with what's next and how many pieces are done", (await page.locator(".plan-title").innerText()).includes("1 of 3 done") && (await page.locator(".plan-row:has(.plan-when) .plan-name").innerText()) === "Hills and Dales" && (await rows()) === "D (Ré) major Done | Hills and Dales 10/20 min | Twinkle Twinkle Little Star 5 min", await rows());
await page.locator(".plan-list .plan-row", { hasText: "Hills and Dales" }).click(); await sleep(300);
check("pressing a piece opens it, closes the list, and it says Now", (await page.locator(".practice-title h1").innerText()) === "Hills and Dales" && (await planTop()) === "Now Hills and Dales 10/20 min" && (await page.locator(".plan-list").isHidden()) && (await rows()).includes("Hills and Dales 10/20 min*"), await planTop());
await nav(page, "Library"); await sleep(200);
check("on other screens nothing's marked, and it says Next", !(await rows()).includes("*") && (await planTop()).startsWith("Next"), await rows());
await nav(page, "Practice"); await sleep(300);
await page.click('button[aria-label="Fullscreen"]'); await sleep(200);
check("fullscreen leaves it out", await page.locator(".today-plan").isHidden());
await page.click('button[aria-label="Exit fullscreen"]'); await sleep(200);
await nav(page, "Calendar"); await sleep(250);

check("the bar leaves Record out, with nothing here to record", await page.locator('header button[aria-label="Record"]').isHidden());

// On a phone: the days, then the day picked, then the routine
await page.setViewportSize({ width: 390, height: 844 }); await sleep(250);
const tops = await page.evaluate(() => [".calendar-grid", ".day-details:not(.routine-panel)", ".routine-panel"].map((part) => Math.round(document.querySelector(part).getBoundingClientRect().top)));
check("on a phone the day picked is right under the days, over the routine", tops[0] < tops[1] && tops[1] < tops[2], tops.join());
await auditCheck(page, "the Calendar on a phone");
await page.setViewportSize({ width: 1100, height: 950 }); await sleep(250);

await setLanguage(page, "PT");
await page.locator("header > nav > button").nth(4).click(); await sleep(250);
check("pt: translated", (await page.locator(".plan-total").innerText()) === "20 de 35 min" && (await page.locator('button:text-is("Mês")').count()) === 1 && (await page.locator('.title-tools button:text-is("Hoje")').count()) === 1);
check("no page errors", s.problems.length === 0, s.problems.join(" | "));
await s.close();

// Plans saved for each date, from before the routine: today's becomes the routine, every day, and a later day planned
// differently keeps its plan, as that day's changes.
{
  const s = await open(OUT + "calendar-silent.wav");
  const { page } = s;
  await seed(page, { settings: { plan: { [key(-1)]: ["a-major-1oct"], [key(0)]: ["d-major-1oct", "twinkle-twinkle"], [key(2)]: ["ode-to-joy"] }, planTargets: { [key(0)]: { "d-major-1oct": 10 } } } });
  await nav(page, "Calendar"); await sleep(300);
  await page.locator('.title-tools button:text-is("Month")').click(); await sleep(150);
  const day = (offset) => page.locator(".calendar-day:not(.other-month)").filter({ has: page.locator(".calendar-date", { hasText: new RegExp(`^${new Date(Date.now() + offset * 864e5).getDate()}$`) }) }).first();
  const planned = () => page.locator(".day-details:not(.routine-panel) .plan-item:not(.skipped) .plan-name").allInnerTexts();
  check("today's plan becomes the routine", (await planned()).join().startsWith("D (Ré) major") && (await day(1).locator(".calendar-target").innerText()) === "10 min");
  await day(2).click(); await sleep(150);
  check("a later day planned differently keeps its plan, marked as changed", (await planned()).join().includes("Ode to Joy") && (await day(2).getAttribute("class")).includes("changed"));
  await day(-1).click(); await sleep(150);
  check("and a past day keeps its plan", (await planned()).join() === "A (Lá) major");
  // Today, from another month: back to this month, with today picked.
  await page.locator('button[aria-label="Next month"]').click(); await page.locator('button[aria-label="Next month"]').click(); await sleep(100);
  await page.locator('.title-tools button:text-is("Today")').click(); await sleep(150);
  check("Today goes back to this month, with today picked", (await page.locator(".calendar-day.today.selected").count()) === 1);
  check("no page errors", s.problems.length === 0, s.problems.join(" | "));
  await s.close();
}

// The day's progress has a card only for pieces still in the Library practised that day, nothing at the end when nothing
// was planned, and a tap outside it closes it.
{
  const s = await open(OUT + "calendar-silent.wav");
  const { page } = s;
  const yesterday = { startedAt: new Date(Date.now() - 864e5).toISOString() };
  await seed(page, { log: [run("a", "hills-and-dales", "Hills and Dales", 10, 5, { score: 70 }), run("b", "gone-piece", "A deleted piece", 11, 3), run("c", "ode-to-joy", "Ode to Joy", 9, 4, yesterday)] });
  await nav(page, "Calendar"); await sleep(300);
  check("the day still lists a deleted piece's minutes", (await page.locator(".day-piece", { hasText: "A deleted piece" }).count()) === 1);
  await page.click(".day-progress-button"); await page.locator("dialog.day-progress[open]").waitFor();
  const cards = await page.locator("dialog.day-progress .progress-piece header strong").allInnerTexts();
  check("only the piece still in the Library, played that day, gets a card", cards.join() === "Hills and Dales", cards.join());
  check("with nothing named at the end when nothing was planned", (await page.locator("dialog.day-progress .progress-not-yet").count()) === 0);
  await page.mouse.click(5, 5); await sleep(300);
  check("a tap outside it closes it", (await page.locator("dialog.day-progress").count()) === 0);
  check("no page errors", s.problems.length === 0, s.problems.join(" | "));
  await s.close();
}

// A suggested routine: nothing saved until it's used, then the next piece offered once the main one is ready
{
  const s = await open(OUT + "calendar-silent.wav");
  const { page } = s;
  await seed(page, { settings: { routines: [], dayChanges: {} }, log: [] });
  await nav(page, "Calendar"); await sleep(300);
  check("an empty routine has Suggest a routine as its main button", await page.locator(`${ROUTINE} .start-button`).isVisible());
  await page.locator(ROUTINE).getByRole("button", { name: "Suggest a routine" }).click();
  const ideas = page.locator(`${ROUTINE} .routine-idea`);
  const routines = () => page.evaluate(() => JSON.parse(localStorage.getItem("settings")).routines);
  check("suggests a scale and three pieces for 25 minutes, saving nothing", (await ideas.count()) === 4 && (await routines()).length === 0);
  const main = ideas.nth(1).locator(".plan-name");
  await ideas.nth(1).getByRole("button", { name: "Swap" }).click();
  await ideas.nth(1).locator('.piece-menu button[value="ode-to-joy"]').first().evaluate((item) => item.click()); await sleep(100);
  check("Swap opens the songs, and the one chosen is the main piece", (await main.innerText()) === "Ode to Joy" && (await ideas.nth(1).innerText()).includes("Your choice"));
  await ideas.nth(1).locator(".plan-target").click(); await ideas.nth(1).locator(".time-more").click(); await ideas.nth(1).locator(".time-set").click(); await sleep(100);
  check("its time can be changed, saving nothing yet", (await ideas.nth(1).locator(".plan-target").innerText()) === "15 min" && (await page.locator(`${ROUTINE} .plan-total`).innerText()) === "30 min" && (await routines()).length === 0);
  await page.locator(ROUTINE).getByRole("button", { name: "10", exact: true }).click();
  check("10 minutes has only the scale and the main piece", (await ideas.count()) === 2);
  const name = await main.innerText();
  await page.locator(ROUTINE).getByRole("button", { name: "Use this routine" }).click(); await sleep(200);
  const saved = await routines();
  check("using it makes it the routine, Monday to Friday", (await page.locator(`${ROUTINE} .routine-item`, { hasText: name }).count()) === 1 && saved[0].items.every((item) => item.days.join() === "true,true,true,true,true,false,false"));
  const { pieceId } = saved[0].items.find((item) => item.part === "main");
  const good = { passes: 1, notesHit: 500, notesSkipped: 0, score: 95 };
  await seed(page, { settings: { routines: saved, dayChanges: {} }, log: [run("a", pieceId, name, 9, 5, good), run("b", pieceId, name, 9, 5, { ...good, startedAt: new Date(Date.now() - 864e5).toISOString() })] });
  await nav(page, "Calendar"); await sleep(300);
  const offer = page.locator(`${ROUTINE} .next-piece`);
  check("after 90% on 2 days the next piece is offered", (await offer.innerText()).includes(`${name} is ready.`));
  await offer.getByRole("button", { name: "Move on" }).click(); await sleep(200);
  check("moving on changes the main piece", (await routines()).at(-1).items.find((item) => item.part === "main").pieceId !== pieceId && (await offer.count()) === 0);
  check("no page errors", s.problems.length === 0, s.problems.join(" | "));
  await s.close();
}

// Exercises are planned as pieces are, and open from today's plan in Listen or Lessons, set up
{
  const s = await open(OUT + "calendar-silent.wav");
  const { page } = s;
  await seed(page, { settings: { bowNotes: 3, routines: [], dayChanges: { [key(0)]: { skipped: [], added: [{ pieceId: "quiz", minutes: 5 }, { pieceId: "lesson-two-strings", minutes: 5, step: "twoStrings" }] } } }, log: [] });
  await nav(page, "Calendar"); await sleep(300);
  await addPiece("long-bows", ROUTINE, page);
  check("long bows joins the routine from Exercises", (await page.locator(`${ROUTINE} .routine-item`, { hasText: "Long bows" }).count()) === 1);
  const row = (name) => page.locator(".plan-list .plan-row", { hasText: name });
  const openRow = async (name) => { await page.click(".plan-now"); await row(name).click(); await sleep(400); };
  await openRow("Long bows");
  check("long bows opens Listen, one note to a bow", (await page.locator('.listen .screen-tabs [aria-pressed="true"]').innerText()) === "Technique" && (await page.evaluate(() => JSON.parse(localStorage.getItem("settings")))).bowNotes === 1 && (await row("Long bows").getAttribute("aria-pressed")) === "true");
  await openRow("Reading quiz");
  check("the quiz opens in Lessons", await page.locator(".quiz .dock").isVisible());
  await openRow("Two Strings");
  check("a lesson's piece opens as the lesson has it", (await page.locator(".lesson-title h1").innerText()) === "Two Strings" && (await page.locator(".lesson-tool .practice").count()) === 1);
  check("no page errors", s.problems.length === 0, s.problems.join(" | "));
  await s.close();
}

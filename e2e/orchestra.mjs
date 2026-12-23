// Orchestra: violins playing a piece together, each with its part and its own staff or lanes, moving as one; one seat can be the player's own.
import { wav, note, rest } from "./wav.mjs";
import { open, nav, sleep, check, seed, OUT, setLanguage, savedLog, auditCheck } from "./lib.mjs";

wav(OUT + "orchestra-silent.wav", [rest(2)]);
// A violin's panel, a button on it by its words, and how far its staff has moved.
const violin = (page, index) => page.locator(".orchestra-player").nth(index);
const on = (page, index, words) => violin(page, index).locator(`button:text-is("${words}")`);
const partOf = (page, index) => violin(page, index).locator('[aria-label="Part"] button[aria-pressed="true"]').innerText();
const moved = (page) => page.locator(".orchestra-player .staff").evaluateAll((staves) => staves.map((staff) => Math.round(staff.scrollLeft)));
const together = (staves) => staves[0] > 0 && staves.every((left) => Math.abs(left - staves[0]) <= 2);

const s = await open(OUT + "orchestra-silent.wav");
const { page } = s;
await seed(page, {});
await nav(page, "Orchestra"); await sleep(400);

const players = page.locator(".orchestra-player");
const play = page.locator(".orchestra .start-button");
check("it's in the menu, after Practice", (await page.locator("header > nav:not(.settings-nav) .nav-word").allInnerTexts()).join() === "Listen,Practice,Orchestra,Library,Calendar,Lessons");
check("it starts with two violins, the tune and thirds", (await players.count()) === 2 && (await partOf(page, 0)) === "Tune" && (await partOf(page, 1)) === "Thirds");
check("each shows its staff", (await violin(page, 0).locator(".staff .vf-stavenote").count()) > 0 && (await violin(page, 1).locator(".staff .vf-stavenote").count()) > 0);
check("the parts and views are words", (await violin(page, 1).locator('[aria-label="Part"] button').allInnerTexts()).join() === "Tune,Thirds,Sixths,Octave,Drone" && (await violin(page, 1).locator('[aria-label="View"] button').allInnerTexts()).join() === "Staff,Lanes");
check("the title row has Change piece, full screen and Play", (await page.locator(".orchestra .title-tools button:visible").evaluateAll((buttons) => buttons.map((button) => button.ariaLabel ?? button.textContent))).join() === "Change piece,Fullscreen,Play");
check("Record is left out, with nothing here to record", await page.locator('header button[aria-label="Record"]').isHidden());
const across = await players.first().evaluate((panel) => panel.querySelector(".staff").clientWidth / (Number(panel.style.getPropertyValue("--timeline-scale")) * 72 * 4));
check("about four bars fit across a staff", across >= 3.5 && across <= 4.5, across.toFixed(2));

// What's on the notes, along the first violin's top, for them all
const labels = (index) => violin(page, index).locator(".staff > svg > text").count();
check("what's on the notes is along the first violin only", (await page.locator('.orchestra [aria-label="On the notes"]').count()) === 1 && (await on(page, 0, "Fingers").isVisible()));
const labelled = await labels(1);
await on(page, 0, "Fingers").click(); await sleep(200);
check("and goes for them all", (await labels(1)) < labelled, `${labelled} > ${await labels(1)}`);
await on(page, 0, "Fingers").click(); await sleep(200);

// Full screen
await page.click('button[aria-label="Fullscreen"]'); await sleep(400);
const full = await page.evaluate(() => { const last = [...document.querySelectorAll(".orchestra-player")].at(-1).getBoundingClientRect(), add = document.querySelector(".orchestra .closed-panels").getBoundingClientRect(); return { down: document.documentElement.scrollHeight - innerHeight, gap: Math.round(add.top - last.bottom), left: Math.round(innerHeight - add.bottom), header: document.querySelector("header").checkVisibility() }; });
check("full screen: the violins fill the window down to + Violin, with no bar or menu", full.down <= 0 && full.gap >= 0 && full.gap <= 24 && full.left >= 0 && full.left <= 32 && !full.header, JSON.stringify(full));
check("full screen has the metronome, and no Record", (await page.locator(".title-tools .metronome-button").isVisible()) && (await page.locator('.title-tools button[aria-label="Record"]').count()) === 0);
await page.click('button[aria-label="Exit fullscreen"]'); await sleep(400);
check("and the metronome goes back to the bar", await page.locator("header .metronome-button").isVisible());

await page.click('.orchestra button:text-is("Change piece")'); await sleep(200);
await page.locator(".piece-group > button").last().hover(); await sleep(200);
const menus = await page.evaluate(() => [...document.querySelectorAll(".piece-menu, .piece-group:hover > .piece-submenu")].map((menu) => Math.round(innerWidth - menu.getBoundingClientRect().right)));
check("Change piece and its songs open inside the window, by the right edge", menus.length === 2 && menus.every((room) => room >= 0), menus.join());
await page.keyboard.press("Escape"); await sleep(200);

await on(page, 1, "Drone").click(); await sleep(300);
check("the second violin can play a drone, drawn on its staff", (await partOf(page, 1)) === "Drone" && (await violin(page, 1).locator(".vf-stavenote").count()) > 0);
await on(page, 1, "Thirds").click(); await sleep(200);

// Playing, with no seat taken
await play.click(); await sleep(1500);
check("Play turns to Stop, and the staves move together", (await play.innerText()).trim() === "Stop" && together(await moved(page)), (await moved(page)).join());
const before = (await moved(page))[0];
await on(page, 1, "Sixths").click(); await sleep(700);
check("a part changed while playing carries on from there", (await moved(page))[0] >= before - 80 && (await play.innerText()).trim() === "Stop", `${before} > ${await moved(page)}`);
await play.click(); await sleep(200);
// A staff starts with its first note at the line, a little further along when that note has a sharp, as here in sixths.
check("Stop goes back to Play, and to the start", (await play.innerText()).trim() === "Play" && (await moved(page)).every((left) => left <= 16), (await moved(page)).join());
await on(page, 1, "Thirds").click(); await sleep(200);

// Adding, sizing and muting
await page.click('.orchestra .panel-open:text-is("+ Violin")'); await sleep(400);
check("+ Violin adds a third, playing sixths", (await players.count()) === 3 && (await violin(page, 2).locator(".player-name").innerText()) === "Violin 3" && (await partOf(page, 2)) === "Sixths");
check("and scrolls it into view", await violin(page, 2).evaluate((panel) => panel.getBoundingClientRect().bottom <= panel.parentElement.getBoundingClientRect().bottom + 1));
await on(page, 1, "Lanes").click(); await sleep(300);
check("a violin switches to lanes", (await violin(page, 1).locator("canvas").isVisible()) && (await violin(page, 1).locator(".staff").isHidden()));
const size = violin(page, 2).locator('button[aria-label="Violin 3: big"]');
await size.click(); await sleep(200);
check("made small, a violin keeps only its top row", (await violin(page, 2).locator(".staff").isHidden()) && (await violin(page, 2).locator(".player-name").isVisible()) && (await on(page, 2, "Lanes").isHidden()) && (await size.getAttribute("aria-pressed")) === "false");
await size.click(); await sleep(200);
check("and big again, its staff is back", await violin(page, 2).locator(".staff").isVisible());
await on(page, 2, "Mute").click(); await sleep(200);
check("a muted violin is dim", (await violin(page, 2).locator(".staff").evaluate((staff) => getComputedStyle(staff).opacity)) === "0.4");

// The seat
await on(page, 0, "I play this").click();
await on(page, 1, "I play this").click(); await sleep(200);
check("one seat at a time is yours, picked out", (await page.locator(".orchestra-player.you").count()) === 1 && (await violin(page, 1).evaluate((panel) => panel.classList.contains("you"))));
check("only your seat has the count-in, and no Mute, as it's silent anyway", (await violin(page, 1).locator(".count-in").isVisible()) && (await on(page, 1, "Mute").isHidden()) && (await violin(page, 0).locator(".count-in").isHidden()) && (await on(page, 0, "Mute").isVisible()));

for (let index = 2; index > 0; index--) await violin(page, index).locator(`button[aria-label="Remove Violin ${index + 1}"]`).click();
await sleep(200);
check("the cross removes a violin, and the last one has no corner buttons", (await players.count()) === 1 && (await violin(page, 0).locator(".panel-close").isHidden()) && (await violin(page, 0).locator(".panel-size").isHidden()));

await setLanguage(page, "PT"); await sleep(300);
check("pt: translated", (await page.locator(".orchestra .player-name").first().innerText()) === "Violino 1" && (await page.locator(".orchestra .panel-open").innerText()) === "+ Violino" && (await on(page, 0, "Eu toco").isVisible()));
check("no page errors", s.problems.length === 0, s.problems.join(" | "));
await s.close();

// Counted in on your own seat, before the rest start.
{
  const s = await open(OUT + "orchestra-silent.wav", undefined, { keepCountIn: true });
  const { page } = s;
  await seed(page, { settings: { bpm: 120 } });
  await nav(page, "Orchestra"); await sleep(400);
  const play = page.locator(".orchestra .start-button"), counting = page.locator(".orchestra .countdown");
  await play.click(); await sleep(700);
  check("with no seat taken there's no count-in", (await counting.count()) === 0 && (await moved(page))[0] > 0, (await moved(page)).join());
  await play.click(); await sleep(200);

  await on(page, 1, "I play this").click();
  await play.click(); await sleep(1000);
  check("with a seat, a count-in goes over its notes, and nothing moves yet", (await violin(page, 1).locator(".countdown").isVisible()) && (await moved(page)).join() === "0,0" && (await page.locator(".practice-title").innerText()).includes("Starts in"));
  await play.click(); await sleep(200);
  check("Stop ends the count-in", (await counting.count()) === 0 && (await play.innerText()).trim() === "Play" && !(await page.locator(".practice-title").innerText()).includes("Starts in"));
  await sleep(3500);
  check("and nothing starts later", (await moved(page)).join() === "0,0");

  await play.click();
  await page.waitForFunction(() => document.querySelector(".orchestra-player .staff").scrollLeft > 5, null, { timeout: 10000 });
  await sleep(500);
  check("counted in, the violins move together", (await counting.count()) === 0 && together(await moved(page)), (await moved(page)).join());
  await play.click(); await sleep(200);

  // The seat closed while it's being counted in
  await play.click(); await sleep(800);
  await violin(page, 1).locator(".panel-close").click();
  await page.waitForFunction(() => document.querySelector(".orchestra-player .staff").scrollLeft > 5, null, { timeout: 10000 }).catch(() => {});
  check("closing the seat mid count-in, the other still plays", (await page.locator(".orchestra-player").count()) === 1 && (await moved(page))[0] > 0, (await moved(page)).join());
  await play.click();
  check("no page errors", s.problems.length === 0, s.problems.join(" | "));
  await s.close();
}

// On a phone, the controls wrap over the notes and the page scrolls.
{
  const s = await open(OUT + "orchestra-silent.wav", undefined, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const { page } = s;
  await seed(page, {});
  await nav(page, "Orchestra"); await sleep(400);
  await on(page, 1, "I play this").tap();
  await page.locator(".orchestra .panel-open").tap(); await sleep(400);
  await auditCheck(page, "phone: three violins, one of them yours");
  const spilled = await page.locator(".orchestra-player").evaluateAll((panels) => panels.filter((panel) => panel.querySelector(".panel-head").getBoundingClientRect().bottom > panel.querySelector(".staff").getBoundingClientRect().top + 1 || panel.querySelector(".staff").getBoundingClientRect().bottom > panel.getBoundingClientRect().bottom + 1).length);
  check("phone: each staff is under its controls, inside its panel", spilled === 0, String(spilled));
  const end = await page.evaluate(() => { scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }); return [document.querySelector(".orchestra .panel-open").getBoundingClientRect().bottom, document.querySelector("header > nav").getBoundingClientRect().top].map(Math.round); });
  check("phone: + Violin ends up clear of the menu along the bottom", end[0] <= end[1], end.join());
  check("no page errors", s.problems.length === 0, s.problems.join(" | "));
  await s.close();
}

// Playing with the orchestra open counts as practice of its piece, minutes only, from the mic.
wav(OUT + "orchestra-played.wav", [note(62, 7), rest(1)]);
{
  const s = await open(OUT + "orchestra-played.wav");
  await seed(s.page, {});
  await nav(s.page, "Orchestra"); await sleep(7500);
  const title = await s.page.locator(".orchestra h1").innerText();
  await nav(s.page, "Listen"); await sleep(300);
  const log = await savedLog(s.page);
  check("playing heard by the mic is logged as practice of the piece, as played along", log.length === 1 && log[0].playedAlong === true && log[0].minutes >= 5 / 60, JSON.stringify(log.map(({ pieceTitle, minutes, playedAlong }) => ({ pieceTitle, minutes, playedAlong }))));
  check("logged under the orchestra's piece", log[0]?.pieceTitle === title, `${log[0]?.pieceTitle} / ${title}`);
  check("no page errors", s.problems.length === 0, s.problems.join(" | "));
  await s.close();
}

// Orchestra: violins playing a piece together, each with its part and its own staff or lanes, moving as one; one seat can be the player's own.
import { wav, note, rest } from "./wav.mjs";
import { open, nav, sleep, check, seed, OUT, setLanguage, savedLog } from "./lib.mjs";

wav(OUT + "orchestra-silent.wav", [rest(2)]);
const s = await open(OUT + "orchestra-silent.wav");
const { page } = s;
await seed(page, {});
await nav(page, "Orchestra"); await sleep(400);

const players = page.locator(".orchestra-player");
const partOf = (index) => players.nth(index).locator('[aria-label="Part"] button[aria-pressed="true"]').getAttribute("aria-label");
check("it's in the menu, after Practice", (await page.locator("header > nav:not(.settings-nav) .nav-word").allInnerTexts()).join() === "Listen,Practice,Orchestra,Library,Calendar,Lessons");
check("it starts with two violins, the tune and thirds", (await players.count()) === 2 && (await partOf(0)) === "Tune" && (await partOf(1)) === "Thirds");
check("each shows its staff", (await page.locator(".orchestra-player .staff-panel:not([hidden]) .vf-stavenote").count()) > 0);
check("each part and view is an icon alone, named for screen readers", (await players.nth(0).locator('.player-head [role="group"]:not(.player-switches) > button:has(svg)').count()) === 7 && (await players.nth(0).locator('[aria-label="Part"] button').first().innerText()) === "");
check("Record is left out, with nothing here to record", await page.locator('header button[aria-label="Record"]').isHidden());
const across = await page.locator(".orchestra-player .staff-panel").first().evaluate((panel) => panel.querySelector(".staff").clientWidth / (Number(panel.style.getPropertyValue("--timeline-scale")) * 72 * 4));
check("about four bars fit across a staff", across >= 3.5 && across <= 4.5, across.toFixed(2));

await page.click('button[aria-label="Fullscreen"]'); await sleep(400);
const full = await page.evaluate(() => { const cards = [...document.querySelectorAll(".orchestra-player")].map((card) => card.getBoundingClientRect()); return { down: document.documentElement.scrollHeight - innerHeight, bottom: Math.round(cards[1].bottom), inner: innerHeight, header: !!document.querySelector("header").checkVisibility() }; });
check("full screen: the two players fill the window, with no bar or menu", full.down <= 0 && full.bottom <= full.inner && full.bottom >= full.inner - 40 && !full.header, JSON.stringify(full));
await page.click('button[aria-label="Exit fullscreen"]'); await sleep(400);
const tools = await page.locator(".orchestra .title-tools button").evaluateAll((buttons) => buttons.map((button) => button.ariaLabel ?? button.textContent));
check("what's on the notes is three icons before Change piece, and stays there after full screen", tools.slice(0, 4).join() === "Fingers,Do Ré Mi,A B C,Change piece", tools.join());

await page.click('.orchestra button:text-is("Change piece")'); await sleep(200);
await page.locator(".piece-group > button").last().hover(); await sleep(200);
const menus = await page.evaluate(() => [...document.querySelectorAll(".piece-menu, .piece-group:hover > .piece-submenu")].map((menu) => Math.round(innerWidth - menu.getBoundingClientRect().right)));
check("Change piece and its songs open inside the window, by the right edge", menus.length === 2 && menus.every((room) => room >= 0), menus.join());
await page.keyboard.press("Escape"); await sleep(200);

await players.nth(1).locator('[aria-label="Part"] button[aria-label="Drone"]').click(); await sleep(300);
check("the second violin can play a drone, drawn on its staff", (await partOf(1)) === "Drone" && (await players.nth(1).locator(".vf-stavenote").count()) > 0);
await players.nth(1).locator('[aria-label="Part"] button[aria-label="Thirds"]').click(); await sleep(200);

const play = page.locator(".orchestra .piece-play");
await play.click(); await sleep(1500);
const scrolled = await page.locator(".orchestra-player .staff").evaluateAll((staves) => staves.map((staff) => Math.round(staff.scrollLeft)));
check("Play turns to Stop, and the staves move together", (await play.getAttribute("aria-label")) === "Stop" && scrolled[0] > 0 && Math.abs(scrolled[0] - scrolled[1]) <= 2, scrolled.join());
await play.click(); await sleep(200);
check("Stop goes back to Play", (await play.getAttribute("aria-label")) === "Play");

await page.click('.orchestra-add'); await sleep(300);
check("Add violin adds a third, playing sixths", (await players.count()) === 3 && (await players.nth(2).locator(".player-name").innerText()) === "Violin 3" && (await partOf(2)) === "Sixths");

await players.nth(1).locator('[aria-label="View"] button[aria-label="Lanes"]').click(); await sleep(300);
check("a player switches to lanes", await players.nth(1).locator(".lanes-panel canvas").isVisible() && await players.nth(1).locator(".staff-panel").isHidden());

await players.nth(2).locator('button:text-is("Hide")').click(); await sleep(200);
check("Hide keeps the player, without its staff", await players.nth(2).locator(".player-head").isVisible() && await players.nth(2).locator(".player-display").isHidden());

await players.nth(0).locator('button:text-is("You")').click();
await players.nth(1).locator('button:text-is("You")').click(); await sleep(200);
check("one seat at a time is yours, picked out", (await page.locator(".orchestra-player.you").count()) === 1 && (await players.nth(1).evaluate((player) => player.classList.contains("you"))));

for (let index = 2; index > 0; index--) await players.nth(index).locator(".player-remove").click();
await sleep(200);
check("the bin removes a player, and the last one stays", (await players.count()) === 1 && await players.nth(0).locator(".player-remove").isHidden());

await page.setViewportSize({ width: 390, height: 844 }); await sleep(300);
check("at phone width, nothing goes off the side", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

await setLanguage(page, "PT"); await sleep(300);
check("pt: translated", (await page.locator(".orchestra .player-name").first().innerText()) === "Violino 1" && (await page.locator('.orchestra-add').innerText()) === "+ Adicionar violino");
check("no page errors", s.problems.length === 0, s.problems.join(" | "));
await s.close();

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

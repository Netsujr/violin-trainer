// Every screen and the main flows on phone and tablet sizes, by touch, plus small computer windows.
// This is Chrome emulating those sizes: it checks layout and touch handling, not Safari or a real device's mic.
import { wav, rest } from "./wav.mjs";
import { open, nav, sleep, check, followNotes, progress, audit, auditCheck, D_MAJOR as D, OUT, staffNotes, cardOf, setLanguage, openSettings } from "./lib.mjs";

const SIZES = [
  ["small phone", 320, 568, true],
  ["phone", 360, 640, true],
  ["iPhone", 390, 844, true],
  ["large phone", 430, 932, true],
  ["smallest phone landscape", 568, 320, true],
  ["small phone landscape", 667, 375, true],
  ["phone landscape", 844, 390, true],
  ["iPad mini", 768, 1024, true],
  ["iPad Air", 820, 1180, true],
  ["iPad landscape", 1180, 820, true],
  ["iPad Pro", 1024, 1366, true],
  ["iPad Pro landscape", 1366, 1024, true],
  ["narrow window", 500, 700, false],
  ["short window", 900, 450, false],
];
// The room beside the menu, or above it on a phone, inside the screen's padding.
const room = (page) => page.evaluate(() => { const main = document.querySelector("main"), style = getComputedStyle(main); return main.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight); });
const fillsWidth = (canvas, width) => Math.abs(canvas - width) <= 2;
const LONG_TITLE = "Concerto for Violin and Orchestra in D major, first movement";
const longPiece = Array(10).fill("D4 E4 F#4 G4").join(" | ");
wav(OUT + "screens-silent.wav", [rest(3)]);

// The audit has to catch a broken page, or its passes mean nothing.
{
  const s = await open(OUT + "screens-silent.wav", undefined, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const { page } = s;
  const start = page.locator('.panel-head button:text-is("Fingers")');
  const clean = await audit(page);
  await page.evaluate(() => { const wide = document.createElement("div"); wide.id = "wide"; wide.style.width = "2000px"; wide.textContent = "wide"; document.querySelector("main").append(wide); });
  const wide = await audit(page);
  check("audit: starts clean, then catches something too wide", clean.sideways <= 0 && !clean.offEdge.length && wide.sideways > 0 && wide.offEdge.length > 0, JSON.stringify(wide.offEdge));
  await page.evaluate(() => document.querySelector("#wide").remove());
  await start.evaluate((button) => { const cover = document.createElement("div"); const box = button.getBoundingClientRect(); cover.style.cssText = `position:absolute;left:${box.left}px;top:${box.top + scrollY}px;width:${box.width}px;height:${box.height}px;z-index:9`; document.querySelector("#app").append(cover); });
  check("audit: catches a covered control", (await audit(page)).covered.some((text) => text.includes("Fingers")));
  await page.reload(); await page.waitForSelector("nav button");
  await start.evaluate((button) => { button.style.cssText = "width:60px;white-space:nowrap;overflow:hidden;height:16px;padding:0;min-height:0"; button.textContent = "A much longer label than fits"; });
  const squeezed = await audit(page);
  check("audit: catches a cut-off label and a small control", squeezed.cut.length > 0 && squeezed.small.length > 0, JSON.stringify({ cut: squeezed.cut, small: squeezed.small }));
  await s.close();
}

// node e2e/screens.mjs 390x844 runs one size.
for (const [label, width, height, touch] of SIZES.filter(([, w, h]) => !process.argv[2] || process.argv[2] === `${w}x${h}`)) {
  console.log(`\n=== ${label} ${width}x${height}`);
  const tag = `${width}x${height}`;
  const s = await open(OUT + "screens-silent.wav", undefined, { viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  const { page } = s;
  const go = (selector) => (touch ? page.locator(selector).first().tap() : page.locator(selector).first().click());
  const goNav = (name) => (touch ? page.locator(`nav button:has(.nav-word:text-is("${name}"))`).tap() : nav(page, name));

  if (touch) check(`${tag}: the browser reports a finger, not a mouse`, await page.evaluate(() => matchMedia("(pointer: coarse)").matches));

  // Every screen, in English and in the longer Portuguese
  for (const language of ["EN", "PT"]) {
    await setLanguage(page, language);
    const tabs = await page.locator("header > nav > button").allInnerTexts();
    // The audit scrolls to each control first, so it can't tell that the menu needs no scrolling.
    const hidden = await page.locator("header > nav > button").evaluateAll((buttons) => buttons.filter((button) => { const box = button.getBoundingClientRect(); return box.top < 0 || box.left < 0 || box.bottom > innerHeight + 1 || box.right > innerWidth + 1; }).map((button) => button.innerText));
    check(`${tag} ${language}: the whole menu shows at once`, hidden.length === 0, hidden.join());
    for (let index = 0; index < tabs.length - 1; index++) { // Settings, the last, comes after.
      await page.locator("header > nav > button").nth(index).click(); await sleep(250);
      await auditCheck(page, `${tag} ${language} ${tabs[index]}`);
      if (index === 1) {
        await go(".staff-toggle"); await sleep(200);
        await auditCheck(page, `${tag} ${language} full sheet`);
        await go(".staff-toggle"); await sleep(200);
      }
    }
    await openSettings(page); await sleep(250);
    await auditCheck(page, `${tag} ${language} Settings`);
  }
  await setLanguage(page, "EN");
  await goNav("Practice"); await sleep(250);

  // The title stays whole beside its buttons, and scrolled to the end, the bar stays over the page and the + buttons
  // stay clear of a phone's menu.
  const title = await page.locator(".practice-title h1").evaluate((heading) => ({ height: heading.offsetHeight, line: parseFloat(getComputedStyle(heading).lineHeight) }));
  check(`${tag}: a short title stays on one line`, title.height < title.line * 1.5, JSON.stringify(title));
  const end = await page.evaluate(() => { scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }); const plus = document.querySelector(".closed-panels").getBoundingClientRect(), menu = document.querySelector("header > nav").getBoundingClientRect(); const seen = { bar: !!document.elementFromPoint(innerWidth / 2, 20).closest("header"), plus: Math.round(plus.bottom), floor: Math.round(innerWidth <= 600 ? menu.top : innerHeight) }; scrollTo({ top: 0, behavior: "instant" }); return seen; });
  check(`${tag}: at the end of the page the bar stays on top and + Tuner shows whole`, end.bar && end.plus <= end.floor, JSON.stringify(end));

  // During a run, Stop and all four strings can be seen together, the choices leaving their room to the notes. The
  // smallest phone on its side is too short for that.
  const runView = () => page.evaluate(() => { document.querySelector(".title-row").scrollIntoView({ block: "start", behavior: "instant" }); const canvas = document.querySelector("canvas").getBoundingClientRect(), menu = document.querySelector("header > nav"); const seen = { top: Math.round(document.querySelector(".title-row").getBoundingClientRect().top), canvasBottom: Math.round(canvas.bottom), canvasWidth: Math.round(canvas.width), floor: Math.round(innerWidth <= 600 && menu.checkVisibility() ? menu.getBoundingClientRect().top : innerHeight), down: document.documentElement.scrollHeight - innerHeight, header: menu.checkVisibility() }; scrollTo({ top: 0, behavior: "instant" }); return seen; });
  await go('button:text-is("Start")'); await page.waitForSelector('button:text-is("Stop")'); await sleep(300);
  const view = await runView();
  if (height >= 360) check(`${tag}: Stop and the timeline fit on one screen in a run`, view.top >= 0 && view.canvasBottom <= view.floor, JSON.stringify(view));
  check(`${tag}: the timeline fills the width`, fillsWidth(view.canvasWidth, await room(page)), JSON.stringify(view));
  check(`${tag}: the run's choices are out of the way`, await page.locator(".panel-head .panel-choices").isHidden());
  await go('button:text-is("Stop")'); await sleep(200);
  check(`${tag}: and back once it stops`, await page.locator(".panel-head .panel-choices").isVisible());

  // Fullscreen: only the controls and the panels, with nothing to scroll in a run unless the window is too short for them
  await go('button[aria-label="Fullscreen"]'); await sleep(400);
  await auditCheck(page, `${tag} fullscreen`);
  await go('button:text-is("Start")'); await page.waitForSelector('button:text-is("Stop")'); await sleep(300);
  const full = await runView();
  check(`${tag} fullscreen: the lanes fill the width, with no bar or menu`, Math.abs(full.canvasWidth - (width - 32)) <= 2 && !full.header, JSON.stringify(full));
  if (height >= 360) check(`${tag} fullscreen: Stop and the timeline fit on one screen`, full.canvasBottom <= full.floor, JSON.stringify(full));
  if (height >= 700) check(`${tag} fullscreen: nothing scrolls in a run`, full.down <= 0, JSON.stringify(full));
  await go('button:text-is("Stop")'); await sleep(200);
  await go('button[aria-label="Exit fullscreen"]'); await sleep(400);
  check(`${tag} fullscreen: exits to the normal layout`, fillsWidth(await page.locator("canvas").evaluate((c) => Math.round(c.getBoundingClientRect().width)), await room(page)) && (await page.locator("header").isVisible()));

  // Tapping a tile, on the D string
  const tile = async (index) => { const box = await page.locator("canvas").boundingBox(); const scale = box.height / (84 * 4); const position = { x: (130 + index * 120 + 40) * scale, y: 2.5 * 84 * scale }; await page.locator(".highway-scroll").scrollIntoViewIfNeeded(); touch ? await page.locator(".highway-scroll").tap({ position }) : await page.locator(".highway-scroll").click({ position }); };
  await tile(1); await sleep(700);
  check(`${tag}: tapping a note starts from it`, (await progress(page)) === "Note 2 of 15", await progress(page));
  const staffOffset = await page.evaluate(() => { const panel = document.querySelector(".staff-panel").getBoundingClientRect(), box = document.querySelector(".staff .vf-stavenote.current")?.getBoundingClientRect(); return box ? { left: Math.round(box.left - panel.left), right: Math.round(panel.right - box.right) } : null; });
  check(`${tag}: the staff shows that note`, staffOffset && staffOffset.left >= 0 && staffOffset.right >= 0, JSON.stringify(staffOffset));

  // Swiping the timeline
  if (touch) {
    const box = await page.locator("canvas").boundingBox();
    const before = await page.locator(".highway-scroll").evaluate((e) => e.scrollLeft);
    const cdp = await s.context.newCDPSession(page);
    await cdp.send("Input.synthesizeScrollGesture", { x: box.x + box.width * 0.8, y: box.y + box.height / 2, xDistance: -Math.round(box.width * 0.5), yDistance: 0, gestureSourceType: "touch", speed: 800 });
    await sleep(300);
    const after = await page.locator(".highway-scroll").evaluate((e) => e.scrollLeft);
    check(`${tag}: swiping scrolls the timeline`, after > before + 20, `${before} > ${after}`);
    await cdp.detach();
  }

  // A whole scale, with Start at the first note
  await page.reload(); await page.waitForSelector("nav button");
  await goNav("Practice"); await sleep(250);
  await followNotes(page, { midis: D, delayMs: 30 });
  await go('button:text-is("Start")'); await page.waitForSelector('button:text-is("Stop")');
  try {
    await page.waitForFunction(() => document.querySelector(".practice-progress").textContent.startsWith("All"), null, { timeout: 30000 });
    check(`${tag}: a whole scale plays through`, (await page.locator(".stats .score").innerText()).startsWith("15 notes in"));
  } catch { check(`${tag}: a whole scale plays through`, false, await progress(page)); }
  await page.waitForSelector('button:text-is("Start"):not([disabled])'); // A finished run ends by itself.
  await sleep(300);
  await auditCheck(page, `${tag} finished`);
  const results = await page.evaluate(() => { const card = document.querySelector(".stats"), box = card.getBoundingClientRect(); return { underControls: Math.round(document.querySelector(".panel-head").getBoundingClientRect().bottom - box.top), cutOff: card.scrollHeight - card.clientHeight, pastPanel: Math.round(box.bottom - document.querySelector(".lanes-panel").getBoundingClientRect().bottom), lanes: Math.round(document.querySelector(".highway-scroll").scrollLeft) }; });
  check(`${tag}: the results show whole, clear of the controls, with the lanes back at the start`, results.underControls <= 1 && results.cutOff <= 1 && results.pastPanel <= 1 && results.lanes === 0, JSON.stringify(results));

  // Tempo with the metronome, and a pattern
  await page.locator('header .metronome-button').click();
  await go('.panel-head [aria-label="Pattern"] button:text-is("4")'); await sleep(200);
  await auditCheck(page, `${tag} Tempo and pattern`);
  const notes = Number((await progress(page)).match(/of (\d+)/)[1]);
  check(`${tag}: pattern 4 expands the scale`, notes === 90, String(notes));
  await go('.panel-head [aria-label="Pattern"] button:text-is("1")'); await sleep(200);
  await followNotes(page, { midis: D, delayMs: 30 });
  await go('button:text-is("Start")'); await page.waitForSelector('button:text-is("Stop")');
  try {
    await page.waitForFunction(() => document.querySelector(".practice-progress").textContent.startsWith("All"), null, { timeout: 40000 });
    check(`${tag}: Tempo and metronome run through`, true);
  } catch { check(`${tag}: Tempo and metronome run through`, false, await progress(page)); }
  await page.waitForSelector('button:text-is("Start"):not([disabled])');
  await page.locator('header .metronome-button').click();

  // Turning the device mid-scale
  if (touch) {
    await followNotes(page, { midis: D, delayMs: 400 });
    await go('button:text-is("Start")'); await page.waitForSelector('button:text-is("Stop")');
    await page.waitForFunction(() => /^Note [3-9] of/.test(document.querySelector(".practice-progress").textContent), null, { timeout: 15000 });
    const at = await progress(page);
    await page.setViewportSize({ width: height, height: width }); await sleep(500);
    const turned = await page.evaluate(() => { const c = document.querySelector("canvas").getBoundingClientRect(), current = document.querySelector(".highway-scroll"); return { width: Math.round(c.width), inner: innerWidth, sideways: document.documentElement.scrollWidth - innerWidth, scroll: Math.round(current.scrollLeft) }; });
    check(`${tag}: turning mid-scale refits the timeline`, fillsWidth(turned.width, await room(page)) && turned.sideways <= 0, JSON.stringify(turned));
    try {
      await page.waitForFunction(() => document.querySelector(".practice-progress").textContent.startsWith("All"), null, { timeout: 30000 });
      check(`${tag}: and the run carries on to the end`, true, `from ${at}`);
    } catch { check(`${tag}: and the run carries on to the end`, false, `${at} > ${await progress(page)}`); }
    await auditCheck(page, `${tag} turned`);
    await page.waitForSelector('button:text-is("Start"):not([disabled])');
    await page.setViewportSize({ width, height }); await sleep(300);
  }

  // A recording, and a long title
  await goNav("Library"); await sleep(200);
  await staffNotes(page, LONG_TITLE, longPiece);
  await go('.title-tools button:text-is("Save piece")'); await sleep(200);
  await auditCheck(page, `${tag} Library with a long title`);
  await (await cardOf(page, LONG_TITLE)).locator('button:text-is("Practice")').click(); await sleep(400);
  await auditCheck(page, `${tag} Practice, long title`);
  await go(".staff-toggle"); await sleep(250);
  const sheet = await page.evaluate(() => { const panel = document.querySelector(".staff-panel").getBoundingClientRect(), notes = [...document.querySelectorAll(".staff .vf-stavenote")].map((n) => n.getBoundingClientRect()); return { notes: notes.length, outside: notes.filter((n) => n.right > panel.right + 1 || n.left < panel.left - 1).length }; });
  check(`${tag}: a 40-note sheet wraps inside the page`, sheet.notes === 40 && sheet.outside === 0, JSON.stringify(sheet));
  await go(".staff-toggle"); await sleep(200);
  await goNav("Library"); await sleep(200);
  await (await cardOf(page, "Ode to Joy")).locator('button:text-is("Practice")').click(); await sleep(300);
  await go(".staff-toggle"); await sleep(250);
  const song = await page.evaluate(() => { const panel = document.querySelector(".staff-panel").getBoundingClientRect(), notes = [...document.querySelectorAll(".staff .vf-stavenote")].map((n) => n.getBoundingClientRect()); return { notes: notes.length, outside: notes.filter((n) => n.right > panel.right + 1 || n.left < panel.left - 1).length }; });
  check(`${tag}: a song in bars stays inside the page`, song.notes === 62 && song.outside === 0, JSON.stringify(song));
  await auditCheck(page, `${tag} a song's full sheet`);
  await go(".staff-toggle"); await sleep(200);
  await goNav("Library"); await sleep(200);
  await (await cardOf(page, LONG_TITLE)).locator('button:text-is("Practice")').click(); await sleep(300);
  await go('header button[aria-label="Record"]');
  await followNotes(page, { midis: Array(10).fill([62, 64, 66, 67]).flat(), delayMs: 30 });
  await go('button:text-is("Start")'); await page.waitForSelector('button:text-is("Stop")');
  await page.waitForFunction(() => /^Note [4-9] of/.test(document.querySelector(".practice-progress").textContent), null, { timeout: 15000 });
  await go('button:text-is("Stop")'); await page.waitForSelector('button:text-is("Start"):not([disabled])');
  await goNav("Calendar"); await page.waitForSelector(".recording-note"); await go(".recording-note"); await sleep(500);
  await auditCheck(page, `${tag} a recording open from the Calendar`, ".recording-dialog");
  const audio = await page.locator(".waveform-player").boundingBox();
  check(`${tag}: the player fits`, audio.x >= 0 && audio.x + audio.width <= width + 1, JSON.stringify(audio));
  await page.keyboard.press("Escape"); await sleep(250); // It opens over everything, so it closes before the menu can be used.
  await goNav("Practice"); await sleep(250);
  await goNav("Listen"); await sleep(250);

  check(`${tag}: no page errors`, s.problems.length === 0, s.problems.slice(0, 3).join(" | "));
  await s.close();
}

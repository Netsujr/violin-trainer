// Free quiz, in Lessons: name a note read on the staff, which can also be heard, from three or more choices, away from the violin, at phone width.
import { wav, rest } from "./wav.mjs";
import { open, nav, sleep, check, seed, OUT, setLanguage, savedSettings } from "./lib.mjs";

wav(OUT + "quiz-silent.wav", [rest(2)]);
const s = await open(OUT + "quiz-silent.wav");
const { page } = s;
await page.setViewportSize({ width: 390, height: 844 });
await seed(page, {});
await nav(page, "Lessons"); await page.locator(".screen-tabs button", { hasText: "Free quiz" }).click(); await sleep(300);

const answers = page.locator(".quiz-answer");
check("it's under Lessons, and not in the menu", (await page.locator("header > nav:not(.settings-nav) .nav-word").allInnerTexts()).join() === "Listen,Practice,Orchestra,Library,Calendar,Lessons");
check("a note on the staff, and three names to pick from", (await page.locator(".quiz .staff .vf-stavenote").count()) === 1 && (await answers.count()) === 3);
check("each name in Do Ré Mi with its letter", /^(Do|Ré|Mi|Fa|Sol|Lá|Si)♯?\n[A-G]♯?$/.test(await answers.first().innerText()), await answers.first().innerText());
check("it asks which note it is, with Hear the note, and no Eye or Ear to pick", (await page.locator(".quiz-ask").innerText()) === "Which note is this?" && (await page.locator('button:text-is("Hear the note")').isVisible()) && (await page.locator('.dock [aria-label="Guess by"]').count()) === 0);
check("the names fit a phone, side by side", await page.evaluate(() => [...document.querySelectorAll(".quiz-answer")].every((answer) => answer.getBoundingClientRect().right <= innerWidth)));

// Answering: the right one blue, a wrong pick red, and the score counts.
await answers.first().click();
const marked = await answers.evaluateAll((buttons) => buttons.map((button) => button.className));
check("a tap marks the right name blue, and the tapped one red if wrong", marked.filter((name) => name.includes("right")).length === 1 && (marked[0].includes("right") || marked[0].includes("wrong")), marked.join(" | "));
const marks = () => page.locator(".quiz-marks > span").evaluateAll((circles) => circles.map((circle) => circle.textContent || (circle.className ? "now" : "-")).join(" "));
check("the first of ten circles is ticked or crossed, as the answer was", (await marks()) === `${marked[0].includes("wrong") ? "✗" : "✓"} now - - - - - - - -`, await marks());
await sleep(2700);
check("the next note comes on its own", /^[✓✗] now/.test(await marks()) && (await answers.evaluateAll((buttons) => buttons.every((button) => !button.className.includes("right")))));

// A game is ten notes, then a dialog with the score and Play again.
for (let note = 1; note < 10; note++) { await answers.first().click(); await sleep(2700); }
const dialog = page.locator("dialog[open]");
check("after ten notes, a dialog with the score", /^\d+ of 10 right$/.test(await dialog.locator("header strong").innerText()), await dialog.locator("header strong").innerText().catch(() => ""));
await dialog.locator('button:text-is("Close")').click(); await sleep(200);
check("the game goes in the log, with its score", await page.evaluate(() => { const entry = JSON.parse(localStorage.getItem("log")).at(-1); return entry.pieceId === "quiz" && entry.exercise && entry.minutes > 0; }));
check("Close leaves Play again in the title row", await page.locator('.quiz .title-tools button:text-is("Play again")').isVisible());
await page.locator('.quiz .title-tools button:text-is("Play again")').click(); await sleep(200);
check("which starts a new game", (await marks()) === "now - - - - - - - - -" && (await page.locator('.quiz .title-tools button:text-is("Play again")').isHidden()));

// Choices: more names to pick from, saved.
await page.locator('.dock [aria-label="Choices"] button:text-is("6")').click(); await sleep(200);
check("Choices 6 offers six names", (await answers.count()) === 6 && (await savedSettings(page)).quizChoices === 6);
await page.locator('.dock [aria-label="Choices"] button:text-is("4")').click(); await sleep(200);
const columns = await page.locator(".quiz-answers").evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length);
check("four sit two by two", (await answers.count()) === 4 && columns === 2, String(columns));

await setLanguage(page, "PT"); await sleep(300);
await page.locator(".screen-tabs button").nth(1).click(); await sleep(300);
check("pt: translated", (await page.locator('.quiz .screen-tabs [aria-pressed="true"]').innerText()) === "Quiz livre" && (await page.locator(".quiz-ask").innerText()) === "Que nota é esta?" && (await page.locator('button:text-is("Ouvir a nota")').count()) === 1);
check("no page errors", s.problems.length === 0, s.problems.join(" | "));
await s.close();

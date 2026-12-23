# Violin trainer: rules for coding

Read this file before making any change, and follow it.

## Working with the user

- **Don't run any tests** (unit or browser, targeted or full) unless the user asks for a run. Write or update tests to match a change, but don't run them.
- **Commit** each finished piece of work without asking. **Push** only when told to.
- **Stay in scope.** Build only what was asked. Offer extras in one line, and don't build them.
- **Short answers.** Under 100 words where possible. Say what was skipped and what is still unchecked.
- **Don't build parked ideas** unless asked: Align as its own screen, and listen-to-draft in Add piece.
- **The user changes direction mid-task.** Apply the latest message, and drop work it makes unnecessary. Don't finish the old plan first.
- The user's dev server runs on port 5173. Don't stop or restart it.

## Code

- TypeScript, Vite, Pico CSS, no framework. Build the DOM with `h()` from `src/ui/dom.ts`.
- **Reuse before writing.** Check for an existing helper first, such as `confirmAction`, `boxToggle`, `createIconToggle`, the icons in `toggles.ts`, `fillFingering`, `noteLabels` or `meterOf`. Add no new dependency for what a few lines can do.
- **The simplest thing that works.** No abstraction with one user, no options nobody asked for, and no code kept "for later". Delete what a change makes unused, including strings, CSS, settings and tests.
- Keep files to about 250 lines. Split a file by feature when it grows past that.
- Settings live in the `Settings` type and `DEFAULT_SETTINGS` in `src/storage.ts`. When a stored shape changes and existing data would be lost, migrate it in `getSettings()`.
- **Match the existing style.** Double quotes, semicolons, long lines (about 160 characters). There is no Prettier config, so **don't run Prettier**. It rewraps whole files at 80 columns.
- **Comments are plain English** and say what something does for the player, or why. Write them as sentences, and don't narrate the code.

## UI

- **Hide what doesn't apply.** Don't grey it out.
- Controls show their words. Only the icons everyone knows stand alone: + for add, full screen, back, previous and
  next, a heart for favorite, ••• for more, a cross to close, and a bin for delete or clear. An icon-only button has an `aria-label`, and no control relies on a tooltip.
- Choices are segments in one bar (`chipGroup`), each rounded all round, the one picked solid brass, or soft grey
  along a panel. Days of the week are small round chips (`weekdayToggles`). A panel's corner buttons, top right, make it big or small and
  close it, and a + button under the panels opens it again. Panels keep their order whatever their size.
- Listen, Practice and Orchestra fill the window: a title row, then the panels taking the height that's left. Their controls run along the top panel
  (`panelHead`): what's on the notes on the left, and the run's choices on the right, in groups with a thin line between, hidden during a run in Listen and Practice. In Orchestra each violin is a panel with its own. What the player needs to see during a run or right after it, like the count-in and Practice's results, goes over the notes on that panel. A screen's own items, like Listen's modes, go by its title (`screenTabs`). Around them is one dark frame: a bar across the top,
  with today's plan, Record and the metronome, joined to a narrow menu of screens down the side, which never opens or moves. On a phone the menu goes along the bottom, or down the side when it's held sideways. On a phone or tablet the controls wrap onto more lines, the run's choices give their room to the notes, and a phone scrolls.
- Ask before anything that can't be undone, with `confirmAction`.
- Every string goes in `src/i18n.ts` in **both English and Portuguese**.
- The layout must work at phone width (about 400px).

## Music content

- Built-in songs (`src/content/pieces/*.json`) can use any finger in first position. Each subtitle names the key and the strings used, and the number a file's name starts with is how hard it is, 1 to 9, as `difficulty()` in `src/music/difficulty.ts` scores it. Lesson pieces (`src/content/lessons/*.json`) use a finger only once a lesson has taught it. Set `beatsPerBar` and `pickup` when a song isn't in 4/4.
- **No copyrighted music in the repo** or as a built-in piece. A piece the user owns goes into their own browser storage only.

## Tests (only when the user asks for a run)

- Unit tests: `npm test` (vitest, files in `test/`).
- Browser tests: `node e2e/<name>.mjs`, against a Vite server on port 5199 (`npx vite --port 5199 --strictPort`). Run only the files covering what changed. Each file exits 0 even when a check fails, so search the output for `FAIL`.
- Browser tests check what the user sees. Seed state with `seed()` from `e2e/lib.mjs`, not by reaching into the code.

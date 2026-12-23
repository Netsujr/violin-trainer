# Lessons: roadmap

The goal: take someone from their first pluck to playing well, a lesson at a time, with as little reading as possible.
One tab, one lesson, one step at a time. Each step brings in the tool it needs, already set up, and Next moves on.

The method is our own mix: hear a piece before playing it and keep old pieces going (Suzuki), read from the first week
(Essential Elements), one finger pattern at a time (Sassmannshaus), free movement (Rolland), scales in changing rhythms
(Galamian, Fischer). The research and its sources are in the "Violin lessons method" page.

## Rules for every lesson

- **One new thing a lesson.** The rest is the same steps with new content, so the player knows what comes next.
- **About 20 to 25 minutes a day**, playing every day, with 3 to 5 of them reading the same notes.
- **One line of text a step.** A how-to card has a picture and at most five short points.
- **Next is never locked.** A step is ticked once it's done, but the player can always go on.
- **Move on by playing, not by the calendar.** A lesson takes 90% on its piece, at the tempo, on 2 different days. Reading never holds anyone back.
- **Fingers follow the lessons.** A piece only uses strings, fingers and rhythms an earlier lesson, or its own, has
  taught. Past fingers 0 to 3 with high 2 is fine once its lesson has taught it.
- **The player's own settings stay theirs.** A lesson's BPM, modes and notes go when the step closes.

## Done

### Lesson 1: first sounds, D and A

Six days, each a session and not a date, so a missed one waits. Every day has about 17 minutes of playing and 3 of reading.

| Day | Playing | Reading |
| --- | --- | --- |
| 1, learn | Hold the violin, tune, pluck D and A, hold the bow, long bows | See D and A |
| 2, practice | Tune, pluck, long bows, Two Strings waiting for each note | D or A?, with help |
| 3, practice | Tune, long bows, Two Strings at 50 BPM | D or A?, with help |
| 4 and 5, score | Tune, long bows, Two Strings at 60 BPM | Mini test, 9 of 10 |
| 6, free play | Tune, long bows, an old piece, a song to pick | None |

- **Playing alone passes it**: 90% on 2 days. After 2 days missed the piece comes slower first, and after 4 it moves on anyway.
- **Keep it going this week**: a finished lesson plans what it taught for the next 7 days, as changes to those days alone.
- **Pick a song**: every song with only the notes taught so far, five from the player's own level once their scores show
  one, and making something up.
- **Free quiz** sits under Lessons, in place of the Quiz tab.

### Picking a lesson

The screen opens on the lesson the player is on, the first with a day left, and locks none. A finished lesson's button goes
on to it. The title keeps two choices, the open lesson and Free quiz, however many lessons there are. What else shows
depends on how many are written, and comes by itself:

| Lessons | What shows |
| --- | --- |
| 1 | Its days. This is the app now. |
| 2 to 12 | A strip of numbers over the days: finished in blue, the open one in gold, the player's own outlined. |
| 13 or more | The strip has each stage's name and slides when it's too long, and **All lessons** joins the title row: every lesson by name with its piece, a column a stage. |

It was tried with 20 made-up lessons. The 12 is `STRIP_ALONE` in `src/ui/lessons/picker.ts`: move it if the strip starts
sliding on a computer before then.

### Built for Lesson 1, and there for every lesson after

- `STEPS`, the tools set up for each step, which days share, and `LESSONS`, in `src/practice/lessons.ts`.
- `lendSettings` in `src/storage.ts`: a step's own settings, never saved over the player's.
- `lessonNotes`: the quiz, the note guesser and Technique can ask for a list of notes.
- Pieces only the lessons use, in `src/content/lessons`.
- Exercises in plans (`src/practice/exercises.ts`), and today's plan on every screen (`src/ui/todayPlan.ts`).

### Adding a lesson

1. Its steps in `STEPS`, and its stage, days, goal and what's kept going in `LESSONS`.
2. Its words in `src/i18n.ts`, English and Portuguese, with its stage's name in `stages` when it starts one.
3. Any new piece as a JSON file in `src/content/lessons`.
4. A picture in `src/ui/lessons/howTo.ts`, if it has a how-to card.

## Next

### 1. Tone check: the trial

Can the app tell a clean bow from a scratchy or whistling one? On the player's own violin and mic, record 10 of each on
the D, A and E strings, and measure them. Only if it tells them apart does it go into the long bows step. The research,
what counts as a pass, and what gets built after are in [tone-check-plan.md](tone-check-plan.md).

### 2. Try Lesson 1 with a real violin

Only made-up sound has been through it so far. To find out:

- Do real plucks count, and does tuning by plucking work?
- Is 90% on 2 days too easy or too hard?
- Is the violin's how-to picture clear enough, or does it need a video like the bow hold's? Would a teacher change the
  bow hold?
- Is 20 minutes a day right?

### 3. Lesson 2: all four strings

- Steps: tune all four, long bows on G and E, slow string crossings, a how-to for harmonic slides, a second open-string
  piece, naming open strings by ear, and Two Strings again as review.
- **Reading**: the open G and E, and any note missed in Lesson 1's test.
- To build: a timer for a step the mic can't judge, the note guesser as a step, and the guesser's progress as a tick.

### 4. Lessons 3 to 21: one new thing each

Every song in the Library was checked for its strings, fingers and note lengths. This is as far as the app goes today: 21
lessons, each with a song whose only new thing is the lesson's own. The bow, the scale, and the ear and eye steps follow
the piece's strings and fingers.

| Lesson | New | Piece |
| --- | --- | --- |
| 3 | Fingers 1 and 2 on D (high 2) | Mary Had a Little Lamb |
| 4 | Finger 3 | Go Tell Aunt Rhody |
| 5 | Fingers on A | Lightly Row |
| 6 | Fingers on E | Song of the Wind |
| 7 | Half beats | Hot Cross Buns |
| 8 | Fingers on G | Drunken Sailor |
| 9 | Two notes in a bow | À la claire fontaine |
| 10 | Dotted notes | Ode to Joy |
| 11 | Keeping a steady beat | Frère Jacques |
| 12 | Crossing three strings | Long, Long Ago |
| 13 | Three beats in a bar | Amazing Grace |
| 14 | Minor, and a recording of it all | Greensleeves |
| 15 | Low 2 on A | Happy Birthday |
| 16 | Low 2 on E | Silent Night |
| 17 | 4th finger | O Christmas Tree |
| 18 | High 3 on D | The Happy Farmer |
| 19 | High 3 on A | Chorus from Judas Maccabaeus |
| 20 | Low 1 on E | Minuet in G (Anna Magdalena Notebook) |
| 21 | Low 1 on D | Londonderry Air |

The Minuet also has finger 2 on E, which Lesson 6's own exercise teaches. Low 1 on A could follow it, with Korobeiniki. Low 2
on D and G, and jigs counted in six, have no song yet that brings in nothing else.

Reading in each: its new notes first, then note lengths and rests, bars and time signatures, sharps, flats and keys, and
slurs, just before the playing needs them. Rhythm, bars and keys each need a new kind of question, the first of them for
Lesson 7.

To build along the way:

- **Review**: one earlier piece a day, picked at random. From Lesson 2.
- **Technique with chosen fingers**, such as 0-1-2 only. `lessonNotes` already does this.
- **A how-to for each new skill**: placing fingers and the tapes, crossing strings, slurs.

### 5. Suggested routine: a playing check

The Calendar's Suggest a routine finds the player's level from past scores: the hardest piece played whole at 90% or
better. Someone with no scores starts from the easiest pieces. To build: a check of a few minutes for them, a short tune
at a time, harder after 90% and easier below it, ending on their level. The mock-up is the "Suggested routine flow" page.

### 6. Free songs: done

The Library now has 100 classic tunes, sorted by difficulty, for Lesson 3 on. The rule for adding one: its tune is in the public
domain, its notes don't come from a modern book such as Colledge or Suzuki, and the app's own violin plays it. They can use
any finger in first position, so a lesson picks one whose fingers it has taught.

- **Sources**: Wikipedia's scores for the folk songs and carols, The Golden Book of Favorite Songs and Heart Songs (1909)
  for the American ones, Mutopia for Bach, Petzold and Schumann, and The Session for the fiddle tunes. Each was moved to
  the key with the easiest fingers.
- **Simplified**: a few dotted rhythms are evened out, and notes held over a bar line stop at it, as the staff has no
  sixteenths or ties.
- **Simple Gifts**: written in 1848, but no printing before 1940 turned up.
- **Still to find**: Gossec's Gavotte, Dvořák's Humoresque, the Wohlfahrt and Kayser studies, the Seitz concertos, and
  Brazilian songs.

## Later

| Stage | When | New | What the app needs |
| --- | --- | --- | --- |
| Low 2 and 4th finger | Months 4–6 | After Lessons 15 to 17: C and G major in 2 octaves, minors, dynamics | Loudness as a goal |
| Every finger pattern | Months 7–12 | After Lessons 18 to 21: staccato, the other minuets, Gossec's Gavotte | Bowing marks on the staff; judging short notes |
| 3rd position and vibrato | Year 2 | Shifting, vibrato, Wohlfahrt Op. 45 | Fingering and fingerboard past first position; a vibrato meter |
| Intermediate | Years 3–4 | Positions 1 to 5, 3 octaves, spiccato, double stops | Hearing two notes at once |
| Advanced | Year 5 on | Scales in 3rds, 6ths and octaves; Kreutzer, solo Bach | The tone check on whole pieces, if the trial works |

The times are a guide for an adult with about 25 minutes a day.

## What the app can't do

The mic hears notes, not posture or tension. A teacher every month or two covers what it misses, most of all in the first
weeks, when habits form.

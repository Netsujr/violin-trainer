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

Built for it, and there for every lesson after:

- `STEPS`, the tools set up for each step, which days share, and `LESSONS`, in `src/practice/lessons.ts`.
- `lendSettings` in `src/storage.ts`: a step's own settings, never saved over the player's.
- `lessonNotes`: the quiz, the note guesser and Technique can ask for a list of notes.
- Pieces only the lessons use, in `src/content/lessons`.
- Exercises in plans (`src/practice/exercises.ts`), and today's plan on every screen (`src/ui/todayPlan.ts`).

### Adding a lesson

1. Its steps in `STEPS`, and its days, goal and what's kept going in `LESSONS`.
2. Its words in `src/i18n.ts`, English and Portuguese.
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
- **Lesson selector**: numbered circles in a strip over the lesson's days, passed lessons ticked in blue and the open one in
  gold. It opens on the lesson the player is on, locks none, and shows only the lessons that exist. Drawn as A in the
  "Lesson selector" page. The title keeps two choices, the open lesson and Free quiz, however many lessons there are.
  What shows depends on how many there are, to check each time a lesson is added:

  | Lessons | What shows |
  | --- | --- |
  | 1 | No strip. This is the app now. |
  | 2 to 12 | The strip, all of it in view on a computer. On a phone it slides. |
  | 13 or more | The strip slides, with each stage's name in it, and **All lessons** joins the title row. |

  All lessons shows every lesson as a circle, grouped by stage, with how many of each stage are done. While it's open its
  button says **Back to lesson 5**, with the number of the lesson the player had open. Picking a circle opens that lesson and
  closes the list. Drawn in the "Sidebar and plan ideas" page. The 12 is a first guess: it's what fits one line at about 1,200px
  wide, so move it if the strip starts sliding on a computer before then.
- **Reading**: the open G and E, and any note missed in Lesson 1's test.
- To build: moving to the next lesson once one is finished, a timer for a step the mic can't judge, the note guesser as a
  step, and the guesser's progress as a tick.

### 4. Lessons 3 to 12: first tunes

Reading in each: its new notes first, then note lengths and rests, bars and time signatures, sharps, flats and keys, and
slurs and dynamics, just before the playing needs them. Rhythm, bars and keys each need a new kind of question.

| Lesson | New | Piece | Bow and scale | Ear and eye |
| --- | --- | --- | --- | --- |
| 3 | Fingers 1 and 2 on D (high 2) | Hot Cross Buns | 0-1-2 on D | Quiz: D string |
| 4 | Finger 3 | Mary Had a Little Lamb | 0-1-2-3 on D | Quiz: D string and A |
| 5 | Fingers on A | Twinkle Twinkle | D major, one octave | By ear: D and A strings |
| 6 | The E string | Lightly Row | A major, one octave | Quiz: A and E strings |
| 7 | The G string | Frère Jacques | 0-1-2-3 on G | Quiz: all strings |
| 8 | Two notes in a bow | Ode to Joy | Slurs, 2 to a bow | By ear: easy |
| 9 | Keeping a steady beat | Hills and Dales | G major, one octave | Quiz: medium |
| 10 | Crossing three strings | Upstairs, Downstairs | G major in rhythms | By eye: medium |
| 11 | Three beats in a bar | Amazing Grace | A major in rhythms | Quiz: medium |
| 12 | Minor, and a recording of it all | Greensleeves | All the scales so far | By ear: medium |

Check each piece against its lesson first: its strings, its fingers, and that nothing in it is new but the one thing.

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
| Low 2 and 4th finger | Months 4–6 | C and G major in 2 octaves, minors, dynamics, dotted notes | Loudness as a goal; the Library has pieces with low 2 and 4th finger |
| Every finger pattern | Months 7–12 | Low 1, high 3, staccato; Bach minuets, Gossec's Gavotte | Bowing marks on the staff; judging short notes |
| 3rd position and vibrato | Year 2 | Shifting, vibrato, Wohlfahrt Op. 45 | Fingering and fingerboard past first position; a vibrato meter |
| Intermediate | Years 3–4 | Positions 1 to 5, 3 octaves, spiccato, double stops | Hearing two notes at once |
| Advanced | Year 5 on | Scales in 3rds, 6ths and octaves; Kreutzer, solo Bach | The tone check on whole pieces, if the trial works |

The times are a guide for an adult with about 25 minutes a day.

## What the app can't do

The mic hears notes, not posture or tension. A teacher every month or two covers what it misses, most of all in the first
weeks, when habits form.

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

### Lessons 2 to 39

Every lesson the app can teach with what it has: 38 more, in five stages. Each brings in one new thing, and its piece needs
nothing else that hasn't been taught. `test/lessons.test.ts` checks that for the strings, fingers, note lengths, rests, bars
and upbeats of every piece and scale.

| Lesson | New | Piece, at its BPM | Scale |
| --- | --- | --- | --- |
| 2 | All four strings | Four Strings, 60 |  |
| 3 | Fingers 1 and 2 on D | Mary Had a Little Lamb, 60 |  |
| 4 | Finger 3 | Go Tell Aunt Rhody, 66 |  |
| 5 | Fingers on the A string | Lightly Row, 66 | D major |
| 6 | Fingers on the E string | Song of the Wind, 66 | A major |
| 7 | Crossing without a gap | Au clair de la lune, 66 | D major |
| 8 | Half beats | Hot Cross Buns, 60 | D major |
| 9 | Fingers on the G string | Drunken Sailor, 60 | G major |
| 10 | Crossing three strings | Frère Jacques, 66 | G major |
| 11 | Two notes in a bow | À la claire fontaine, 60 | D major |
| 12 | Dotted notes | Ode to Joy, 66 | A major |
| 13 | Three beats in a bar | Lavender's Blue, 72 | G major |
| 14 | Starting before the bar | Amazing Grace, 72 | G major |
| 15 | A minor tune | Greensleeves, 72 | G major |
| 16 | Rests | Row, Row, Row Your Boat, 90 | D major |
| 17 | Playing faster | Up on the Housetop, 96 | D major |
| 18 | Three notes in a bow | My Bonnie Lies over the Ocean, 100 | D major |
| 19 | A first jig | The Swallowtail Jig, 120 | G major |
| 20 | Four strings in one tune | Canon in D (Pachelbel, theme), 60 | D major |
| 21 | Big jumps | Thoughts Are Free, 84 | A major |
| 22 | A longer tune | Loch Lomond, 80 | A major |
| 23 | Low 2 on A | Happy Birthday, 72 | E minor |
| 24 | Low 2 on E | Silent Night, 72 | E minor |
| 25 | Low 2 on D and G | Winter Walk, 66 | C major |
| 26 | Two octaves of G major | Oranges and Lemons, 90 | G major, 2 octaves |
| 27 | The 4th finger | A Bird Came Flying, 72 | A major |
| 28 | Four notes in a bow | Praise to the Lord, 76 | G major, 2 octaves |
| 29 | A fiddle reel | Soldier's Joy, 80 | D major |
| 30 | High 3 on D | O Come, Little Children, 80 | A major |
| 31 | High 3 on A | Chorus from Judas Maccabaeus (Handel), 76 | E major |
| 32 | High 3 on G | Planxty Irwin (O'Carolan), 80 | A major, 2 octaves |
| 33 | B minor | God Rest Ye Merry, Gentlemen, 84 | B minor |
| 34 | Quick crossings | The Happy Farmer (Schumann), 72 | A major, 2 octaves |
| 35 | Low 1 on A | It Came Upon the Midnight Clear, 100 | D minor |
| 36 | Low 1 on E | Minuet in G (Anna Magdalena Notebook), 96 | F major |
| 37 | Low 1 on D | Londonderry Air (Danny Boy), 60 | B♭ major |
| 38 | D minor | Minuet in G minor (Petzold), 90 | D harmonic minor |
| 39 | A whole minuet | Minuet in G (Petzold), 100 | G major, 2 octaves |

They share the same six days, 16 to 22 minutes each:

| Day | Playing | Reading |
| --- | --- | --- |
| 1, learn | Tune, see the new notes, hold them slowly, the scale, the piece waiting for each note | Name the notes |
| 2, practice | Tune, held notes, the scale, the last lesson's piece, the piece waiting | Name the notes |
| 3, practice | Tune, find it by ear, the scale in a rhythm, the piece slower in time | Name the notes |
| 4 and 5, score | Tune, held notes, the scale in a rhythm, the piece up to tempo | Mini test, 9 of 10 |
| 6, free play | Tune, an old piece, this one again, a song to pick | None |

- **A part a lesson doesn't need is left out**: no new notes, no card. Slurs take the place of held notes in Lessons 11, 18
  and 28, and rhythms start in Lesson 8.
- **Reading asks for the last 8 notes taught**, and by ear the last 4, so new ones come up often.
- **Three pieces are our own**: Four Strings, Long and Short, and Winter Walk, for skills no song brings in alone.
- **The BPMs and the 90% are first guesses**, to change after real playing. They're all in `src/practice/laterLessons.ts`.

What they make do without is ranked under Missing features.

### Picking a lesson

The screen opens on the lesson the player is on, the first with a day left, and locks none. A finished lesson's button goes
on to it. The title keeps two choices, the open lesson and Free quiz, however many lessons there are. What else shows
depends on how many are written, and comes by itself:

| Lessons | What shows |
| --- | --- |
| 1 | Its days. |
| 2 to 12 | A strip of numbers over the days: finished in blue, the open one in gold, the player's own outlined. |
| 13 or more | The strip has each stage's name and slides when it's too long, and **All lessons** joins the title row: every lesson by name with its piece, a panel a stage. This is the app now. |

The 12 is `STRIP_ALONE` in `src/ui/lessons/picker.ts`.

### Built for Lesson 1, and there for every lesson after

- `STEPS`, the tools set up for each step, which days share, and `LESSONS`, in `src/practice/lessons.ts`.
- `lendSettings` in `src/storage.ts`: a step's own settings, never saved over the player's.
- `lessonNotes`: the quiz, the note guesser and Technique can ask for a list of notes.
- Pieces only the lessons use, in `src/content/lessons`.
- Exercises in plans (`src/practice/exercises.ts`), and today's plan on every screen (`src/ui/todayPlan.ts`).

### Adding a lesson

1. A line in `PLANS`, in `src/practice/laterLessons.ts`: its stage, piece and BPM, what's new, its slow exercise and its scale.
2. Its name, and what to do about the new thing in a line, in `src/i18n.ts`, English and Portuguese.
3. Any piece of its own as a JSON file in `src/content/lessons`.

Add it at the end. One put in the middle moves the numbers after it, which the player's progress is saved under, so that
would have to move too.

## Next

### 1. Try Lesson 1 with a real violin

Only made-up sound has been through the lessons so far, and all the others follow this one's rules. To find out:

- Do real plucks count, and does tuning by plucking work?
- Is 90% on 2 days too easy or too hard?
- Is the violin's how-to picture clear enough, or does it need a video like the bow hold's? Would a teacher change the
  bow hold?
- Is 20 minutes a day right?

### 2. Tone check: the trial

Can the app tell a clean bow from a scratchy or whistling one? On the player's own violin and mic, record 10 of each on
the D, A and E strings, and measure them. Only if it tells them apart does it go into the long bows step. The research,
what counts as a pass, and what gets built after are in [tone-check-plan.md](tone-check-plan.md).

### 3. Suggested routine: a playing check

The Calendar's Suggest a routine finds the player's level from past scores: the hardest piece played whole at 90% or
better. Someone with no scores starts from the easiest pieces. To build: a check of a few minutes for them, a short tune
at a time, harder after 90% and easier below it, ending on their level. The mock-up is the "Suggested routine flow" page.

### 4. Free songs: done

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

### 5. A coach: one note after practice

One short note once the day's plan is done, with one button: "Your C♯ was sharp on 4 of the last 5 days. Bars 5–6 of
Minuet are where it shows", then Practice bars 5–6 at 50. It goes in Today's plan, which shows on every screen, and stays
on that day in the Calendar. Not a chat, and not a screen of its own. Not started, and there's no mock-up yet.

1. **Save which bars go wrong.** The log keeps each run's score and each pitch's tuning, but not the bars missed.
2. **Write the note with fixed rules, no AI.** Free, private and works offline, and it may be enough.
3. **Add AI only if the notes get repetitive.** The app still does the measuring. The AI picks from true facts and from
   actions the app can do, and words them, in English or Portuguese. It needs a small Netlify function to keep the key
   secret, and sends a summary of the practice, never the sound. A guess at the cost: 2 cents a note, or well under 1
   with a small model.

After the note, best first: a Why? button on Practice's results, with a likely cause and a fix; a weekly review in the
Calendar, suggesting one change to the routine to accept or ignore; and questions inside a lesson, the easiest to get wrong.

- **What others do**: [Corda](https://aitoolsbakery.com/blog/best-ai-violin-apps/) measures the playing, then an AI words
  one or two points. String AI, in the same comparison, went back from AI to built-in sentences.
- **What to avoid**: [Strava's AI summaries](https://fortune.com/2024/10/11/strava-app-artificial-intelligence-fitness-athletic-memes)
  were criticised for saying the obvious, and sometimes for being wrong. So the note says nothing when there's nothing useful to say.
- **Less help over time**: [a review of 16 practice tools](https://pmc.ncbi.nlm.nih.gov/articles/PMC13717558) warns that
  constant help can stop players listening for themselves.
- **Its limits**: it can't judge tone or posture, so it never claims to.

## Missing features, most useful first

Ranked by how much they'd help the lessons there are, then how many new ones they'd open and how soon a player gets there.
The sizes and the numbers of new lessons are guesses.

| | Feature | Why | Lessons it helps or opens | Size |
| --- | --- | --- | --- | --- |
| 1 | **Slurs and bow directions in pieces** | The staff can draw both, but a piece can't store them. So slurs are only in the slow exercise, and an upbeat can't show its up bow | Helps 11, 14, 18 and 28, and every piece after. Opens slurs across strings and two short notes in one bow | Medium |
| 2 | **Quiz questions on rhythm, bars and keys** | Reading only asks for note names. Half beats, dotted notes, rests, three in a bar and keys are played but never read about | Helps 8, 12 to 16, 26, 33 and 38. Opens reading lessons of its own | Medium |
| 3 | **Tone check** | A scratchy bow scores the same as a clean one, every day of every lesson | Helps all of them, if the trial works | Large |
| 4 | **Pictures for each new skill** | Only the violin and bow holds have one. Placing fingers, crossing, slurs, low and high fingers and the 4th have a line of text, and the fingerboard for new notes | Helps about 20 | Small each |
| 5 | **Loudness as a goal** | How loud it is gets measured, but nothing asks for loud, soft or growing | Opens about 4: loud and soft, swells, phrases, pieces with dynamics | Medium |
| 6 | **Short notes** | A note counts once it's held, so staccato can't be asked for or judged | Opens about 4: staccato, martelé, pieces like Gossec's Gavotte | Medium |
| 7 | **Sixteenths, ties and six in a bar on the staff** | Songs were evened out to fit, and jigs are counted in threes | Helps 19 and 29. Opens about 5, and many more songs | Medium |
| 8 | **Review picked by what's rusty** | The old pieces are always the last lesson's and the one three before, however they went | Helps all of them | Small |
| 9 | **Third position** | Fingering and the fingerboard stop at first position | Opens the next stage, about 10: shifting, scales, Wohlfahrt Op. 45 | Large |
| 10 | **Vibrato meter** | The pitch tracking could show how fast and how wide it is | Opens about 3, best after third position | Medium |
| 11 | **Two notes at once** | The mic follows one note | Opens about 5: double stops, chords, tuning one string against another | Large |
| 12 | **New tunes to read at sight** | Every piece is learned over a week, never met cold | Opens a reading step for every lesson from about 15 | Medium |

After those come positions 4 and 5, three octaves, spiccato and scales in thirds, for years 3 and on.

## What the app can't do

The mic hears notes, not posture or tension. A teacher every month or two covers what it misses, most of all in the first
weeks, when habits form.

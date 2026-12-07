# Orchestra: roadmap

The goal: pick a piece and an orchestra, have the instruments come in one after another, and then join in on your own
part. Orchestra is its own screen: a row of players, each with its part and its own staff or lanes, all moving together
to one clock. Nothing is saved yet; it starts afresh on each visit.

## Done

### 1. The screen

- Players stacked as wide as the screen, each a card: name, part, Staff or Lanes, Mute, Hide, and a bin (hidden for the
  last player).
- Parts: **Tune**, **Thirds**, **Sixths**, **Octave**, **Drone** (`src/music/harmony.ts`). The key is found from the
  tune's notes. Harmony notes get fingers the same way songs do, so the second part can be read and learned.
- Play plays every player at once, at the sidebar's BPM, with the metronome in time. All the staves and lanes follow
  the same beat.
- A change while playing (a part, a player added or removed) starts again from the note it's on. Mute takes effect at
  once.
- More than one player: each is quieter so together they don't distort, and the tune stays a little on top.
- The staff comes first. Each player's staff or lanes is sized for about four bars across, with icons by each part
  and view.
- **Full screen**: the players alone, two filling the window, with Play and what's on the notes.

### 2. Your seat

- **You** marks the seat you play yourself: silent, and picked out in brass. One seat at a time.
- The mic listens while Orchestra is open. Time spent playing counts as practice of the piece, minutes only, as
  played along. The orchestra's own notes and their echo are ignored, so the speakers don't count as you.

## Next

### 3. Entrances

- Each player **comes in at bar N**: an Enters at choice on its card, so the orchestra builds up one player at a time
  before you join.
- Optionally, a count-in for your seat, so you know when you come in.

### 4. More kinds of part

Each one is another choice in a player's part:

- **Echo / call and response**: repeats the tune's last notes in its gaps and rests.
- **Canon**: the tune starting a bar or two later. Only for songs written as rounds, such as Frère Jacques.
- **Chords per bar**: a guess at each bar's chord from the key's three main chords, from the tune's strong beats. It
  makes the next three possible, and would improve Thirds at phrase ends too.
  - **Broken chords**: the chord's notes one at a time in a steady pattern.
  - **Oom-pah**: chord notes on the beats; waltz style in 3/4.
  - **Bass line**: the lowest chord note. Limited on a violin, as nothing goes below the open G.
- **Countermelody**: its own tune, moving when the tune holds. The most musical, and the hardest; where an AI model
  could help.
- **Ornamented**: the tune with folk-fiddle extra notes, slides and trills.

## Later

### 5. Other instruments

- **Viola and cello**, from the same University of Iowa collection the violin recordings came from. A cello can play
  the bass lines the violin can't reach.
- **Plucked (pizzicato)** recordings, for oom-pah.
- Each instrument's part kept to its own range.

### 6. Saving and arranging

- Keep an orchestra for each piece.
- A volume for each player.
- Change single notes in a player's part, on its staff.

### 7. Scoring your seat

- Score your seat as Practice does, with the other players heard through headphones, so the microphone hears only you.

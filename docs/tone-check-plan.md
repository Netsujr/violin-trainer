# Tone check: plan

Tells the player when a bow stroke scratches or whistles. Not started. Step 1 decides whether the rest is built.

## What the research says

- It can be done from sound alone. A violin study by [Giraldo and others (2019)](https://pmc.ncbi.nlm.nih.gov/articles/PMC6427949/) told pairs such as harsh and sweet, or coarse and smooth, apart about 97% of the time.
- That was on the player it learned from. On a different player it mostly fell to 55–65%, little better than guessing. The room and the microphone mattered too.
- So the check has to learn the player's own violin, room and mic. One set of limits for everyone would be wrong too often.
- [Good-sounds](https://archives.ismir.net/ismir2016/paper/000199.pdf) scores single notes on five things: steady loudness, steady pitch, steady tone, rich tone and a clean start. Its scores matched listeners only loosely.
- Neither paper measured whistling on its own. Beginner faults are covered in [Jane Charles's thesis](https://arrow.tudublin.ie/engdoc/29/), whose full text couldn't be opened.

## Step 1: a trial, no app code

Record on the player's own violin, with the mic they practice with: 10 clean, 10 scratchy and 10 whistling long bows on each of the D, A and E strings.

Measure each stroke for:

| Sound | What should give it away |
|---|---|
| Scratch | Noise between the note's overtones, and moments when the pitch detector finds no clear note |
| Whistle | The pitch jumps far above the open string, or the note's lowest part goes missing |
| Unsteady bow | Loudness going up and down during the stroke |

**Go on only if** at least 9 in 10 faulty strokes are caught and at most 1 in 20 clean ones is wrongly flagged, on a second recording made another day. If only one fault passes, build only that one.

## Step 2: one place in the app

Long bows on open strings, in Lessons.

- **Set up once:** the player plays a few good long bows, and the app keeps those as their own clean sound.
- **After each stroke:** one word, "Clean", "Scratchy" or "Whistling", with one tip. Scratchy: press less, or move the bow faster. Whistling: keep the bow on one string, and let it sink in a little more.
- **Never a score or a grade,** and it never holds a lesson back. When it isn't sure, it says nothing.

## Step 3: later, if it proves right

Whole pieces in Practice, marking the notes that scratched. Fingers, string changes, short notes and a backing track all make this harder.

## Limits

- It hears the sound, not the cause. Tips are the usual reasons, not what the player did.
- A new violin, strings, mic or room means setting up again.

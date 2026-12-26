# Rehearsal marks

**Status:** designed, nothing built.

"You can't wait to see the upB: 206 plus 15 is 221." It's right, and nobody thinks like that. In a rehearsal nobody says "bar 206" either. They say
"four before D", because everyone has the same letters in front of them. Clips should have those.

## What music does

- **They go where something changes,** not at even distances. ([Dorico](https://steinberg.help/dorico/v1/en/dorico/topics/notation_reference/notation_reference_rehearsal_marks_general_placement_conventions_c.html))
- **They're close enough together to count from.** The usual advice is every 5 to 20 bars.
- **They're big, bold, and outside the music.**
- **I is skipped,** because it looks like a 1. ([LilyPond](https://lilypond.org/doc/v2.25/Documentation/notation/rehearsal-marks))
- **One added later doesn't move the others.** Between C and D it's C1. ([MuseScore](https://musescore.org/fi/print/book/export/html/39591))

## Stories

### Talking about a moment

**1. Say where, like a person.** The chat says 202-204, and I have to go look up what that was.
*Worked when:* it says "2 to 4 frames before D, their upB", and I know where that is before I click it.

**2. I can say it too.**
*Worked when:* "why didn't I grab at C?" just works, and so does "a bit after C".

**3. How far off was I?** The count is what matters, not which frame of the clip it was.
*Worked when:* numbers are always small, and always from something I can see.

**4. Same letters everywhere.**
*Worked when:* D is the same moment on the timeline, in the chat, on the chart of moves it tried, and in the whole-clip frame data. Also tomorrow.

### Getting around

**5. Take it from D.**
*Worked when:* I click D and I'm there, or go from letter to letter with a hotkey.

**6. Loop from C to D.** That's the part I keep getting wrong.
*Worked when:* one click loops it, and I don't have to drag out the ends.

**7. Where am I?** I'm stepping frame by frame and lost track.
*Worked when:* it says "3 after D" where the frame number is.

### Having the right ones

**8. They're already there.**
*Worked when:* I never have to place them, and they're on the moments I'd have picked.

**9. Not too many.**
*Worked when:* a scenario has about as many as I'd remember, and a 23 second clip doesn't have thirty.

**10. Mine.** The moment I care about is one the app wouldn't pick, like when I chose to jump.
*Worked when:* I press a key and it's marked, and nothing else changes its letter.

### Still exact

**11. Sometimes I want the frame.**
*Worked when:* the number is still there, just smaller.

## Where they go

On the moments you'd remember, in this order when two are too close together:

1. A stock is lost.
2. Someone gets hit or grabbed.
3. An upB, or grabbing the ledge.
4. A hit on shield.
5. A move that hits nothing.

A hit is marked on the frame it hits, and a miss on the frame its hitboxes come out. An upB is marked when it starts. Two are never closer than 24 frames,
so a letter always has room. The rest of a combo often ends up within that, and that's fine.

I tried that on 104 of his games, cut into 6 second pieces like a scenario. Most pieces get 5 to 8. Half of all frames are within 15 of a letter, and 90% are
within 46.

`sheik DL 2.47`, the clip that started this:

| | | Frame |
|---|---|---|
| A | your upAir | 18 |
| B | your fSmash | 70 |
| C | your bAir, misses | 167 |
| D | their upB | 206 |
| E | they come out of upB | 261 |
| F | your fSmash, misses | 303 |
| G | their fAir | 338 |
| H | their dash attack | 373 |

## Designs

**On the timeline**

- **A. Boxed letters** over the line, like in a score. The one you're past is filled in.
- **B. Move names.** No letters to learn, but they run into each other, and there are two fSmashes.
- **C. Sections.** The line becomes blocks. Easy to click, but it's a different timeline, and it says the letter is a stretch when it's a moment.

**Pick:** A. Point at one for its name. Click goes there, Shift click loops to the next.

**In the chat**

- **A. Letters only.** Shortest, but you have to look every one up.
- **B. The name once, then the letter.**

**Pick:** B. The chart of moves it tried gets the letter too, instead of 195 and 211.

**The frame number** says what it is on a mark, and how far after it in between. The frame itself stays beside it, smaller.

It's always "3 after D" and never "D +3", because +3 already means plus.

## My order

1. Finding them, the timeline and the frame number (4 to 9, 11).
2. The chat: Claude gets the letters with the list of what happened, and writes with them (1 to 3).
3. Your own (10).

## Not decided

- Whether anything 40 or more frames from a letter should be a count at all, or "halfway from B to C".
- Long D-pad right clips. 24 frames apart is too many letters there, so probably no more than 12 a clip.

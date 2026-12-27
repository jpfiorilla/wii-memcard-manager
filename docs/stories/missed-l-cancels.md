# Missed L-cancels

**Status:** built (1.25.0): A, with the stripes from C. Not built: 8, over all your games.

The app has always known which landings were L-canceled, but only Claude gets told. In the player, a missed one looks like a landing that takes a while.

## Stories

### While it plays

**1. I missed one.**
*Worked when:* I notice without pausing and without looking away from my character.

**2. That's why I got hit.**
I blame the approach, when really I was stuck 8 frames longer than I needed to be.
*Worked when:* I can see I'd have been able to act by the time they got me.

**3. I hit it.**
*Worked when:* nothing shows up. I hit most of them, and I don't need to be told each time.

### While it's paused

**4. Was I early or late?**
They're opposite mistakes, and "missed" doesn't tell me which one to fix.
*Worked when:* it says so, and by how many frames.

**5. Did I even press it?**
*Worked when:* forgetting looks different from bad timing.

**6. What did it cost me?**
*Worked when:* I see how many frames of lag an L-cancel would have cut, and which ones.

### Around it

**7. They missed theirs.**
That's my opening.
*Worked when:* theirs show up too, in their color.

**8. Which way do I usually miss?**
One is an accident. The same one every time is something to practice.
*Worked when:* Claude can tell me over all my games, not only this clip.

## What the replays say

101 of his games: 2,111 aerial landings that could be L-canceled, 1,711 hit (81%), 400 missed. About 4 misses a game, so showing every one won't clutter anything.

| | |
|---|---|
| Late | 179 |
| Early | 156 |
| Never pressed, from the start of the aerial to the end of the lag | 47 |
| Can't tell | 18 |

**100 of the 400 were exactly 1 frame late**, and 134 were 1 or 2. Of the early ones, 31 were 1 frame early.
56 times he was hit or grabbed before the lag was over.

## How it's counted

L, R or Z works from 6 frames before landing to the frame you land, 7 in all. `1 late` is the frame after that. `1 early` is the frame before it.

- **Pressed in hitlag,** it counts from hitlag's last frame. Pressed before, hitlag doesn't wait for it.
- **Light presses count,** from 30% of the trigger.

The replay says whether each one was hit or missed, so this can be checked: it agrees on 1,704 of his 1,711 hits and 394 of his 400 misses.
For the people he played, that's 1,964 of 1,968 and 289 of 321. When a press looks on time and the replay says it wasn't, it only says `Missed L-cancel`.

## Designs

All of them use the same moment: `sheik BF`, a fAir L-canceled 1 frame late. Landing takes 15 frames instead of 7, and on the 12th Sheik has him grabbed.

- **A. At your feet.** `1 late` where you landed, for as long as you're in lag. Paused, there are the 7 frames you had and the one you pressed on. Answers 1, 3, 4, 5 and 7.
- **B. The lag you added.** You go grey for the frames an L-cancel would have cut, and it counts them. Answers 1, 2, 6 and 7.
- **C. In frame data.** The landing bar has stripes from where an L-cancel would have ended it, and says `1 late` beside the move. Answers 2, 4, 6 and 7, but only with frame data on, and not where you're looking.

**Pick: A, with the stripes from C.** Early or late is what you can fix, so that goes where you're looking. What it cost is for when you're already reading frame data.
B says how bad it was without saying what to do about it, and grey would be one more color to learn on the characters.

## What's built

- **Under their feet, for the whole lag:** `1 late`, `3 early`, or `No L-cancel` when it was never pressed. Pink is you, blue is them. L-cancels that worked show nothing.
- **Paused:** the 7 frames there were, and the one it was pressed on. The words don't move when you pause.
- **In frame data:** stripes over what an L-cancel would have cut, for the current move and the whole clip.
- **Turned on and off with plus/minus** (P), since both are about when you can act.
- **Exported** along with plus/minus, and Claude reads the same thing the player says.

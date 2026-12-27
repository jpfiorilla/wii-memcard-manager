# An eye for the game

**Status:** built, except 11 and 12.

The point of having Claude in here is that it gets better at seeing Melee, not only at reading a clip.

It started with falcon PS 0.16. You told Claude that reverse fAir is often used there and to remember it. It said it couldn't. It could have:
notes exist, but only when the menu under the box is on "This clip and your notes", and it never said so. It also couldn't tell you whether the
fAir would have reached.

## Stories

### It remembers what I teach it

**1. Remember that.**
*Worked when:* it offers what it understood, in one sentence, and I press Remember. It works on "This clip" too, because I'm the one saving it.

**2. That's not what I meant.** *Worked when:* I can fix the words before it's saved, and later.

**3. It uses it.** *Worked when:* the next clip like this one, it brings up reverse fAir without me.

**4. I was wrong, or only right sometimes.** *Worked when:* it tries what I said on the clip first and tells me what came out, and I still decide.

### It can try things

**5. Would that have hit?** *Worked when:* it puts the real hitboxes where I really was and checks, on every frame I could have pressed it.

**6. How close was it?** *Worked when:* clipping a hand and hitting solid don't look the same.

**7. What else was there?** *Worked when:* I see every aerial at once, and which ones were there the longest.

**8. Show me.** *Worked when:* I see the other me on the stage, and can't mistake it for what happened. This is the first piece of the alternate universe.

**9. They'd have done something else.** *Worked when:* it says it assumes they keep coming the way they did, and stops where the real hit changes that.

### It gets better, and stays better

**10. Don't forget it.** *Worked when:* every correction is also a question we can ask again whenever something about Claude changes here.

**11. Is it learning, or repeating me?** *Worked when:* we also ask about a clip it was never corrected on.

**12. How often does that work?** *Worked when:* it finds the same spot in my other games and counts.

## How far to trust it

Every move that was really pressed in 8 games was tried the same way, and compared with what the game did:

| It says | Times | It really hit | |
|---|---|---|---|
| hits | 234 | 213 | 91% |
| barely hits | 95 | 76 | 80% |
| too close to say | 93 | 51 | a coin flip |
| misses | 382 | 0 | never wrong |

- When it hits, it's on the right frame about 4 times in 5, and within one frame 9 times in 10.
- Hits on shield: 78 of 83 found.
- Not in the table: 137 where the clip went another way first, like getting hit or landing. Then it says it can't tell.
- **From a walk, a turn or a landing:** it used to only try grounded moves from standing or crouching. Checked on every grounded move in 104
  games: out of a walk, 188 of 198 it said hit did (95%), 68 of 87 barely hits (78%), and 256 of 257 misses. They slide from the speed they had.
- **fSmash turns around.** The C-stick does that in the game, so it's tried facing the other player. Before, it was tried whichever way you faced.
- **Left out:** grabs, which came out wrong more often than right.
- **Specials:** Marth neutralB, sideB and upB, Shine and Rest, moved the way 427 replays say the game moves them. On every one that was
  really used in 104 games, it was right about 368 of 390 it said hit (94%), 70 of 96 that barely did (73%), and 1,587 of 1,600 misses. The
  shieldbreaker was only released right away 21 times, and one of those was wrong. The others can be looked up but not tried: nobody has
  worked out how they move.
- The outlines aren't exactly the hurtboxes, which is where most of the wrong ones come from.
- It says whether it hits, not where it sends them. There's no damage or knockback in the app yet.

In falcon PS 0.16: the real dAir pressed on 212 hits on 218, and it says so. Reverse fAir barely hits on 211 and 212. bAir hits on every frame from
204 to 212.

## Decided

- **Remembering is a button, at every level.** Claude offers one sentence, and only Remember saves it.
- **About the game or about you.** What you teach it about the game goes along with every question. How you play is only used on "your notes" and up.
- **Every correction is a question.** Remember on a correction, or marking an answer wrong with a reason, keeps the question, its clip and what you said,
  on this computer. `npm run test:chat -- askAgain` asks them all again, on Claude Code or an API key, and a second Claude checks each answer against what you said.
- **A what if can't pass for what happened:** striped with a white edge, the real one faded, and named "What if".
- **The chart is a timeline,** so you can drag along it.

## Left

1. Asking about clips it was never corrected on (11).
2. Finding the same spot in other games (12).
3. Where it sends them, from FightCore's numbers.
4. Trying moves from the Claude app.

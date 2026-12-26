# An eye for the game

**Status:** stories and first looks. Not built.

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

## Can it be done?

Tried on falcon PS 0.16, with what the app already has: hitboxes from libmelee, the outlines, and the replay.

- **Your real dAir:** pressed on 212. The game has it hitting on 218, and so does this.
- **Reverse fAir:** pressed on 211-214 it goes 1 to 2 units into his hand. Earlier, nothing. All its hitboxes are in front of you, so they have to be
  right on top of you.
- **bAir:** solid on every frame from 204 to 212, and out as early as 210.

What it doesn't know: the outline isn't exactly the hurtboxes, so anything under 2 units is called a clip and not a hit. There's no damage or
knockback in the app yet, so it says whether it hits and not where it sends them. One clip checked so far.

## Order

1. Remembering (1-4), and the questions to ask again (10). The app already has a set of those, so it's adding to it.
2. Trying moves (5-9).
3. Where it sends them, from FightCore's numbers.
4. Finding the same spot in other games (12).

Sorting notes by situation can wait. There are few enough for Claude to read them all.

# Alternate universe

**Status:** stories only. Not designed or built.

Claude tells you what you should have done. Then you watch it happen: same clip, same opponent, and from that frame on you
take the other line.

The clip that started this is sheik DL 1.22. You could both act on 302. You dashed right, away from them, and your fAir came
out too late. Claude said to dash left, jump on 306 and upAir. That puts hitboxes out around 314, 3 frames before their fAir on
317. On paper it's in time. Does it reach? That's what you want to watch.

## Stories

### Watching it

**1. Show me.**
I read the advice and can't picture it.
*Worked when:* I press one button under the answer and the clip plays, with Marth doing what Claude said from 302.

**2. Where did it split?**
*Worked when:* the timeline forks on that frame. I can tell at a glance which side I'm watching, and jump back to what
really happened.

**3. Both at once.**
*Worked when:* the Marth from the game is still there, faint, so I see the two of us go different ways.

**4. Does it even reach?**
*Worked when:* it hits or it doesn't, because of where everyone really is. It isn't drawn to make Claude look right.

**5. It didn't work.**
The advice was wrong, or a frame too slow.
*Worked when:* Claude finds that out before I do, and says so or tries something else.

**6. Frame by frame.**
*Worked when:* everything in the player works the same in there: hitboxes, frame data, controller inputs, scrubbing.

### Being straight about it

**7. That's not what they'd do.**
If I was under them, Sheik might have drifted or airdodged.
*Worked when:* they do what they really did up to the hit, and it's clear that's the assumption.

**8. What about after the hit?**
*Worked when:* it stops where the app stops knowing, instead of making up a combo.

**9. Don't mix it up with my clips.**
*Worked when:* it can never pass for something that happened. It's marked in the player and in anything I export.

### My turn

**10. What if they had airdodged?**
*Worked when:* I ask in the chat, and get that universe too.

**11. No, I mean this.**
I have my own idea.
*Worked when:* I say "wavedash back, then fAir", and watch mine.

**12. How do I press that?**
*Worked when:* I see the inputs on the controller, on the frames they happen.

**13. Now let me try.**
*Worked when:* one press puts it on the memory card. In TM:CE I start on 302 with the same Sheik in front of me, I can watch
the good version there, and then do it myself.

## How

Claude writes the plan as moves on frames: dash left 302, jump 306, upAir 310. The app turns that into real controller inputs,
the same kind scenarios are already made of. Then something has to play them.

| | Played by | How true is it | What's missing |
|---|---|---|---|
| **In the player** | The app works out where Marth goes | As good as our math, up to the first hit | Running, jumping and falling for each character |
| **In TM:CE** | Real Melee, on your Wii | Exactly right, knockback too | Writing Claude's inputs into the scenario |

**What we already have**

- **The clip from any frame.** The scenario maker builds a savestate and both players' inputs from a replay, for a stretch
  that starts where we choose, as long as it's a frame it can start on.
- **Two of you.** TM:CE has 6 recording slots for each player, plays yours back, and lets you pick which one. One could
  hold what you did, and one what Claude said.
- **A Sheik who reacts.** Your TM:CE fork has CPU Takes Over After Hit. Set to 1, they replay their inputs until
  your first hit, then DI, tech and recover like a CPU. It has to be set, since the default waits for the inputs to run out.
- **The picture.** Outlines, hitbox positions and frame data for every move are already in the app.

**How we'd know the math is right:** play your own inputs through it, on the clips you already have, and compare with where
you really went. If it can't redo what happened, it has no business showing what didn't.

**The order I'd go in**

1. Test that math on your Marth clips, before anything has a button.
2. In the player: one alternate line, up to the first hit or miss.
3. Send it to the card, to watch and then try.
4. Other characters, "what if they had", and lines of your own.

If the math doesn't hold up in 1, TM:CE still works, because real Melee does it for us.

## Doesn't work yet

- **Past the first hit in the player.** We don't have damage or knockback for moves. TM:CE does.
- **Anything where they'd react.** Nobody knows what they'd have done. Asking for a few versions is as close as it gets.

## To decide

1. **What do you press?** I like "Alternate universe" under the answer, only when the advice is something it can play.
2. **Is picking a slot in the TM:CE menu quick enough?** That already works. A button to flip between what you did and the
   other line would be a change in your fork.

Goes with "Claude points at things" (#54), and replaces the standing ghost in story 6 there.

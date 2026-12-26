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
*Worked when:* the solution is already in the scenario on my card. In TM:CE I pick its slot, watch it with the same Sheik in
front of me, and then do it myself.

**14. More than one answer.**
Claude has two ideas, and I have one.
*Worked when:* up to 4 solutions live in the same scenario, and I flip between them and what I did without leaving the clip.

**15. I open it again next week.**
*Worked when:* the solutions are still there, named by what they are: "dash left, upAir". I don't have to find the chat they
came from.

**16. That one was bad.**
*Worked when:* I delete one solution and the scenario and the others stay.

## How

Claude writes the plan as moves on frames: dash left 302, jump 306, upAir 310. The app turns that into real controller inputs,
the same kind scenarios are already made of. Then something has to play them.

**The solutions live in the scenario itself,** in your recording slots 3 to 6. Slots 1 and 2 stay what really happened.

| Your slot | What's in it |
|---|---|
| 1, 2 | What you did, as now |
| 3, 4, 5, 6 | A solution each: your own inputs up to the split, then the new line |

Since every solution starts out the same as what you did, the scenario starts where it always has, and nothing else in the
file changes. Sheik keeps using her slots 1 and 2 for all of them. One file is everything: put it on the card and the
solutions go with it.

| | Played by | How true is it | What's missing |
|---|---|---|---|
| **In TM:CE** | Real Melee, on your Wii | Exactly right, knockback too | Writing slots 3 to 6 |
| **In the player** | The app reads the same slot and works out where Marth goes | As good as our math, up to the first hit | Running, jumping and falling for each character |

**Showing them in the app:** a row over the timeline, only when a scenario has solutions: "What happened", then each
solution by name. Number keys switch between them on the same frame, so flipping shows the difference. The new line
branches off the timeline where it splits, and Marth from the game stays, faint.

**What we already have**

- **The clip from any frame.** The scenario maker builds a savestate and both players' inputs from a replay, for a stretch
  that starts where we choose, as long as it's a frame it can start on.
- **Two of you.** TM:CE has 6 recording slots for each player, plays yours back, and lets you pick which one. The scenario maker fills the
  first 2 with what happened, and the library it uses can write all 6 separately.
- **A Sheik who reacts.** Your TM:CE fork has CPU Takes Over After Hit. Set to 1, they replay their inputs until
  your first hit, then DI, tech and recover like a CPU. It has to be set, since the default waits for the inputs to run out.
- **The picture.** Outlines, hitbox positions and frame data for every move are already in the app.

**How we'd know the math is right:** play your own inputs through it, on the clips you already have, and compare with where
you really went. If it can't redo what happened, it has no business showing what didn't.

**The order I'd go in**

1. Write a solution into slot 3 and watch it in TM:CE. Real Melee does the math, so this can't be wrong about where Marth goes.
2. Test our own math on your Marth clips.
3. In the player: the row, the branch and the faint Marth, up to the first hit or miss.
4. Other characters, "what if they had", and lines of your own.

If the math in 2 doesn't hold up, 1 still works.

## Doesn't work yet

- **Past the first hit in the player.** We don't have damage or knockback for moves. TM:CE does.
- **Anything where they'd react.** Nobody knows what they'd have done. Asking for a few versions is as close as it gets.

- **Solutions you record on the Wii.** TM Sync only tells the app which scenarios are on the card, not what's in them. Bringing
  yours back would be new.

## To decide

1. **What do you press?** I like "Alternate universe" under the answer, only when the advice is something it can play.
2. **Is picking a slot in the TM:CE menu quick enough?** That already works. A button to flip between them would be a change
   in your fork.
3. **What about Random?** If your slot is on Random, solutions would come up mixed with what you did. The slot chances in
   TM:CE can keep them out.

## Decided

- Solutions go in slots 3 to 6 of the same scenario, and the app can show them too.

Goes with "Claude points at things" (#54), and replaces the standing ghost in story 6 there.

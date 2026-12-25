# Claude points at things

**Status:** stories only. Not designed or built.

Asked what Marth should have done, Claude said: "This jump tops out around y 65 on 231, while they're still up at y 127."
That's true, and it means nothing to a person. The picture is right there, so Claude should draw on it.

## Stories

### Seeing what it means

**1. You weren't going to reach them.**
Claude says my jump couldn't get there. I want to see by how much.
*Worked when:* a dotted line crosses the stage at the top of my jump, another at where they are, and I see the gap.

**2. Which spot?**
Claude says "going left there" or "past the ledge".
*Worked when:* the spot is marked on the stage. I never work out where it means from words.

**3. Where was I heading?**
I drifted the wrong way, or fast fell too early.
*Worked when:* a dotted path shows where I went over those frames, and where they went at the same time.

**4. How far was that?**
I was out of range, or thought I was.
*Worked when:* a ruler runs between us, and I can compare it with how far my move actually reached.

**5. What angle did that send me?**
I want to know if my DI did anything.
*Worked when:* the protractor comes out where I got hit. It shows the way I went and the way I was holding.

### What I could have done

**6. Show me the other option.**
Claude says I should have stayed on the platform.
*Worked when:* a ghost of me stands there while the clip plays, so I see how it lines up with them.

**7. Was that real or a guess?**
What happened is in the replay. What would have happened isn't.
*Worked when:* I can tell them apart without reading. Measured things and "what if" things never look the same.

### Not getting in the way

**8. One thing at a time.**
The answer mentions six moments.
*Worked when:* I only see the drawing for the part I'm reading, never all six on top of each other.

**9. I just want to watch.**
*Worked when:* pressing play or going somewhere else clears it, and I get it back from the answer.

**10. I scrubbed a little.**
I step a few frames either way to check what it said.
*Worked when:* the line for the top of my jump stays put, so I can watch myself come up to it.

**11. It's off screen.**
It means a spot the camera isn't showing.
*Worked when:* the camera makes room for it, without jumping.

### Going further

**12. I'll point, you answer.**
I don't know how to describe the spot.
*Worked when:* I click or drag on the stage, ask "could I have covered this?", and Claude knows what "this" is.

**13. Show a friend.**
*Worked when:* I export that part and the drawing is in the video.

**14. It was wrong.**
*Worked when:* marking an answer wrong covers its drawing too.

## How

**Claude picks what to point at, and the app draws it.** Claude would say "the height of You on 231", never "y 65". The app
finds that in the replay and draws it there, so a line can't end up in the wrong place. If Claude names something that isn't in
the clip, nothing gets drawn.

| Tool | For | Stories |
|---|---|---|
| Line across | How high or how far out someone got | 1, 10 |
| Marker | A spot on the stage | 2 |
| Path | Where someone moved over some frames | 3 |
| Ruler | The gap between two things | 1, 4 |
| Protractor | A launch and the DI on it | 5 |
| Ghost | Standing somewhere else instead | 6 |

The words in the answer that a drawing belongs to become a button, the way frame numbers already are.

**What we have:** where both of you are on every frame, where the hitboxes are, stick inputs, stages and platforms. That's
enough for all six. We don't have knockback, so the protractor can show which way you went, not where different DI would have
sent you. The ghost can only stand still for the same reason: we can't play out a jump you didn't do.

**First:** the line, the marker and the ruler. They fix the answer that started this.

## To decide

1. **When does it draw?** I'd say when you click the words, like a frame number, so the player never changes by itself.
   The other way is drawing the main one as soon as the answer lands.
2. **What do guesses look like?** Dotted already means invulnerable on a character, so a ghost needs its own look. I'd say
   very faint and solid, with a "?" over it.
3. **Any numbers on the ruler?** I'd say no, and compare it with something you know instead, like how far fAir reaches.

## Already done, from the same answer

- Claude is told never to answer with coordinates.
- The player shows the frame number, so "231" is something you can find.

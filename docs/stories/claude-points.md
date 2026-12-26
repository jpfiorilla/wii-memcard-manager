# Claude points at things

**Status:** built, except for what's listed under Built.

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

## Decided (December 25, 2026)

- **Look:** "Measured", out of three on the design canvas: faint grid, dotted lines in both colors, a ruler.
- **When:** on a click, like a frame number. Clicking again or going elsewhere takes it away. Pausing and stepping frames don't.
- **It moves.** The player plays the way there at half speed with the drawing following along, waits on the moment, and goes
  round again. A path draws itself behind them, and the protractor comes out on the hit.
- **It points every time.** Every move, moment and place an answer talks about is a link. "Where the dTilt had just worked"
  plays that dTilt with its hitboxes and marks where it hit. The app checks, and sends an answer back once if it missed any.
- **"Here" always points.** If Claude doesn't say where, it's where you both were on the frame you asked on.
- **Ruler:** counts in heights of your own character, like "1⅓ Marths".
- **Ghost:** its own thing now, see the alternate universe stories.

## Built

Stories 1, 2, 3, 5 and 8 to 11: line, marker (six named places), path, ruler and protractor. Most of 4: the ruler counts in
characters, but doesn't show how far a move reaches. What Claude can ask for is in
`src/components/preview/marks.ts`, and `electron/main/chat/prompt.ts` tells it how. Not built: guesses (6 and 7, now the
alternate universe stories), pointing yourself (12), drawings in exported videos (13), and marking an answer wrong taking its
drawing away (14).

## Already done, from the same answer

- Claude is told never to answer with coordinates.
- The player shows the frame number, so "231" is something you can find.

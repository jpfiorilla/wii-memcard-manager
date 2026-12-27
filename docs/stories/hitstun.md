# Seeing hitstun

**Status:** built. The smoke came out again, see the end.

Hitstun is the most important thing on the screen during a punish, and right now it's a word and a small bar in the corner.
Your eyes are on the characters, so it should be on the characters.

## Stories

### While it plays

**1. Are they still stuck?**
I'm watching a combo at full speed.
*Worked when:* I can tell someone is in hitstun without looking away from them.

**2. How much longer?**
Being in hitstun and being about to get out of it are different situations.
*Worked when:* I can see it running out on the character, and I see the moment it's gone.

**3. That one sent them.**
A jab and an fSmash look the same for the first few frames.
*Worked when:* a big hit looks big, the way the smoke does in the game.

### While it's paused

**4. Where will they be?**
I want to know if I could have followed up.
*Worked when:* I see the rest of the way they went, and where they were on the first frame they could act.

**5. How long do I have to get there?**
*Worked when:* I can count the frames left along that path, and it says which frame they can act on.

**6. What if they'd DI'd the other way?**
What they did is one option. A follow-up has to cover the others too.
*Worked when:* I see everywhere DI could have sent them, and where in it they actually went.

### Not getting in the way

**7. Who's who?**
*Worked when:* I never lose track of which one is me, even when we're both in hitstun.

**8. It's a trade.**
*Worked when:* both of us can show it at once and it still reads.

**9. Tiny hits.**
A few frames of hitstun shouldn't set off fireworks.
*Worked when:* weak hits only get the color, and the rest is for hits that send someone.

**10. Hitstun ended early.**
They landed, teched, or got hit again.
*Worked when:* what's drawn stops where it really stopped, not where the number said it would.

## Design

| Part | When | Stories |
|---|---|---|
| **A. Drain:** they fill with orange, and it drains as hitstun runs out | Always | 1, 2, 7, 8 |
| **B. Smoke:** a trail behind them, bigger for harder hits | Tumble or more | 3, 9 |
| **C. Arc:** dots to where they can act, a big one every 10 frames, and an outline of them there | Paused or stepping | 4, 5, 10 |
| **E. DI range:** everywhere DI could have sent them, ending in a curve where they'd be able to act | Paused or stepping | 6 |

**The proposal is all four.** While it plays you get A and B. Pause and C and E come in too. (D in the pictures is A, B and C
without the DI range, from before it was in.)

**Does the arc have to be a cone?** No. This is a replay, so the rest of the way they went is known, and that's one line.
The cone answers a different question, "what if they'd DI'd differently", and that's E. It bends, because gravity does.

**Can the DI range be trusted?** Yes, as a guide. Played forward from the launch, it ends within 2 units of where they really
went for most launches in the test clips, and never more than 3: past that, a platform, a wall or a ledge got in the way,
and the range isn't shown. (Marth is about 19 units tall.) It starts from where hitlag left them, so the SDI and ASDI they did
are in it, and other SDI and ASDI aren't. It lands them on the floor, but doesn't know about platforms and walls.
Gravity and fall speed for every character are from SmashWiki.

**Same orange everywhere.** It's the color the word "Hitstun" and hitboxes that connect already have.

## Decided (December 25, 2026)

- **The DI range is in.** It has important information.
- **All four parts, and the arc and DI range only when stopped on a frame.** While it plays they'd give away what's next.
- **No button for it.** Like invulnerability, it's part of the picture. Exported videos have the color.

## Changed (December 27, 2026)

- **There's a button for DI.** It shows the arc and the DI range while it plays too, and the camera pulls back in time for them. Off, they're
  there when it's paused, like before. Exported videos have them when it's on and they're set to show what you see.

## Changed (December 26, 2026)

- **The smoke is gone.** It looked good and said nothing you could use. What replaces it is in the plus and minus stories.

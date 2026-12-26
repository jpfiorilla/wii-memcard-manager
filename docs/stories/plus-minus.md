# Plus and minus

**Status:** first looks drawn, after D-pad right clips. Not built.

After a move hits, gets shielded or whiffs, one of you can act first. Plus is how many frames you have before they do. Minus is how many they have
before you.

## Stories

**1. Was that safe?** I dTilt a shield. *Worked when:* I see −7 without counting.

**2. Whose turn is it?** *Worked when:* I can tell at a glance who can act and who is stuck, on any frame.

**3. What does −7 mean?** *Worked when:* I see the 7 frames, not only the number. A grab comes out on its 7th frame, so −7 is where grabs start to work.

**4. I hit them and got nothing.** *Worked when:* it shows I was plus, and how much of it I used up before I did something.

**5. They had it and didn't take it.** *Worked when:* it shows their turn passing, so I know I got away with one.

**6. Same move, different number.** *Worked when:* a late or early hit shows its own number, because it's counted from this clip and not from a chart.

**7. Ask Claude.** *Worked when:* it uses the same number the player shows.

## The one in the designs

`roy BF 2.11`. You dTilt Roy on shield on 349. Roy can act on 359 and you can act on 366, so you're −7. Roy waits all 7 frames, then grabs.

## How

The app already knows the first frame each of you can act (`freeAt` in `electron/main/chat/events.ts`). Plus or minus is one minus the other.

## Designs

- **A.** Two bars, and the gap between them.
- **B.** The number comes off each character.
- **C.** Whose turn it is, along the timeline.

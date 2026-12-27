# Pokemon Stadium changes

**Status:** built.

In samus PS 1.32 you both stand above the stage, because it's really on the grass or the rock and the picture only knew the flat one.

## Stories

**1. What are they standing on?**
*Worked when:* fire, grass, rock and water are there, with their platforms, walls and slopes, and everyone's feet are on them.

**2. It's changing under us.**
*Worked when:* it goes down and comes up on the same frames as in the game.

**3. He's on the windmill.**
*Worked when:* the sail is under him.

**4. Ask Claude about it.**
*Worked when:* Claude knows which one is up, and that the floor isn't always at 0.

**5. The ones I already have.**
*Worked when:* old scenarios and clips get it too, as long as their replay is still there.

## How it works

- Slippi has written down when Stadium changes since 3.18. Older replays, and frozen Stadium, stay flat.
- The shapes are the game's own collision. The art isn't, so there's no burning house behind its roof.
- Every transformation is one shape. Going down, it's squashed to 5% of its height in 120 frames. The next one starts at 5% and 10 units under the
  floor, and grows to all of it in 120 frames.
- The windmill turns half a degree a frame around (-45, 51), from the frame it starts to come up.

**Checked:** 204,000 frames of someone standing on Stadium, in 19 games. 99.9% have something drawn within 0.15 units of their feet. The rest are nearly
all on platforms in their last moments above the floor.

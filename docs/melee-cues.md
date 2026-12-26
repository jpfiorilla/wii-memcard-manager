# Melee cues

The main goal of this app is edification. You should come away knowing the game better, even from parts you
never stopped to think about.

So the UI borrows how Melee feels, in its own look. You see a cue here, then see it in the game, and connect
the two without being told.

## Rules

1. **Borrow the behavior, not the art.** Stripes for shieldstun, yes. Melee fonts, menus and HUD art, no.
2. **It has to teach something true.** A cue shows up on the same frames as in the game, for as long as in the
   game. If it's only decoration, leave it out.
3. **Keep it chill.** You should feel it more than notice it. It never makes a name or number harder to read.
4. **It runs on the clip's clock.** Pause, and it holds still. Step a frame, and it moves a frame.
5. **One meaning each.** Stripes only ever mean shieldstun.
6. **Never explained in the UI.** If it needs a tooltip, it isn't working. The words are still there for anyone
   who can't see the cue.

## Cues

| In Melee | Here | What it teaches | Status |
|---|---|---|---|
| Shieldstun stripes on the character | Soft violet stripes on the shieldstun line | How short shieldstun is | Built |
| Percent shakes for 10 frames when you're hit, harder for a bigger hit | Percent does the same, much smaller | How hard each hit was | Built |
| Both characters freeze in hitlag | The frame count freezes too | Hitlag isn't part of the move | Built |
| Invul turns green in the debug collision view | Green name and green frames | When you can't be hit | Built |
| Characters shake while charging a smash | The line shivers while the charge holds the move | A charge holds the move in place | Built |
| Double jumps leave a ring at their feet | A filled white burst on the first frame only, then a ring that spreads and fades for 17 more | Which frame the jump came out on | Built |
| Percent gets darker as it climbs | Nothing. Pink and blue already mean you and them | | Leaving it out |

## Going forward

For each new feature, ask: how does Melee already show this? If there's a cue, use its timing and draw it our way.
If there isn't one, keep it plain.

The timings come from the Melee decompilation and from your replays. The stripes come from you.

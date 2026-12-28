# What they held for DI

December 27, 2026. The DI display shows where a hit sent them and everywhere it could have. It doesn't show the reason: which way they were
holding the stick when it counted.

That's one frame. DI is read from the control stick on the last frame of hitlag, and nothing before or after it matters.

**Built December 27, 2026: A.** `src/components/preview/diStick.ts`.

**Changed December 27, 2026:** the stick was huge and too much to have on all the time, so the DI button has three settings: off, on, and on with the
stick. A click or D goes to the next one. It's also about two thirds the size it was. The word "DI" is gone from the range for good.

## Stories

1. When I hit someone, I see exactly which way they held, so I learn what they do and what it does to my follow-up.
2. When I get hit, I see what I held, so I know if I DI'd the way I meant to.
3. I see where to hold for the most DI, because it isn't left or right: it's straight across the way the hit sends you.
4. I can tell no DI from bad DI. Both go the same way, but one is a habit and the other is a mistake.
5. I read it at full speed. It's there from the hit until they can act.
6. It stays out of the way: no new button, no numbers.

## Looks

| | What it is | Good | Bad |
| --- | --- | --- | --- |
| **A. Stick over them** (pick) | The stick in its gate over their head, with a mark on each side where it's the most DI | It's the thing in your hand, so there's nothing to learn. The marks teach DI by themselves | One more thing over a head, near plus/minus |
| B. Arrow | An arrow from them, the way they held | The biggest and quickest to see | Looks like the way they're going, which it often isn't. Can't show no DI |
| C. Stick around them | The gate around where they got hit, with a line for the way the hit sends them | Shows why it worked | Covers both characters |

## A, in detail

- The same stick as the controller display, so they're the same thing to you.
- It replaces the word "DI" at the edge of the range.
- In the middle means no DI. On a mark means all of it.
- It's part of the DI button (D), and shows when paused like the rest of it.
- It goes with them, and moves aside when plus/minus is over the same head.
- It's still there when the range can't be worked out, without the marks.
- ASDI (the C-stick, or the same stick) isn't in it. That's a different idea, and could be a small dot on the gate later.

# Peach's float

December 28, 2026. **Status:** built: C, and D while she still has it.

The [drift cone](drift.md) only shows once Peach is out of jumps and float. Until then she can do one thing nobody else can: stop falling. This is about what that
changes, and about where it's safe to be while she does it.

## Stories

1. I sent her up. I see whether she still has float, because then she doesn't have to come down to me.
2. She still has it, and I see how far to each side she could get without losing any height.
3. She's floating, and I see where she can hit me before I could react. I stay out of it, or I go in on purpose.
4. She floats at me, and I see from how far away I should have started my own move.
5. I'm above her head, and I see that nothing of hers gets there.
6. She lands on me with an aerial out of float. I see I was already in range when she started to float.
7. She used it up. It goes back to the normal cone, and I know she's coming down.

## What's true

From the game's code (`ftpeachfloat.c`, `ftpeachfloatattack.c`, `ftpeachfloatfall.c`):

- In float she stays at exactly the height she started at. Sideways it's her normal drift.
- She gets it back on the ground and nowhere else. She can start it any time she's falling, or while still going up by holding down.
- Out of float she can do an aerial or a special. No jump, no airdodge.
- Letting go of jump during an aerial drops her with the aerial still out. Letting go without one, she can't do anything until a short animation is over: 5 frames nearly every time, and she hardly falls during it.

From 17 games of Marth against Peach, with 708 floats:

| | |
| --- | --- |
| Where she was 15 and 30 frames into drifting in float | Inside what the numbers say on all 15,250 frames, at the same height |
| How long until she does an aerial | Half of them within 10 frames, 70% within 15 |
| Floats longer than 100 frames | 14. Running out hardly ever matters |

**Her range** is everywhere a float aerial could hit within 15 frames, which is the reaction time the app already uses. It has her drift in it, and dropping with an aerial. From
standing still that's about 20 units in front of her, 18 behind, 17 over her feet and 14 under them. Of the frames within 15 of one of her float aerials hitting Marth, he got hit inside of it on 397 of 406.

- **fAir isn't in it.** It hits on frame 16, so it's the one you can react to.
- **Nothing goes over her head.** 17 units over her feet is about as tall as she is, and she can't go up.

It matters where Marth is when she starts to float:

| When she starts to float | She hits next, within half a second | Marth does | Neither |
| --- | --- | --- | --- |
| Marth is in her range | 51 | 22 | 95 |
| He isn't | 43 | 49 | 449 |

## Looks

While she's floating:

| | What it is | Good | Bad |
| --- | --- | --- | --- |
| A. Line | Where she can drift to at that height. The thick part is where she is in 15 frames | The least there could be. Says what float is: she isn't coming down | Nothing about getting hit |
| B. Range | Everywhere she can hit in 15 frames | In or out, at a glance | Doesn't say where it's going to be next |
| **C. Both** (built) | The range, with the line through it | The range is now, and the line is where it can go | Two things to look at |

While she still has it and is falling:

| | What it is | Good | Bad |
| --- | --- | --- | --- |
| **D. Cone with a line on top** (built) | The normal cone, and the same line over it | One new thing to learn, since it's the same line. The cone is what she does without it | She could also stop further down, which it doesn't draw |
| E. Everywhere | The sides filled in too, for stopping at any height | All of it is true | Too much to read |

- It's all part of the drift button (S), so there's no new button.
- **The thick part is the box from the drift cone:** wherever she is in 15 frames, it's in there. It had marks at 15, 30 and 45 to each side at first, but when she's already
  drifting, some of the ones for turning around are on the same side as the others, and nobody could tell which was which.
- The range goes away when she does an aerial. From then on it's only that aerial, and she can't pick another one.
- The range is only there while she's floating. She could float at nearly any time, and it would never go away otherwise.
- Its outline goes straight across the dents between hitboxes. With every dent in it, it's a cloud.
- **It's the yellow of a hitbox,** and the line is her own color. Yellow is where she can hit, and her color is where she can be. Puff has the same two.
- It fades in and out like the cone does.
- For you as Peach it's the same, in pink.
- Platforms don't cut it off, since hitboxes go through them.

## Later

Turnips aren't in it. They're thrown from much further away.

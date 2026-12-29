# Puff and Kirby in the air

December 28, 2026. **Status:** an idea for later. No designs yet.

The [drift cone](drift.md) waits until someone is out of jumps. Puff and Kirby have five in the air, so it's hardly ever there for them, and it wouldn't say much
if it were.

## Stories

1. I'm watching Puff weave in and out, and I see everywhere she can be by the time I react.
2. I see when she can still turn around and when she can't.
3. She jumps, and I see what she gave up by doing it.
4. I see where her bAir reaches from there, so I know how far away is far enough.
5. I see how many jumps she has left, and how much less each one gives her.

## What's true

These are numbers the app already uses.

| | Top drift speed | Frames to turn all the way around, from full speed one way to full speed the other |
| --- | --- | --- |
| Puff | 1.35 | 10 |
| Fox | 0.83 | 21 |
| Kirby | 0.78 | 26 |
| Peach | 1.1 | 32 |
| Marth | 0.9 | 36 |

- **Which way she's drifting says next to nothing.** She can be going the other way before anyone could react, so a cone from her speed is the wrong picture.
- **Jumping is what she commits to.** It sets her sideways speed to 0.57 at most, and in the jump she gains speed at a quarter of the usual rate (0.07 a frame instead of 0.28).
- Her jumps get lower: 20, 19, 16, 14 and 12 units.
- Kirby has the jumps without the drift, so he's closer to everyone else.

## What to try

- One box for where she can be in 15 frames, and one around it for where her aerials reach from there, like [Peach's range](float.md). It gets a lot narrower when she jumps,
  and that's when to go.
- A dot for each jump she has left.

There are 17 games of Marth against Puff to check it on, and none against Kirby.

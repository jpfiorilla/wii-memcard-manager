# What you had out of shield

The code is in `electron/main/preview/outOfShield.ts`. The stories it's for are in [fgc.md](fgc.md).

## How it works

After every hit on a shield that left the shielder plus, it tries grab, upSmash, upB, shine and every aerial, on every frame they could have started one.
It puts the hitboxes where they'd really be and checks them against where the other player really was.

- A grab starts right away. Everything else goes through jumpsquat: upSmash and upB from its second frame, aerials and shine from the first frame in the air.
- Aerials are tried on a short hop and a full hop, going straight up and drifting in.
- upB can go either way. Everything else goes the way they were facing.
- They keep sliding back from the hit. If that takes them off the edge, there's no punish.
- It has to hit before the other player can act.
- Under 3 frames to do it isn't called a missed punish.
- Getting them up to 12 frames late still counts as a punish.

Jump speeds, gravity, friction and drift are from ssbm_utils and [checked against the game's code](../engine-audit.md), upB movement is from libmelee, and `scripts/build-out-of-shield.py` puts them together.

## Clips of them, paused (1.23.1)

The app used to make a clip of every punish it said you missed, and list 50 of them under your own. Nobody asked for them, and it wasn't clear what they were.
They're gone, and it doesn't make more. `FINDS_PUNISHES` in `electron/main/clips/index.ts` turns it back on. The mark on the timeline stays.

## How often it's right

Checked on 103 real games, mostly Marth, against what players really did out of shield while they were plus:

| | |
|---|---|
| It says a move hits, and it did | 78 of 81 |
| A move hit in time, and it had said nothing | 10 |

It's careful on purpose, so it misses a few more than it makes up. Nearly all of those are grabs.

- **Marth, Sheik and Fox grabs** and **Marth fAir** are the only ones that came up there more than once.
- **Marth upB** and **shine** were checked wherever they were used: 8 of 8 and 256 of 285 that it says hit did. Most of the rest are people who moved.
- **Everyone else** uses the same data, but nobody in those games used it out of shield.

## Swords

The outlines of Marth, Roy, Link and Young Link have their sword in them, and the trail it leaves. That made them far too easy to hit, so only what's near
their body counts. Trying moves in the chat got better from it too: when it says a move hits, it did 92% of the time instead of 90%.

## Numbers

In those games he was plus on shield 519 times. 223 had a punish, he took 97, and he missed 83 that he had at least 3 frames for.

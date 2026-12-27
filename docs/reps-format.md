# Reps, on the wire

What Training Mode sends when a rep is over, and what's kept on the laptop, gzipped. Written by `src/reps_core.h` in TM-CE-horse, read by
`electron/main/reps/format.ts`. Version 1. Numbers are big-endian.

It's not a `.slp` and not a `.gci` on purpose. Nothing that looks for those ever sees one.

**Sent** as `POST /tmsync/v1/reps` to the server TM Sync already uses, found the same way (UDP 8643).
`200` means it's kept, `400` that it isn't a rep, so it's not sent again. No answer: it's sent again later.

## Header (80 bytes)

| At | | |
|---|---|---|
| 0 | u32 | `TMRP` |
| 4 | u16 | version |
| 6 | u16 | size of the header. Skip what's past the fields you know |
| 8 | u32 | session: different each time a scenario is loaded |
| 12 | u16 | number in the session, from 1. The two together say if it's been sent before |
| 14 | u8 | how it ended: 1 restored, 2 another scenario, 3 left the Lab, 4 over 30 seconds |
| 15 | u8 | 1 mirrored, 2 frame advance or slow motion was used |
| 16 | u32 | frames |
| 20 | u32 | size of everything |
| 24 | u16 | stage |
| 26 | u8 × 4 | your character and color, then the CPU's |
| 30 | u8 × 4 | your mode and slot, then the CPU's. Modes: 0 free, 1 played back, 2 recording. Slots from 0 |
| 34 | u16, u8 × 5 | when the scenario was made: year, month, day, hour, minute, second |
| 42 | 32 bytes | its name, as the Lab lists it |
| 76 | s32 | frame of the game it starts on |

The name and when it was made say which scenario it is, since that's what's in its file. Renaming the file on the laptop changes neither.

## Each frame

`u8` fighters, `u8` projectiles, 2 unused. Then the fighters (36 bytes each), then the projectiles (12 bytes each).

| Fighter | | |
|---|---|---|
| 0 | u8 | 1 the CPU, 2 Nana |
| 1 | u8 | 1 facing right, 2 in the air, 4 invulnerable, 8 L-canceled, 16 missed the L-cancel |
| 2 | u16 | action state |
| 4 | f32 × 4 | x, y, frame of the animation, percent |
| 20 | u16 | shield, times 256 |
| 22 | u8 × 2 | hitlag left, hitstun left |
| 24 | u8 × 2 | character (internal, since Zelda and Sheik swap), jumps used |
| 26 | u16 | buttons |
| 28 | s8 × 4 | stick, C-stick |
| 32 | u8 × 2 | L, R |

A projectile is `u16` kind, 2 unused, `f32` x, `f32` y.

## Changing it

Add to the end of the header, and old readers still work. Anything else is a new version, and the reader keeps reading the old one, because
what's on the laptop is exactly what was sent.

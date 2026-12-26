# Seeing shieldstun

**Status:** built.

The same as [hitstun](hitstun.md), for when it hits your shield. Usually that's 6 frames after hitlag, so it's over before you'd find it in the corner.

## Stories

**1. Are they stuck, or just holding shield?** Both look like someone in a bubble.
*Worked when:* I can tell without looking away from them.

**2. When can I act?**
*Worked when:* I see it run out on me, and it's gone on the frame I can grab.

**3. Is it hitstun or shieldstun?** One means a combo, the other means pressure.
*Worked when:* I never mix them up, even in a scramble.

**4. Where will I be?** A smash pushes you back further than a grab reaches.
*Worked when:* I see where I end up before I can act, so I know what would still reach.

## Design

- **While it plays:** they fill with purple stripes, and it drains like hitstun does. Striped like in the game, and it's what shieldstun already
  looks like in frame data.
- **Stopped on a frame:** dots to where they can act, and an outline of them there. A big dot is every 10 frames. Only when they're pushed 10 units or more,
  about half of Marth standing. Less than that and the outline is on top of them.

**On them or on the shield?**

- **A. On them.** The same place as hitstun, so there's one thing to learn.
- **B. On the shield.** More room, but how big the shield is already says how much of it is left, and a shield that's half full looks like it's half gone.

**Pick:** A, and that's what is built.

**Left out:** a DI range. SDI on shield moves you a little, and there's nothing to steer after that.

No button, like hitstun. Exported videos have the stripes.

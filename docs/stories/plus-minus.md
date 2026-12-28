# Plus and minus

**Status:** built: B, off the character, as one number over whoever can act first.

After a move hits, gets shielded or whiffs, one of you can act first. Plus is how many frames you have before they do. Minus is how many they have
before you.

## Stories

**1. Was that safe?** I dTilt a shield. *Worked when:* I see −7 without counting.

**2. Whose turn is it?** *Worked when:* I can tell at a glance who can act and who is stuck, on any frame.

**3. What does −7 mean?** *Worked when:* I see the 7 frames, not only the number. A grab comes out on its 7th frame, so −7 is where grabs start to work.

**4. I hit them and got nothing.** *Worked when:* it shows I was plus, and how much of it I used up before I did something.

**5. They had it and didn't take it.** *Worked when:* it shows their turn passing, so I know I got away with one.

**6. Same move, different number.** *Worked when:* a late or early hit shows its own number, because it's counted from this clip and not from a chart.

**7. How long did I have to follow up?** I hit them and want to know if anything would have been true. *Worked when:* I see how many frames were left from
when I could act to when they could.

**8. Was my follow-up true?** *Worked when:* it says so, and by how many frames it was late or had to spare.

**9. Ask Claude.** *Worked when:* it uses the same number the player shows.

## The one in the designs

`roy BF 2.11`. You dTilt Roy on shield on 349. Roy can act on 359 and you can act on 366, so you're −7. Roy waits all 7 frames, then grabs.

## What's built

One number, over whoever can act first after a hit or a shield: `+7`. It holds until they can act, counts down what's left while the color drains out of it like hitstun, and goes away when you
both can. No words, no bars, no button. At first it was on both, `−7` and `+7`, which read as if you were both stuck for the same time.

- **Hits and shields.** Whiffs are left out. The numbers are up for 29% of a game as it is, and with whiffs they'd be on most of neutral.
- **It counts everything that keeps you busy:** hitlag, landing lag, L-cancels, techs, and the bounce from a missed tech.
- **Cut off by the next hit** counts as if it had gone on, so a combo says how much time there was.
- **Nothing after a kill,** or when the clip ends before there's a way to tell.
- **On a paused launch** the "Can act 264" label is gone, since the number says it.
- **Exported videos** have the numbers too, and Claude is told the same ones.

## Numbers

| | Frames | From |
|---|---|---|
| Landing with nothing out | 4, or 5 for DK and Ganon | 396 of his replays |
| Same, Bowser | 6 | SmashWiki |
| Missed tech, before a getup | 26 | the same replays |

Checked on 795 hits and shields in 8 games: 775 have a number, and 17 of the other 20 were kills. Marth dTilt
on shield comes out at −6 or −7, and fSmash at −27 to −30.

Marth and Roy sideB used to say they could act on 9 or 8. That's when the next hit can come out, so it's gone from the frame data too.

## Left out

- **"4 late" and "true, 4 to spare" when paused** (7 and 8, the second half). It needs a card, and this is meant to be minimal. Claude answers it when asked.
- **The gap, and whose turn along the timeline** (A and C).

## Designs

- **A. The gap.** Two bars, one for each of you, and the frames between when each can act.
- **B. Off the character.** −7 and +7 over your heads when the move connects, then how many frames are left for whoever is stuck, who gets striped.
- **C. Whose turn.** A strip along the timeline in the color of whoever can act while the other can't.

**Picked:** B, on its own (December 26, 2026).

## Hitstun is the same thing

The smoke behind someone who got sent looked good and said nothing you could use, so it goes. The app is for getting better: the clearest,
most useful thing wins over the best looking one. Being in hitstun is being minus, so one design covers both.

- **Countdown, while it plays.** Frames left over each of you until you can act. The lower number goes first.
- **Where they'll be, while it plays.** The outline of them on the first frame they can act shows from the moment they're hit, not only when paused.
- **The window, when paused.** Both bars, the frames you had, and when your next move came out: "fAir 4 late", or "bAir true, 4 to spare".

In the pictures: `peach BF 0.52`, fAir hits on 220. You can act on 243 and she can on 264, so you had 21 frames. Your next fAir came out on 267 and
had to be out by 263. `luigi YS 0.20`: upTilt, then a bAir that hit on 304, when he couldn't act until 309.

Only the countdown was built, as the same numbers as B.

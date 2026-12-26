# What other fighting games know about plus and minus

**Status:** 1 is built. 2 to 6 are designed. The rest are only stories.

Melee players mostly learn frame advantage from spreadsheets. Street Fighter and Tekken players have had it on screen for years, so this is what
they've worked out about showing it, and what of that is worth having here. The numbers themselves are in [plus-minus.md](plus-minus.md).

## What they do

- **It's one number, from whoever threw the move.** A move is +5, and everyone knows that means the other player is −5. Nobody writes both.
  ([frame data guide](https://gameplay.tips/guides/street-fighter-6-frame-data-isnt-scary-frame-data-concepts.html))
- **It's counted from what happened, not from a chart.** In Street Fighter 6 it changes with timing and spacing. ([Infil](https://words.infil.net/w03-sf6beta-p6.html))
  Ours already does.
- **It only means something next to a move.** −6 is punishable because there are moves that come out in 6 frames or less. A move nothing is fast
  enough to punish is "safe". ([Capcom](https://game.capcom.com/cfn/sfv/column/131611?lang=en))
- **You can feel it without reading it.** Street Fighter V makes you glow blue or red. ([PC Gamer](https://pcgamer.com/street-fighter-5-arcade-edition-update-adds-colour-coded-training-mode))
  Tekken 7 does too, darker past 10 frames, and has a mode with no numbers at all. ([Bandai Namco](https://en.bandainamcoent.eu/node/6403))
- **Replays point out what you missed.** Tekken 7 marks moments you could have punished and says with what. Tekken 8 lets you try it again from
  there. ([Bandai Namco](https://en.bandainamcoent.eu/node/6403), [GamingBolt](https://gamingbolt.com/tekken-8-overhauls-my-replay-and-tips-allows-for-real-time-practice))
- **Gaps are a weapon.** A frame trap leaves a gap on purpose, so whoever attacks in it gets hit. Street Fighter 6 shows how long each gap was.
  ([HackerNoon](https://hackernoon.com/5-must-know-fighting-game-terms-zmz35rs), [Infil](https://words.infil.net/w03-sf6beta-p6.html))

## What's different in Melee

- After a block you're still in shield. You can grab, jump, roll or spotdodge, or upB or upSmash out of a jump, and that's it. So the number to beat is
  what you can do out of shield, and a grab on frame 7 is the usual one.
- Spacing decides more. A tipped fSmash can be −29 and still be fine.
- Hits aren't one number per move. It changes with percent, crouch cancel and landing.

## How often it comes up

Last hits on a shield in 8 of his games, when the attacker was −7 or worse and close enough to touch (under 18 units, my guess at grab range):

| | Chances | Punished before it was over |
|---|---|---|
| You, in shield | 12 | 6 |
| Them, in your pressure | 30 | 6 |

So he takes half of his, and gets away with 24 in 8 games that he may not know about.

## Stories

**1. Whose turn is it?** *Worked when:* there's one number, over whoever can act first. I never wonder why it's on both.

**2. Could I have punished that?** They hit my shield and I waited. *Worked when:* I can tell −7 from −6 at a glance, because at −7 a grab is there and at −6
it isn't.

**3. With what?** *Worked when:* it's what my character has out of shield, in reach from where I really was, using the same check as trying moves in the chat.

**4. What did I miss?** *Worked when:* a clip marks the punishes I didn't take, so I don't have to go looking for them.

**5. What did I get away with?** My dAir on shield was −20 and nothing happened. *Worked when:* I see that too. It's the habit someone better will hit me for.

**6. Was it safe because of spacing?** *Worked when:* −29 out of their reach doesn't look like −29 in their face.

**7. That was a frame trap.** I got hit pressing something between two of their hits. *Worked when:* it says how many frames the gap was, and that what I pressed
was slower than that.

**8. They mashed.** *Worked when:* it's clear that they acted while they were minus, so next time I wait for it.

**9. Hit it later.** The same aerial is safer when it hits right before I land. *Worked when:* I can see what a later hit would have been, next to what I got.

**10. Let me try it.** *Worked when:* a missed punish becomes a scenario on my Wii that starts right before it. This app already makes those, which is more than
Tekken can do.

## My order

1. **One number (1).** Small, and it fixes what was confusing about showing both.
2. **Punishable or not (2, 3, 6).** Same number, brighter when something out of shield is fast enough and reaches. No extra UI.
3. **Missed punishes (4, 5, 10).** The biggest one for getting better.
4. Gaps and mashing (7, 8). Best as something Claude tells you.
5. Hitting later (9).

## Left out

- **Red and blue.** Blue is already them here, and red reads as an error.
- **Street Fighter's frame meter.** The whole-clip frame data is already that.

## Designs

The example is `luigi YS 0.41`. Luigi nAirs your shield and you can act on 246, 13 frames before he can. upSmash out of shield hits him from there, up to
251. You held shield to 252 and jumped.

**Punishable or not**

- **A. It fades** when nothing you have comes out in time and reaches. It goes from bright to faded on the first frame it's too late.
- **B. It names it,** like `+11 upSmash`. Only when paused.
- **C. Filled in** when there's something, plain when there isn't.

**Pick:** A while it plays and B when paused. C puts a box back on the stage.

**Missed punishes**

- **A. A mark on the timeline.** Pink is one you missed, blue is one they missed. Click it to go there.
- **B. Says so afterwards,** in the corner.
- **Clips tab:** the same ones from all your games, under "Missed punishes", to put on the card like any other clip.

**Pick:** A, and the Clips tab. B is one more thing to read while something else is happening.

## What it needs first

- **Grabs.** Trying moves got them wrong more often than right, and grab is the most common punish out of shield.
- **Aerials out of shield.** They'd have to be tried on a jump that never happened.
- **upB out of shield,** the usual one for Marth. Shine too, for spacies.

Until then only upSmash can be checked, so a number would fade when there was really a grab. That's worse than not fading at all.

# Frame data

A toggle that shows what each character is doing and when they can act. Built on the `frame-data` branch.
The mockups are on the "Frame data" page of the design canvas, and use a real stretch of your
wcbq set.

The cues borrowed from the game are in `melee-cues.md`.

## User stories

*Move names are written the way you write them: upTilt, fTilt, nAir.*

**1. Was I late?**
I upTilt, then upTilt again. I step through and want to see whether the second one came out on the
first frame it could have.
*Worked when:* I can see the IASA frame, and how many frames went by after it.

**2. When am I actually free?**
A move's animation runs long after I can act, so the end of the animation tells me nothing.
*Worked when:* IASA is the first thing my eye goes to, and the leftover animation looks like it
doesn't matter.

**3. Who gets to act first?**
I hit them with a upAir and want to know if my follow-up is real.
*Worked when:* I can compare my landing lag to their hitstun on the same frame.

**4. Did I L-cancel?**
*Worked when:* The landing says 7, not 15, without me counting.

**5. Did they get out of hitstun early?**
They crouch canceled or used ASDI down and landed right away.
*Worked when:* Their hitstun stops partway and turns into "Land".

**6. When were the hitboxes out?**
*Worked when:* I can see it without turning the hitboxes on in the preview.

**7. What is that state even called?**
The game has names like DamageFlyN, PassiveStandB and LandingFallSpecial.
*Worked when:* It says Hitstun, Tech roll and Waveland.

**8. I just want to watch.**
*Worked when:* It's off until I turn it on, and it remembers which way I left it.

## The design

Two modes, on one button.

**Current move.** Your strip is over your percent, theirs is over theirs.

- State name on the left, `n / x` on the right, one thin line under them. The line is a timeline of just that move: click or
  drag to go anywhere in it.
- `x` is the IASA frame when the move has one, because that's the real end. It's also a tall white
  mark on the line. Nothing else gets that mark.
- From IASA on, the count is how late you are: `+1`, `+2` and so on. If you're frame perfect, you go from
  `31 / 32` straight into the next move and never see a `+`. The line gets thinner after IASA.
- Yellow is when hitboxes are out, the same yellow as in the preview. The frame number turns yellow then too, and
  the block on the line is dim before and after.
- When a hit connects, its hitboxes, block and number turn the orange of hitstun until they're gone. Hits on shield
  stay yellow.
- Pink is you and blue is them, like everywhere else.
- Moves without IASA count to the end of the animation. Hitstun counts to the end of hitstun.
  Landing lag counts to the end of the lag, L-canceled or not.
- States with no end (standing, dashing, falling) only show a count, and no line.
- During hitlag the count holds still, because the move does too.
- The ledge counts to the first frame they can be off it, like IASA: 9, or 5 for Link. The line is its invul, 37 frames or 33, used up
  from the left, and what's left is a number by the name. Both stay after they let go, until it runs out.

**Whole clip.** Every state of both players as blocks, over the timeline. It's better for story 3,
because you can see one block end before the other. Names only show where they fit. Click or drag on it to go
anywhere, and Shift-drag to loop a part, the same as on the timeline.

**The button** sits next to hitboxes and inputs. It takes no more room than they do.

- Click it to turn frame data on or off. It opens in the mode you used last.
- Right-clicking it opens the two modes. A small triangle in the corner did too, but it made the button look like it only opened a menu.
- Its icon is always the mode you're in, even when it's off.
- Picking a mode also turns frame data on.
- Hotkeys: `F` for on and off, `Shift F` to switch modes. Both are in the tooltips.
- The app remembers the mode, and whether it was on.

## Name colors

The color on a name answers one thing: what does this frame mean for the other player? Most names stay
white, so a color stands out.

### Stories

| I want to know | State | Color |
|---|---|---|
| Is this still a combo? | Hitstun | Orange |
| Can I hit them right now? | Invul: rolls, spotdodge, airdodge, techs, getups, ledge, respawn, and moves like Dolphin Slash | Green |
| Is my shield pressure safe? | Shieldstun | Violet, with soft stripes on the line |
| Is their attack out? | Attacks | White. The hitboxes are already yellow on the line |
| Can I act yet? | IASA and landing lag | White. The mark and the count already say it |
| Are they stuck until they land? | Helpless | White. The name says it, and there's no count to beat |
| Did they miss the tech? | Knockdown | White until they get up, then green while the getup is invul |
| Are they in a grab? | Grabbed, Thrown | White. The name says it |
| Where are they going? | Dash, Jump, Fall and so on | White |

### How it works

- **The color goes by frame, not by state.** A tech roll is green for its first 20 frames, then turns white.
  That's when you can hit it.
- **The line matches.** Hitstun fills in orange. The box lights up green while they're invul, and those frames are a green block, like the yellow one for
  hitboxes.
- **Whole clip matches too.** Hitstun and shieldstun blocks take their color. Invul frames are solid green.
- **Shieldstun has soft stripes,** like the character does. They move one step a frame, so they stop when the
  clip stops. Its length comes from the replay, so it's right for light shields too.
- When hitstun ends in the air, orange "Hitstun" turns into white "Tumble", or "Fall" after a light hit.
- Hitstun's last number is the first frame they can act, like IASA. So `35 / 36` is their last stuck frame.
- Intangible and invincible are both just "invul" here.
- Pink and blue still mean you and them, and yellow still means hitboxes. No red, because it looks like an
  error.

Your replays save which frames are invul, so this doesn't need a table for each character. In your three sets,
hitstun is 12% of all frames, invul is 10% and shieldstun is 1%. That leaves about 78% white.

## Reduced names

Your three sets (wcbq, Breakfast, Guava) contain 185 different states. They come down to 60 names plus
specials.

| Group | Names |
|---|---|
| Moving | Stand, Walk, Dash, Run, Turn, Crouch, Jumpsquat, Jump, Double jump, Fall, Helpless, Airdodge, Waveland, Land |
| Ground attacks | Jab, Dash attack, fTilt, upTilt, dTilt, fSmash, upSmash, dSmash |
| Air attacks | nAir, fAir, bAir, upAir, dAir, and the landing of each, like "upAir land" |
| Grabs | Grab, Dash grab, Holding, Pummel, fThrow, bThrow, upThrow, dThrow |
| Defense | Shield, Shieldstun, Powershield, Shield drop, Spotdodge, Roll |
| Getting hit | Hitstun, Tumble, Grabbed, Thrown, Knockdown, Tech, Tech roll, Getup, Getup attack, Getup roll |
| Ledge | Ledge, Ledge jump, Ledge attack, Ledge roll, Ledge getup |
| Other | Item, Clank, Dead, Respawn |

Specials say neutralB, sideB, upB and downB, except Fox and Falco, who have Shine and Laser. Landings from
aerials say which one, like "upAir land". So do landings from specials that leave you helpless,
like "upB land". "Waveland" is only for airdodging into the ground.

## Where the numbers come from

- **Length, IASA and hit frames:** libmelee, which measured them in the game. The hitboxes in the
  preview already come from it. The 1,592 moves it has are saved in the app now (27 KB, `frameData.json`, on the `frame-data` branch).
- **Hitstun, hitlag and L-cancels:** the replay itself.
- I compared libmelee to FightCore on every jab, tilt, smash, dash attack and aerial, 338 in all.
  - 289 agree on IASA.
  - 8 are jabs that differ, because libmelee counts the window for the next jab. Jabs have no IASA
    saved for now.
  - 22 others differ. In 17 of them libmelee has no IASA, and the animation it gives ends early,
    usually 1 frame before the IASA in FightCore. Four of Roy's moves are like this. None are Marth's.
  - 19 aren't in libmelee, mostly dash attacks and G&W moves. Those would only show a count until we
    add them.

## Limits

- It needs the replay. Scenarios that only show a still can't have this.
- Scenarios made before this get it if their replay is still where it was.
- Throws take longer on heavier characters. The replay shows how much, but libmelee has no lengths for them.
  They're measured in replays for all four of Marth's, and some of Fox, Falco, Peach, Sheik and Roy. The rest
  only show a count.
- Peach's grab, getup and knockdown are listed a frame too long.
- Nana isn't shown.
- MP4s include it when "Show hitboxes, inputs and frame data" is on (Settings, MP4 export).

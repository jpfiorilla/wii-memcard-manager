# What we say Melee does, against its code

December 28, 2026. Every rule the app has about how the game works, looked up in [the decomp](https://github.com/doldecomp/melee) (`80d9ed0`).
The code has the rules but not most of the numbers, which are on the disc in `PlCo.dat`, so those were measured in 114 replays.
`test/engine.test.ts` holds the app to the ones that were wrong, and new rules go there first.

## It was wrong

| What | We had | The game | From |
|---|---|---|---|
| Sliding on the ground | The same friction at any speed, and 1.5 times that after a hit on shield | Double above walk speed, single below. Shieldstun, landing, wavelands and standing are all the same | `ft_80084F3C` |
| DI out of a throw | The stick on the frame they leave it | The frame before. 1,579 of 1,579 | `ftCo_Damage_OnExitHitlag`, `Fighter_procHitlag` |
| Jumping sideways out of shield | 0.7 to begin with for everyone | Its own speed for each character, 1 for Marth, which can be over their top speed in the air | `ftCo_800CB110` |
| A light press | From 30% | Over 30%. 0 of 483 at exactly 30% counted | `Fighter_procInput` |
| Nothing on the stick | Less than 28% out | Less than 28% each way, on its own | `Fighter_procInput` |
| Gravity on the first frame of a launch | None yet | It has pulled once (1.33.2) | `Fighter_procUpdate` |

What it did to the app:

- The slide after shieldstun was half a unit off after 8 frames, and is now exact in the middle case. 9 in 10 are within 0.3, from 1.1.
- Marth jumping sideways was 1.2 units off after 8 frames, and is now exact in the middle case. Two Marth fAirs out of shield that it used to miss are found, and two more nAirs it says would hit did not.

## It was right

| What | Checked | From |
|---|---|---|
| DI turns a launch by 18 degrees times how far across it the stick is, squared | | `ftCo_8008E5A4` |
| DI is read on the last frame of hitlag | 342 of 342 | `Fighter_procHitlag` runs before `Fighter_procInput` |
| Launches lose 0.051 a frame, before they move | | `Fighter_procUpdate` |
| Gravity and fall speed | 12 characters in replays, the rest from ssbm_utils | `ft_80084EEC` |
| Hitstun is 0.4 of the knockback, rounded down, and at least 1 | | `ftCo_8008DCE0` |
| An L-cancel is a press less than 7 frames before landing. In hitlag a press lasts until it's over | 4,929 of 4,929 | `ftCo_LandingAir_EnterWithLag`, `Fighter_procInput_Inner1` |
| SDI is up to 6 units and ASDI up to 3, with the stick 70% out | 1,046 and 3,600 | `ftCo_Damage_OnEveryHitlag`, `ftCo_Damage_OnExitHitlag` |
| Crouch cancel is only in Squat and SquatWait | | `ftCo_Damage_CalcKnockback` |
| Landing in hitstun that isn't tumble ends it | 265 of 280. The rest were slower than about 0.5 and stay in it | `ftCo_Damage_Coll` |
| upSmash and grabs come out of jumpsquat from its second frame | | `ftCo_KneeBend_IASA` |

Holding L or R when hitlag ends also scales the knockback in the code, but by 1.

## Drift

| What | Checked | From |
|---|---|---|
| Each frame of drift adds the character's own air acceleration, up to their air speed. Over it, only friction | 7,969 of 8,003, 15 frames ahead | `ftCommon_CalcSelfAccel_Drift` |
| Fast falling is one speed, and there's no slowing down again, except that a double jump drops it when its animation ends | The same ones | `ftCommon_FallFast`, `ftCo_Fall` |
| A jump keeps some of the speed they had and adds the stick, up to a most | 95.6% of 108,860 frames of jumps inside it | `ftCo_800CB110` |
| A double jump sets both speeds from nothing, and gravity and drift are already in its first frame | Height on all but 123 of 100,575 frames, sideways on 99.8% | `ftCo_JumpAerial_Enter_Basic` |
| An airdodge starts at 3.1 and keeps 90% of it each frame | 275 of 289 with a direction | `ftCo_EscapeAir_Phys` |

Fast fall speeds are from SmashWiki. All 12 characters in the replays had exactly those.

## Not in the code

- How long moves last and where their hitboxes are is animation data on the disc. That's still libmelee and replays.
- The sideways jump speed is measured for 11 characters. The other 15 start at the slowest of them.
- The speed they had on the ground also carries into a jump, and isn't counted.
- Marth's shieldbreaker and sideB are fitted to replays, not read from `ftMarth`.

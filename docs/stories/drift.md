# Where they can drift

December 28, 2026. **Status:** built: B with C in it, with a button of its own.

The more someone drifts one way, the longer it takes them to come back, and how long is different for every character. This is about what they can still do from
how fast they're going right now.

They're falling with no jump left. All they can mix up is drift, fastfall and airdodge. This shows everywhere that can take them.

## Stories

1. I sent them up with no jump left, and I see everywhere they can still go.
2. I know where they'll be by the time I react, so I don't have to guess.
3. They fastfall, and I see how much that gives away.
4. I see that going to one side already cost them the other.
5. They could still airdodge, and I see how far that gets them.
6. I'm the one falling. I see how little I'm mixing up, and how early I'd have had to start.
7. They're still in hitstun, and I can already see what I'm going up to meet.
8. It isn't there when they have a jump, since then they can go nearly anywhere.

## What's true

It can be worked out exactly from gravity, fall speed and air speed, which the app already has for every character. Checked on 113 games: every time someone came
out of hitstun in the air, against where they really went until they jumped, used a special, airdodged, got hit or landed.

| | |
| --- | --- |
| Frames checked | 39,737 |
| Outside of it | 100. The ones looked at were their own aerial hitting something and freezing them |
| What's built, 15 frames ahead with no jump, without hitlag | 7,969 of 8,003 inside. 25 of the rest were under the stage, with its wall in the way |

One thing came out of that: a fast fall during a double jump is gone when its animation ends (`ftCo_Fall`), so they can be slow again.

What that means for Doc, from no speed to either side:

| Frames from now | Everywhere he can be | |
| --- | --- | --- |
| 15 | 11 wide, 9 tall | About as big as he is. Reacting is enough |
| 30 | 36 wide, 18 tall | |
| 60 | 90 wide, 36 tall | Too much to cover from one spot |

- **The mixup is slow.** It takes him 20 frames to get up to speed, so the first 15 barely move him. A fastfall takes the height out of it completely.
- **Speed he already has narrows it.** Drifting left, he can't be on the right for a while.
- **An airdodge is the only fast one:** 22 units any way in 15 frames, 28 in all, and he can't do anything after it. It was used 1 time in these 120 falls.
- **Specials aren't in it.** 18 of the 120 ended in one. Doc still has upB, cape and tornado with no jump.

These are falls out of hitstun, over the stage, with no jump left. Half of them were over in 16 frames.

## Looks

| | What it is | Good | Bad |
| --- | --- | --- | --- |
| A. Cone | Everywhere, down to the floor | You see it all, and that it bends | Most of it is too far off to matter. It looks like more of a mixup than it is |
| **B. Cone and now** (built) | The same, faint. On it, a box: where they are in 15 frames, whatever they do. A dotted ring is how far an airdodge gets | The box is the part you can use. It says when to go: when your hitbox covers it, they can't drift out | Two things to look at |
| **C. Landings** (built, with B) | Only where they can land, on each platform and the floor | The least there could be. Good for tech chases | Says nothing about meeting them in the air, which is the point here |

- **The cone fades the further ahead it is,** since it says less and less. After 75 frames there's nothing left of it. Someone falling fast gets to the floor before
  it fades, and then it's still worth something.
- Landings fade the same way.
- **15, 30 and 45 are marked on it.** 15 is the box, and the others are lines across the cone. Boxes for all three were tried: they pile up on each other and on
  whoever is under them. The lines are for falling slowly, so a fastfall gets there sooner. In hitstun they count from the first frame they can act, and 15 is a line too.
  They had their numbers on them at first. That was more to read than it was worth, so the tooltip says it instead.
- **It has its own button** (S, beside D like the buttons are), off until you press it. It was part of the DI button at first, and always there when paused, which was too much.
- **It fades in over 200 ms and out over 150.** Tried on the Doc game: at 300, the cone of a fall that just got hit was still there while the next one came in. A new fall
  is a new cone, so they cross instead of one jumping over.
- **Paused in hitstun,** the cone is already there under the spot where they come out of it. No box yet, since they can't do anything.
- The ring is only there when paused, and only for them. While it plays it'd be one more thing moving.
- Peach only has it once her float is gone too. She gets it back on the ground and nowhere else, and loses it the moment she floats (`has_float` in `ftPeach`).
- Falls that are over in less than 30 frames don't have it. That's every short hop otherwise.
- It goes away when they jump, use a special, airdodge, get hit, land or grab the ledge.
- It's the same for you when you're the one falling, in pink.
- 15 frames is the reaction time the app already uses.

## Jumps

A second press of the button adds the opposite cone over anyone who can jump, in gray that's hardly there, since it's on most of the time.

9. They still have their jump, and I see how high and how far it could get them.
10. I'm the one with a jump, and I see what it covers from here.

- From the ground it's a full hop, after jumpsquat, from how fast they're going. In the air it's their next jump. That one doesn't care how they were drifting: the stick
  sets it from nothing (`ftCo_JumpAerial_Enter_Basic`), so it opens the same both ways.
- It's only the way up, to the top of that one jump. Double jumping out of a jump isn't in it.
- It's gone when they can't jump right then: in a move until its IASA, in hitstun, in shieldstun, on the ledge, and for Peach in float.
- Ness has it from the ground only. His double jump follows its animation, and he wasn't in any replay.

Checked on every jump in about 125 games. Double jumps were at the right height on all but 123 of 100,575 frames, all of those Peach, and inside it sideways on 99.8% of them. Full hops from the ground were
at the right height on 98.8% of 108,860 frames and inside on 95.6%. Most of the rest are jumps out of the first frames of a dash, before it has any speed.

## The moment in the designs

Doc gets sent up three times in a row with no jump. The third time he drifts left and fastfalls. From then on he can't get back over to where he was for 36 frames,
and that's the side Marth is on. The box is to his left from there on. He goes up anyway, and gets hit by dAir.

## Order

1. ~~The cone, the box, landings and the airdodge ring.~~
2. Claude gets it too, so it can say "he couldn't have reached you there".
3. Helpless, after an airdodge or an upB. That's even less to choose from, but how much they can drift then depends on the special.

# What everyone else would want

December 28, 2026. **Status:** ideas, nothing is built. The three that help Marth most were tried on 112 games ([below](#tried-on-real-games)).

The app was made by a Marth, and it tells a game the way Marth wins it: neutral, one opening, a punish, a stock. The map, clips and plus/minus all follow from that.
This is what someone who plays something else would ask of it. It's for John, so what counts is whether it helps Marth too.

## Fox: wrong choice, or dropped input?

1. I died, and I see whether I picked wrong or picked right and dropped it.
2. I see whether I drop more by the end of a long set, so I know if it's nerves, hands or knowing the matchup.

**Hard part:** knowing what he was going for. Some drops show in the inputs, like a missed L-cancel, which the app already marks. Most don't.

## Falco: the holes nobody took

1. I pressured a shield, and I see every gap where they could have acted and didn't.
2. I see which of my strings only worked because they sat there.
3. From the other side: I was the one in shield, and I see every time I could have gotten out.

**What's there:** plus/minus on shield, on every hit. **Missing:** projectile hitboxes, so lasers are only dots.

## Sheik: did I react, or guess right?

1. I followed a tech, and I see whether I went after it showed or before.
2. I see which of my tech chases would work every time, and which were a coin flip.
3. I see what they pick when they tech, over the whole set.

**What's there:** the app knows every tech and when it starts, and goes by 15 frames to react.
**Hard part:** which input was the one that committed. Moving the right way early might be a guess, or might cover two options.

## Puff: when nothing happens

1. I see my longest stretch without getting hit, and what ended it.
2. I see every move that just missed me, and by how much.
3. I had the lead, and I see when I went in without needing to.

**What's there:** hitboxes and outlines on every frame. **Missing:** anything that looks at the time between openings.

## Peach: stocks with no story

1. I took a stock with no combo in it, and I see every hit that added up to it.
2. I see which trades were worth it.

**What's there:** a clip already has the whole stock. This is a list of its hits, and what each one added.

## Falcon: the opposite of a combo clip

1. I got out of a punish, and I can keep that the way I'd keep a combo.
2. I see what I did the times I got out, next to the times I didn't.

**Hard part:** telling an escape from a punish they dropped. If it was true and they missed, that's not on him.

## Ice Climbers: two games

1. I see how much of the game I had Nana, and how each half went.
2. I see every time we got split up, and what did it.

**What's there:** Nana is drawn. **Missing:** plus/minus and drift only look at Popo.

## Pikachu: am I predictable?

1. I see every recovery from a set on one stage, on top of each other.
2. I see where they were waiting for each one, so I know if they've caught on.

It's the openings map with paths in it instead of dots.

## What Marth gets out of it

| | For Marth | How far off |
| --- | --- | --- |
| **Falco 3: every time I could have gotten out of shield** | He's the one in that shield, against both spacies | Hardly happens. Whiffed shield grabs do |
| **Sheik 1 and 2: reacted or guessed** | His own tech chases | A way to tell what committed him |
| **Falcon 1: escapes** | He gets comboed too | Telling escapes from drops |
| Pikachu 1, turned around | Where they recover, when he's the one edgeguarding | A new kind of map |
| Peach 1 | Some | Small |
| Fox, Puff, Ice Climbers | Little for now | Far |

## Tried on real games

112 of John's games as Marth, about 5 hours. 47 of them are against Fox and Falco. One rough pass, and only a few of the cases were looked at one by one.

### Shield: the gap isn't where it goes wrong, the grab is

- **Gaps he sat through** when something out of shield would have hit, with 3 frames or more to do it: 12 in the 47 spacie games. Too few to build for. Lasers are left out.
- **What does happen:** he grabs, and it whiffs. After a hit on shield he grabbed a spacie 122 times. 66 worked, 56 didn't, and 33 of those got him punished for 27% on average and 5 stocks.
- Against Falco, 8 of the 27 that missed were at someone already in the air from a jump. None of the 25 that worked were.
- He's not late: about 5 frames after he could, whether it worked or not. 9 of the 56 were at someone behind him, and only 1 of the 66 that worked was.

### Tech chases: early swings are a third, late ones are over half

571 techs he swung at, in place or rolling. Missed techs are left out.

| His move started | Hit |
| --- | --- |
| Before he could have reacted (under 15 frames) | 52 of 164 (32%) |
| 15 frames or more after the tech | 240 of 407 (59%) |

- The early ones that were already going when they teched are nearly all misses: 1 of 62. Some of those were never meant as a tech chase.
- The other early ones hit a tech in place 35 of 53 times, and a roll 16 of 49. That's what a guess at tech in place looks like.
- **What this can't say:** whether moving toward them was a guess. Two ways of telling when he committed to a direction didn't agree. The swing can be told, the movement can't yet.

### Escapes: there, but too blurry

691 punishes of 2 hits or more that he lived through. In 243 they didn't try anything else, and in 71 they missed while he was still stuck, so neither is his doing. In 144 they missed once he was free, and in 66 he hit back first.
But only about half of those 144 were from close enough to be a real escape. The rest are things like needles from across the stage. It needs a better rule before it's worth showing.

## Order

1. Shield grabs that whiffed: designs, three first.
2. Tech chases, only for when the swing came out.
3. Escapes wait for a better rule.

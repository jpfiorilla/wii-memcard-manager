# Fast fall or not

January 1, 2027. **Status:** designed, not built.

The drift cone is for falling slowly. A fastfall is only in it as how tall the box is, so how much sooner they land, and how much drift they give up for it, isn't
anywhere. This is about seeing both at once.

## Stories

1. They're falling with no jump left, and I see how long I'd have to cover both.
2. I see where they can land if they fastfall. It's a lot less of the stage than if they don't.
3. I wait for the slow one, and I see where they are at the moment the fast one would have landed. If I'm swinging at one, I know if it gets the other.
4. They fastfall, and the rest is gone. Now there's one thing to cover.
5. Some characters barely have a difference, and I can see that it isn't worth waiting for.
6. I'm the one falling. I see what a fastfall gets me from here, and what it costs.

## What's true

Falling 40 units from a standstill, holding one way the whole time:

| | Slow | Fast | Sooner | Drift, slow and fast |
| --- | --- | --- | --- | --- |
| Fox | 20 frames | 12 | 8 | 13 and 6 |
| Falco | 22 | 12 | 10 | 14 and 5 |
| Falcon | 25 | 12 | 13 | 18 and 5 |
| Sheik | 28 | 14 | 14 | 17 and 6 |
| Marth | 31 | 16 | 15 | 20 and 7 |
| Peach | 36 | 20 | 16 | 32 and 14 |
| Puff | 41 | 25 | 16 | 53 and 31 |
| Samus | 39 | 18 | 21 | 23 and 6 |

- **It's mostly not the fall speed.** Marth only goes from 2.2 to 2.5. But a fastfall is at full speed on its first frame, and falling slowly takes him 26 to get there.
- **For most of them it's about as long as you need to react** (15 frames). So it's close: waiting to see it can be just enough, or not.
- **They give up half their drift or more for it.** So the fast one is easy to find, and the slow one is the one that gets away.
- In 155 replay files there were 4,030 falls like this (no jump left, and long enough to have a cone). They fastfell in 1,289 of them, about one in three.

## Looks

| | What it is | Good | Bad |
| --- | --- | --- | --- |
| A. Cone in the cone | The fastfall has its own, inside | It shows the way down | Two cones, a box and lines. It says where and not when |
| **B. Same moment** (pick) | Two bars. One on the floor: where a fastfall lands. One up on the cone: where they still are then if they don't | Both in one: the space between the bars is the time, and how short the bottom one is against the landing is the drift. It takes the place of the lines on the cone, so there's no more on screen than now | You have to know they're the same moment. The tooltip says it |
| C. Both | The two of them | The bottom bar has somewhere to come from | The most there is to look at |
| D. Boxes | Their size at that same moment: one on the floor, one dotted in the air | It's shown as a body, like the box | It piles up with the box |

- The bars close in on each other on the way down, since there's less and less to gain from it.
- Once they fastfall, the cone is already only the fast one. Both bars go, and the landing is what's left.
- It's for the floor, unless a platform is under everywhere a fastfall could go. Then it's for the platform.
- When the fast one would land off the stage, there aren't any.
- In hitstun it's from the first frame they can act, like the cone. There's no fastfall on the way up, so it's from the top of it.
- It's the same button, and the same for you in pink.

## What a fastfall looks like

Melee doesn't show one. The engine plays a sound, sets the speed, and that's all (`ftCommon_CheckFallFast`), so it's easy to miss, and it's one of the most important
mixups there is. The thing everyone knows about it is the input: Down. So that's what it looks like here, in both places: where they'd land if they do it, and on them
when they did.

7. They fastfall, and I see it the moment it happens, even though the game doesn't show me.
8. After a while I know the shape. I see it on the cone and I know which one is the fastfall without reading anything.

| | What it is | Good | Bad |
| --- | --- | --- | --- |
| 1. Stick | The stick held down | It's exactly what they did | It's how DI is shown, and that's always something they really pressed. On the cone nobody has pressed it yet |
| 2. Two chevrons | Like fast forward, pointing down | Down and fast at once | One more thing beside the bar |
| 3. Arrow | An arrow down | The plainest Down | It takes the most room, and it runs into the box |
| **4. The bar** (pick) | The fastfall bar is bent, so it points down. The slow one stays flat | Nothing is added, and the two bars can't be mixed up anymore | It's the quietest of them |

- On them it's the same shape in their color, above them where they pressed it. It stays there and fades in about 10 frames, like the double jump ring does underneath.
- Every fastfall gets it while the drift button is on, with a jump left or not. That's 38 a minute between both players in the last 60 replays, and a bit under half
  are in an aerial. If that turns out to be too much, only the ones without a jump left.
- Streaks and a star were tried too. Streaks run into the lines of the cone, and the star is from other Smash games.

## The difference, over time

None of the looks above show what matters. They could fastfall here or not, and what you need to understand is how different those two get, and when. So the two bars
and the bent one are out, and this is instead.

9. They're falling, and I see what the other choice would have looked like, next to what they did.
10. I see the two come apart. Right away it's nothing, and it's the most at the moment the fastfall lands.
11. I got hit by it. I see that if they hadn't fastfallen they'd still be way above me, so that's what I was ready for.
12. I pause before they've chosen, and I see both from here.

| | What it is | Good | Bad |
| --- | --- | --- | --- |
| **The other one** (pick) | A ghost of the choice they didn't make, falling next to them, with the space between filled in. Paused, both of them play out from there, over and over | It's the difference itself, as it happens, and it's them and not a symbol | One more body on the screen |
| Steps | Only paused: a bar for every 5 frames from here, from where a fastfall is to where a slow fall is | All of it at once, in a still, and in a copied frame | It's a chart, and it goes sideways while they don't. It's easy to take for where they can go |

- Until they fastfall, the ghost is the one who did it as soon as it was possible. Once they do, it's the one who never did, and the space starts again from nothing.
- The ghost drifts like they did. So the only difference between them is the fastfall.
- It stays until it lands too, even when they've already hit you or got hit.
- Only for falls that have a cone, with no jump left. It's the same button.
- In the fall that's drawn here, a fastfall lands in 21 frames and a slow one in 38. When the first one lands, the other is still 32 units up.

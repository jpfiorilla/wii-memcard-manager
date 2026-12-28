# Heatmaps

December 28, 2026. **Status:** B is built: the Map button on a game. Nothing from many games is.

A map of one game: what happened, and where. Maps made from many games at once are a different thing, and are further down.

## Stories

1. I just lost, and I see where they kept opening me up.
2. I see which openings were worth a lot, and which ones took the stock.
3. I click one and watch it.
4. I see what I was doing well too, not only what went wrong.
5. I open the next game of the set, and see whether it moved.
6. I don't set anything to get it. There are no filters.
7. A pile of dots doesn't fool me: I can tell getting hit there a lot from being there a lot.

## What's worth showing

A game has about 23 openings out of neutral, and only about a quarter of it is neutral at all. So there's no need to blur anything: every opening fits as a dot.

| | In one game | |
| --- | --- | --- |
| Where you both stood in neutral | It looks good. Who held center went anywhere from a third to over half of the time, and over 109 games it had nothing to do with who won | Pretty |
| **Where every opening happened** | You see where, how many, how big, and which took a stock. Each one is a moment you can watch | **Useful** |

## Looks

| | What it is | Good | Bad |
| --- | --- | --- | --- |
| A. Glow | Where each of you stood in neutral, as a glow in your colors | It's what people mean by a heatmap | There's nothing to do with it |
| **B. Openings** (pick) | A dot for every opening, where whoever got hit was: blue ones are theirs, pink ones are yours. Ones in the same place are one dot with a number. Bigger is more damage, a white ring took a stock | Answers "where do I keep getting hit?" and takes you there | Dots next to each other get nudged apart a little |

- It's a Map button under a game, beside Scenario and Clip. It takes the place of the picture, and Space or M goes back. It stays when you pick another game.
- **Hovering a dot plays what happened, right there on the stage,** from about a second before the hit. It waits on the hit, then shows where it sent them. A dot with more openings in it goes through all of them. Clicking plays the whole punish.
- A card beside the dot was the other way: a small picture, and a line for each opening with how much it did. Both were tried on real games. The ghost won.
- Nothing is drawn anywhere it didn't happen. An earlier one had yours under the floor to keep the colors apart, and it only looked like they were inside the stage.

### The planes that came back

The one with the bullet holes: dots only show where you got hit, and you get hit most where you are most. So the floor is brighter where you spent more
time in neutral. Many dots on a dim floor is a problem. Many dots on a bright floor might only be where you live.

Both kinds were in the same set:

| | Hits you took: middle, edges | Per 10 seconds there: middle, edges | |
| --- | --- | --- | --- |
| Game 1 | 14, 2 | 6.2, 1.8 | It really was the middle |
| Game 2 | 7, 4 | 2.2, 2.5 | Looks like the middle, and it's a tie |

And over 111 games, it's 2.9 and 2.6. It also can't show what you never did, like a spot you never went to because it felt bad.


---

# Maps from many games

Not what was asked for, and kept because two of them turned out well.

A heatmap always looks like it's saying something. Most don't. So each idea was drawn from 111 real games first, and kept only if it passed two tests:

- **Does it hold up?** Split the games in half at random. If both halves don't draw the same map, it's noise.
- **Does it change what I do?** A map of where you stand holds up perfectly, and all it says is that you stand on the stage.

### Stories

1. I get sent offstage and know whether I'm in trouble yet, or have time.
2. They're offstage, and I know whether to go out or wait.
3. I throw them, and I already know the few places they can be.
4. I keep losing neutral, and I see what I was doing right before.
5. I have a Fox on Saturday, and I see all of this for Fox.
6. I never set a filter to get an answer. At most I pick who it's against.
7. There aren't enough games yet, and it says so instead of drawing something.
8. I see a spot on it and watch the games it came from.

### What held up

"Same in both halves" is 1.00 when they match exactly and 0 when they have nothing to do with each other.

| | Same in both halves | Changes what I do? | |
| --- | --- | --- | --- |
| Where you both stand | 1.00 | No. It's the floor and the platforms | **Garbage** |
| Who wins neutral, by where you are on the stage | 0.52, and 0.29 against one character | | **Garbage** |
| Who wins neutral, by where they are around you | 0.50 | | **Garbage** |
| Who wins neutral, by how far apart you are | 0.79 to 0.85 | Barely. 50% up close, 56% a little further out | Not worth a picture |
| Who wins neutral, by what you were doing | 0.83 | Yes | **Keep, but it isn't a map** |
| Where stocks are lost offstage | 0.94 for you, 0.67 to 0.84 for one opponent | Yes | **Keep** |
| Where they go after a throw | 0.89 to 0.99 | Yes, right then | **Keep** |

#### Who wins neutral

Over many games, where you are barely matters: it's close to even everywhere. What you were doing matters a lot.
For every 10 seconds spent on it in neutral:

| Right before | You hit them first | They hit you first |
| --- | --- | --- |
| Dash | 4.1 | 2.1 |
| Crouch | 3.6 | 2.2 |
| Stand | 1.9 | 0.9 |
| In the air, no aerial | 1.9 | 0.8 |
| Shield | 1.7 | 1.8 |
| Spotdodge | 1.6 | 4.0 |

It's what went along with winning, not proof of why. People spotdodge when they're already in trouble.

#### After a throw

97 upThrows on Fox at 30 to 75%, 24 frames after he leaves your hand, which is when you can act. He's in one of three places, one for each way he can DI, about a third of the time each (30, 35, 32). That's
the grab feeling, on purpose: you don't have to watch everything, only three spots.

### Looks

| | What it is | Good | Bad |
| --- | --- | --- | --- |
| A. The usual one | A rainbow over the stage, and eight filters | You can look up anything | You have to know what to ask, and nothing tells you when it's noise |
| **B. Questions** (pick) | A few questions, each answered in a sentence, with one line on the stage. The only choice is who it's against | It says something. One line, not a hundred colors | Only answers what it asks |
| **C. On the throw** (pick) | While a throw plays, the places they usually end up. Part of the DI button, so there's no new one | It's there when you need it and gone after | Needs a lot of throws at about that percent |

B and C are for different times: C while you watch, B when you sit down with a matchup.

- **One line instead of a heatmap.** Past it, the stock is lost more than half the time. That's the only part of the map you can use while playing.
- **It hides itself.** It checks its own two halves. If they don't match, it says "Not enough games against Falco yet" and draws nothing.
- What's behind an answer is one click: the games, or the throws.
- All stages are put together, measured from the ledge. One stage at a time is too few games for now.

### Order

1. C, throws. It has the most to say and the least to build.
2. B, with the two offstage questions.
3. What works in neutral, as bars.

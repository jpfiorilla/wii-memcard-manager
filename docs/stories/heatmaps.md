# Heatmaps

December 28, 2026. **Status:** designed, nothing built.

A heatmap always looks like it's saying something. Most don't. So each idea was drawn from 111 real games first, and kept only if it passed two tests:

- **Does it hold up?** Split the games in half at random. If both halves don't draw the same map, it's noise.
- **Does it change what I do?** A map of where you stand holds up perfectly, and all it says is that you stand on the stage.

## Stories

1. I get sent offstage and know whether I'm in trouble yet, or have time.
2. They're offstage, and I know whether to go out or wait.
3. I throw them, and I already know the few places they can be.
4. I keep losing neutral, and I see what I was doing right before.
5. I have a Fox on Saturday, and I see all of this for Fox.
6. I never set a filter to get an answer. At most I pick who it's against.
7. There aren't enough games yet, and it says so instead of drawing something.
8. I see a spot on it and watch the games it came from.

## What held up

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

### The neutral heatmap

It was the first idea, and it's the one that didn't work. Where you are barely matters: it's close to even everywhere. What you were doing matters a lot.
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

### After a throw

97 upThrows on Fox at 30 to 75%, 24 frames after he leaves your hand, which is when you can act. He's in one of three places, one for each way he can DI, about a third of the time each (30, 35, 32). That's
the grab feeling, on purpose: you don't have to watch everything, only three spots.

## Looks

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

## Order

1. C, throws. It has the most to say and the least to build.
2. B, with the two offstage questions.
3. What works in neutral, as bars.

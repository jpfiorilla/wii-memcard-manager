# Games

December 27, 2026. A scenario is a few seconds, a clip is a stock, and the game they came from isn't in the app. Put whole games in, mainly so you
can talk to Claude about one.

**Built December 27, 2026:** B, with stories 1, 2, 4 to 10. Left for later: asking about a set (3), seeing what you already made from a game (11), and
finding games (12). "From replays…" is still there, since it does a whole folder at once. Frame data is only for the move they're in: all of a game at once
is a barcode.

## Stories

**Talking about it**

1. After a loss, I ask "where did I lose this?" and get an answer about the whole game, with moments I can click.
2. I ask about something that happened all game: "what do they do every time I shield?", "how did I keep getting hit out of neutral?"
3. I ask about a set: "what did they change after game 1?"
4. I ask about one moment, and the answer knows what led up to it.

**Watching it**

5. I open the game I just played without looking for a file.
6. I see how it went before I open it: who was ahead, when, and how it ended.
7. I jump from stock to stock.
8. Everything the player does with a clip works here: hitboxes, plus/minus, frame data, inputs, DI, stepping by frame, exporting. ⌘E is the whole game, or the part you picked.

**Using it**

9. I see something worth playing on the Wii, and make a scenario out of it there.
10. I see something worth keeping, and make a clip.
11. I see which scenarios and clips I already have from this game.
12. I find games by character, stage or opponent.

## Words

| | Use | Not | Why |
| --- | --- | --- | --- |
| The tab | **Games** | Replays | It's what you ask about. "Replay" already means something else here: where a scenario came from ("No DI without its replay") |
| The .slp | replay | .slp, file | What everyone calls it, for the few places that mean the file |
| Several in a row with one person | **Set** | Match, session | A match can be one game |
| How it ended | their stocks left, as heads | "Win", "3-stock" | It's how you'd read it off the screen |
| Someone dying | **You took a stock, You lost a stock** | Kill, death | |
| Where you are in it | 3:14 | 11680 | Frame numbers are for a few seconds. It still says the frame while you step |
| Making something from it | **Scenario, Clip** | Export, extract | With the D-pad direction that does the same in a game |
| The chat box | Ask about this game | | |

## Looks

| | What it is | Good | Bad |
| --- | --- | --- | --- |
| A. Last hits | Like Clips: a picture of the last hit of each game | Nice to look at | The last hit doesn't tell you what kind of game it was. Room for about 5 |
| **B. Stocks** (pick) | One line for each game, with every stock on it. You're pink | You see comebacks, quick stocks and close games without opening anything. Room for about 12 | No pictures |
| C. One game, opened | Opening a game shows its stocks as a list | Clear | The timeline under the player already says it |

With B, the timeline in the player has a head at every stock, theirs above and yours below. Click one to go to just before it.

## How it works

- It's the same player. A whole game (3:36) loads in under a second and plays in it today, with nothing changed.
- Claude can read the whole thing. Everything that happens in a game comes to about 75,000 to 130,000 characters, against a few thousand for a
  clip, so nothing has to be summarized first. It uses up more of your Claude limit per question, so a game is only read when you ask about it,
  and once per conversation.
- For a set, it gets each game in short, and reads the one it needs.
- The list comes from the folders the app already watches. It has to read each replay once for the stocks, newest first, and remembers.
- Only games with you in them. Doubles aren't in it.
- "From replays…" goes away: picking games here and making scenarios out of them does the same thing.
- Nothing here deletes a replay. They belong to Slippi, so there's no Trash in this tab.
- Hotkey: ⌘3, and the Trash moves to ⌘4.

## Order

1. The tab, the list with stocks, and the player with stocks on the timeline.
2. Chat about a game.
3. Scenario and Clip from anywhere in one, and "From replays…" goes away.
4. Sets in chat, and finding games.

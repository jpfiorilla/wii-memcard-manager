# Lessons

December 28, 2026. **Status:** B is built, except finding the game by itself, Claude knowing your lessons, and anything across lessons. How well Claude reads a real one
hasn't been tried yet: everything around it was tested with an answer written by hand.

A lesson is an hour of someone telling you what to fix, about games the app already has. A week later it's a video nobody opens again. Put the
transcript in, and get back what to work on, where it happened, and something to play.

## Stories

**Putting it in**

1. I drop in what I have: the transcript, and the replays or scenarios it was about if I have them. Any of them at once, or later.
2. I only have the transcript. It still tells me what to work on, just without places to look.
3. I don't remember which game it was. It finds it.
4. The coach sent the files, so they aren't in my Slippi folder. The lesson keeps its own copies.
5. It knows which one is me. If it isn't sure, it asks once, for the whole lesson.

6. I take a playlist of scenarios to the coach. They're together under a lesson before it happens, and the transcript goes on it after.

**After the lesson**

7. I see the two or three things to work on, not everything that was said.
8. Something the coach said five times is one thing, with five places.
9. The thing that clicked for me is there, even if the coach only said it once.
10. What I got wrong and was corrected on never comes back as advice.
11. I can always read what was really said.

**With the game**

12. I click a place and I'm watching it, with what the coach said about it.
13. I watch the whole game and the comments come up where they belong.
14. The lesson was about scenarios, and each one has its own comments.

**Using it**

15. I play those spots on the Wii tonight. "Clip this and try it" is one press.
16. I ask Claude about a new game, and it knows what my coach told me.
17. I hear the same thing in three lessons, and it says so.
18. Before the next lesson, I see what the last one was about.

## What real lessons look like

From two transcripts, both YouTube captions.

| | Talked over the game | Sat down together |
| --- | --- | --- |
| Length | 3 minutes | 65 minutes, 1,690 lines |
| Who talks | Only the coach | Both, often on the same line |
| Time in the video | Follows the game | Means nothing: eight minutes went on one upB |
| What to work on | A recap at the end | The coach writes it out loud at the end |

- **Who said it can't come from the captions.** The long one marks a change of speaker 51 times in 65 minutes, and most changes aren't marked. It has
  to come from what's said: one asks and explains why they did it, the other says what to do. A file with names in it (Zoom, Discord) is easier, and
  the names are used.
- **It matters who said it.** The player guesses, and the coach says no. Without knowing who's who, the guess looks like advice.
- **Captions mishear Melee.** "dare" is dAir, "snare" is nAir, "Ronald" is Randall, "KO to chase" is Kodo chase. The game settles it: "a delayed
  fair on your backside" was a dAir, because the replay has a dAir with a missed L-cancel right there and no fAir for 25 seconds.
- **When it's talked over the game, the moments find themselves.** Nine comments were checked against the three games of the set. In the right one all
  nine had what he was talking about in the 6 seconds before he said it, with the video starting about a second before the game. In the other two,
  the best any start could do was 3 and 4. The nine were picked while looking at the right game, so expect a bit less than nine.
- **When it's paused, times don't help.** It has to go by order and by what's described: last stock, he wall jumps, you dTilt, he upBs over it. Not tried
  yet, since the replay for that lesson wasn't there.

## Ways in

| | | |
| --- | --- | --- |
| **Drop or paste a transcript** (first) | .txt, .srt, .vtt, or copied from YouTube | Covers both of these today |
| **With .slp or .gci** (first) | Dropped with it, or added later by dropping them on the lesson | Optional. One or many |
| **Right-click a game or scenarios** (first) | "Add lesson…" | When you're already looking at it |
| A recording | It writes the transcript on your computer | Later. A big download, and slow |
| A YouTube link | | Not planned. Copying the transcript is quicker than keeping that working |

What each file adds:

- **.slp:** every comment gets a place, and any place can become a scenario or a clip. Tried on the game from the short one: all 10 places became scenarios, in
  seconds. They haven't been played on a Wii. It can't be done when there's no replay, or for a comment that can't be placed.
- **.gci:** the scenario is the place. If it came from a replay that's also there, they're joined.
- **Both, or several games:** comments go to whichever one they're about. A comment about play in general belongs to the lesson only.
- **Neither:** it looks through your games for a match, and asks before using one. With no match, no places.

## Looks

| | What it is | Good | Bad |
| --- | --- | --- | --- |
| A. Transcript | Everything said, beside the game. You're pink | Nothing is lost | It's the hour again, only smaller |
| **B. Takeaways** (pick) | Two or three things, the times they happened, and the rest behind "more". The comment shows on the game when you get there | You know what to work on without reading. The transcript is one click in | It decides what matters, so it can be wrong. You can move, fix or remove any of them |
| C. Captions | No page for it. A whistle on the game, and comments while you watch | The least there could be | You have to watch it all to find out what to work on. Nothing to show when there's no replay |

- A yellow dot on the timeline for each place, only while the lesson is open.
- **Lessons are in Games,** above the games they're about, with a whistle. Five tabs don't fit, and a lesson is about a game nearly every time. One with
  no game is a line of its own under its date.
- "Make 8 scenarios" makes them all, a few seconds before each place, and puts them in a playlist named after the lesson.

## How it works

- Claude reads the transcript once, when you add it, and the result is kept. That sends the transcript and what happened in the games, and needs Claude to
  answer in the Chat tab. Without it, it's a transcript you can read.
- It gets the list of what happened in the game, like the chat does now, and has to pick moments from that list. It can't make one up.
- **A comment it can't place says so.** No place is better than the wrong one.
- Every takeaway keeps the lines it came from, so "why does it say this?" is one click.
- If something the coach said doesn't match the game's numbers, both are shown. It doesn't take a side.
- What the coach says goes to Claude as the coach's advice, not as fact about the game, and only at "This clip and your notes" and up.
- Lessons stay on this computer.

## Order

1. Add a transcript, with or without files. Who said what, takeaways, and the transcript behind them.
2. Places in the game, dots, and the comment on the game. First for ones talked over the game, then paused ones.
3. Scenarios from a lesson, in a playlist.
4. Claude knows your lessons.
5. The same thing across lessons, and what the last one was about.

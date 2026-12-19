# Design pass against the user stories

Each story in `user-stories.md`, walked through the app as of v1.6.0. **Holds** means it already
works. **Fixed** means this pass changed it. **Open** means it still needs a decision or more work.

| # | Story | Verdict | What changed or what's left |
|---|---|---|---|
| 1 | Back from a tournament | Fixed | Savestates only worked if your connect code was in the replay, and offline setups have none, so a tournament folder made nothing. Now offline games find you by nametag, port or character from clip settings, then by who pressed D-pad down. |
| 1 | Back from a tournament | Fixed | Savestates from old replays were dated by when the game was played, so they could miss the Latest playlist. Now they're dated when they're made, which is what "Latest" should mean right after you run it. |
| 1 | Back from a tournament | Open | If you didn't press D-pad down during a set, nothing gets made. A follow-up could make savestates from moments the app can find on its own (stocks lost, kill combos the clipper already finds). |
| 2 | One set to drill | Holds | Pick the set's folder and turn Include subfolders off. |
| 3 | A night of SlippWii | Holds | Auto-Improover handles it with nothing to do on the Mac. |
| 4 | Forgot Auto-Improover was off | Holds | The ledger only has the games Auto-Improover handled, so From replays shows the rest as new. |
| 5 | A friend played on the Wii | Fixed | Games that weren't yours used to count as "no D-pad down presses". The result now lists them as "games weren't yours". Online games still go only by connect code, so a friend playing Marth never counts as you. |
| 6 | Coach sent replays | Holds | Change the base folder once with the folder button; the app remembers it. |
| 7 | Prepping for one matchup | Holds | The matchup tiles do this in one click. |
| 8 | Half the savestates are junk | Open | Deleting them on the Wii now works (story 15). In the app, only recordings on the card can be deleted. Deleting one that's filed away in an opponent folder still means going to Finder. Worth a "browse all recordings" view with delete. Deleted savestates don't come back from From replays (the ledger remembers the game). |
| 9 | The window is too short | Fixed | Settings has "Seconds before each press" under Auto-Improover, so changing it no longer means editing `clipper.json`. Redo done games remakes old ones. |
| 10 | Fresh setup | Fixed | From replays no longer refuses to run without a connect code in `clipper.json`. Settings explanations moved into tooltips. |
| 10 | Fresh setup | Open | The Wii mirror's IP still only lives in `clipper.json` (Edit Clip Settings…). It belongs in Settings next to Wii sync. |
| 11 | No Wi-Fi at the venue | Holds | Putting the SD card in copies the current card. |
| 12 | Last night's kill combos | Holds | Menu bar, Play Latest Clips. |
| 13 | Did it work? | Holds | A notification names what was made. Savestate files are now named after the savestate and the day it was made, e.g. `falco FoD 2.22 - 2026.12.18.gci`, so the card list reads cleanly. |
| 15 | Deleted junk on the Wii | Fixed | Before each pull, TM Sync uploads the directory of the card it has; recordings the Mac sent that are gone move into `Deleted on Wii/` in the recordings folder, and the card is rebuilt before the Wii downloads it. Putting the SD card in the Mac does the same. A card with none of the Mac's saves, or one missing more than half its recordings at once, is treated as replaced or wiped and nothing moves. |
| 14 | Back after a break | Holds | Latest is what was made most recently; File older recordings by opponent moves the rest out without deleting. |

## Choices made here

- **Deleted on the Wii means moved, not deleted.** Recordings go to `Deleted on Wii/` in the
  recordings folder (with a log of each move), so a mistaken detection costs nothing. The app skips
  that folder when building cards.

- **Dating savestates when they're made, not when the game was played.** v1.6.0 did the opposite.
  The stories that use From replays (tournament, coach replays, forgot the switch) all want the
  result on the Wii now, and Latest is how it gets there.
- **Date format in file names is `2026.12.18`.** Neither file names nor TM:CE savestate names allow
  `/`. The name shown inside TM:CE is unchanged (opponent, stage, game clock).
- **Who is you, in order:** connect code when the game has them (and then nothing else counts);
  otherwise nametag, port, character, and last whoever pressed D-pad down. The first check that
  picks exactly one player wins, which settles dittos by the button press.

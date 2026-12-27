# How your reps went

Training Mode sends every rep of a scenario to the laptop while you play, and Claude looks at how they went.

**Status:** the Wii's side, the format and keeping them are built, and tried without a Wii. Nothing in the app shows them yet. A *rep* is one go at a scenario, from the restore to the next one.

## Stories

**1. I drilled something and want to know if it's getting better.**
I did "sheik DL 2.47" 30 times last night. *Worked when:* it says how many worked, and whether the last 10 went better than the first 10.

**2. I practice without thinking about the laptop.**
*Worked when:* I press nothing extra. No menu, no naming, no wait between reps. Every rep since I loaded the scenario is there.

**3. I want to see the reps, not only a number.**
*Worked when:* I can play any rep like a clip, with hitboxes, inputs and frame data, and next to what I did in the real game.

**4. I keep dropping it and can't tell why.**
*Worked when:* it finds what the drops have in common, like "you dash 3 frames late in 9 of the 12 you dropped", and every one of those is a link to the rep.

**5. We agreed on an answer in the chat. Did I practice that?**
Claude and I said shieldbreaker while retreating. *Worked when:* it knows which reps tried it and how they did, and says so if I drilled something else.

**6. I know the answer but can't do it yet, or I can do it but don't know when.**
Those need different practice. *Worked when:* it tells them apart: the right idea with late inputs, or clean inputs on the wrong idea.

**7. It isn't sure what I was going for.**
*Worked when:* it asks once ("were you trying to bait the shield here?") instead of deciding, and remembers the answer.

**8. I only messed around in it.**
*Worked when:* reps under a second, and ones where I put the controller down, don't count as drops.

**9. It worked in the Lab. Does it work in a game?**
*Worked when:* it finds the same spot in my later replays and says whether I did it.

**10. The drill got too easy.**
The CPU does the same thing every rep. *Worked when:* it says I've got this version, and offers more slots or random DI.

## How it gets here: something of its own

A rep isn't a game and isn't a scenario, so it's a new kind of thing, described in [reps-format.md](../reps-format.md): both players on every
frame, the inputs, and which scenario it was. The app reads it as movement, the same as a clip's, so the player can show one as it is.

Training Mode sends it itself when the rep is over. It uses the server TM Sync already gets the card from.

| Piece | What's there | Where |
|---|---|---|
| Record and send reps | Built | `reps` branch of TM-CE-horse: `src/reps.h`, `reps_core.h`, `reps_net.h` |
| Let Training Mode on the network | Built: regular Nintendont can put GameCube games online, and a 25-line change opens that to Training Mode | `tm-sync/nintendont/reps.patch` |
| Take them and keep them | Built | `electron/main/reps/` |
| Start that Nintendont | To do. Until then, `nintendont=` in TM Sync's `config.ini` | `tm-sync/` |
| Show them | To do | |

### What it leaves alone

- **The Slippi folder.** Reps never look like games, so Auto-Improover, clips and anything else that reads replays never see one. They were going to
  be `.slp` files, and every one of those would've needed telling apart.
- **The card and the scenarios.** Nothing is written to either. A rep only says which scenario it was.
- **Your Nintendonts.** This one is a third, in a folder of its own. Regular and Slippi Nintendont aren't touched.
- **Training Mode anywhere else.** It looks for a mark that only this Nintendont leaves, and without it does nothing: in Dolphin, on a GameCube, or on
  regular Nintendont.
- **The game's speed.** It does one small step a frame and never waits for the network. The memory it uses is what Nintendont keeps for games that go
  online.

On the laptop they're in `reps`, with a folder per scenario. Deleting it loses the reps and nothing else.

### What's been tried

118 stretches of real games, sent as reps by the Wii's own code running on an emulated PowerPC, over a real network connection to the real server.
All 118 came back the same, down to every input. A rep of 8 seconds takes 11 KB.

When the laptop is asleep, reps wait on the Wii. There's room for around two minutes of them, and then the oldest go.

## What it can and can't judge

- **Can:** what you did, on which frame, how it ended, how often, and whether that's changing.
- **Can't:** what you understood. Ten perfect reps can be memorized, because the CPU plays a recording. The closest thing is choosing right
  when it varies (10), and doing it in a real game (9).
- **Whether it "worked" depends on the scenario.** Did it hit, did it kill, did you get back? You say it once, in your words, or it goes by
  what you agreed on in the chat.
- **Who sees them:** reps follow the level picked in the Chat tab, like everything else.

## Only a Wii can say

1. **Does it cost frames?** It shouldn't: it's far less than Slippi does.
2. **Does the memory card still work next to it?** Nothing they use overlaps, going by the code.
3. **Does the sound or the picture stutter** while a rep is being sent?

## Order

1. ~~The Lab records and sends, the app keeps them.~~
2. Try it on the Wii.
3. TM Sync starts the right Nintendont by itself, and the app puts it on the SD card.
4. The app plays reps like clips (2, 3). Useful before any AI.
5. Counting and comparing, without Claude (1, 8), then Claude on top (4-7), then the later ones (9, 10).

## Where this goes

A Melee assistant that watches every game, so nobody has to press D-pad down. SlippWii games already arrive by themselves, and with this, practice does
too. What's left is choosing the spots: missed punishes are the first kind it finds without a press.

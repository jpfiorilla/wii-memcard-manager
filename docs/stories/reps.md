# How your reps went

Training Mode keeps every rep of a scenario, the laptop picks them up, and Claude looks at how they went.
Needs a change in TM-CE-horse, in TM Sync and here. A *rep* is one go at a scenario, from the restore to the next one.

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

## How it gets here: as replays, while you play

No card and no quitting. Training Mode sends each rep out the way SlippWii sends a game, so it lands on the laptop as its own `.slp` through the
same Console Mirror. The app already reads those, with hitboxes, inputs and frame data.

| Piece | Today | To build |
|---|---|---|
| Split up reps | Auto restore and D-pad left both go through `Record_Restart` in `lab.c` | End the replay and start the next one there |
| Send frames | Slippi codes send them, but only in Versus, and they'd clash with Training Mode (both patch `800679bc`) | Send the same events from the Lab itself: `0x35` to `0x3C`, layouts in `slippi-ssbm-asm/Recording` |
| Know which scenario | The file's name is read when it loads | Put it in the replay's match id, which Versus leaves empty |
| Get them off the Wii | Slippi Nintendont streams to the laptop, but a memory card doesn't work in it: slot A's transfers are thrown away in `kernel/EXI.c`. Regular Nintendont has the card, but no stream | Slippi Nintendont with slot A's card back on, and without its own codes for `GTME`. The card is at `0x11000000`, the stream's buffer at `0x12B80000`, so they don't overlap |
| Start it | TM Sync starts regular Nintendont | Start this one, with its settings |
| Show them | Mirrored games are in the Spectate folder | Tell reps from games by the match id |

## What it can and can't judge

- **Can:** what you did, on which frame, how it ended, how often, and whether that's changing.
- **Can't:** what you understood. Ten perfect reps can be memorized, because the CPU plays a recording. The closest thing is choosing right
  when it varies (10), and doing it in a real game (9).
- **Whether it "worked" depends on the scenario.** Did it hit, did it kill, did you get back? You say it once, in your words, or it goes by
  what you agreed on in the chat.
- **Who sees them:** reps follow the level picked in the Chat tab, like everything else.

## Not known yet, so first

1. **Does sending cost frames?** Versus sends about as much per frame without dropping any, but the Lab does more.
2. **Does the memory card work next to the stream?** It should from the code. Only a Wii can say.

## Order

1. The Lab sends reps. Slippi Dolphin on the laptop has the same receiver, so this can be tried without the Wii.
2. Nintendont with both. Tried on the Wii.
3. The app plays reps as clips (2, 3). Useful before any AI.
4. Counting and comparing, without Claude (1, 8), then Claude on top (4-7), then the later ones (9, 10).

## Where this goes

A Melee assistant that watches every game, so nobody has to press D-pad down. SlippWii games already arrive by themselves, and with this, practice does
too. What's left is choosing the spots: missed punishes are the first kind it finds without a press.

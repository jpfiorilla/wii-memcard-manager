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

## What a rep has to keep

Inputs alone aren't enough. The app can't run Melee, and with random DI the same inputs go differently every time. So each frame keeps
your inputs and, for both players: action state and its frame, position, facing, % and whether they're on the ground.

Cut from real games, a 6.5 second rep is 10.5 KB, and about **1.9 KB** packed. That's 4 reps to a memory card block, so 100 reps are about 25 blocks.
(Packed with zlib. Training Mode packs with its own LZ77, so that number needs checking there.)

## How it would get here

| Step | Today | To build |
|---|---|---|
| Split up reps | Auto restore and D-pad left both go through `Record_Restart` in `lab.c` | Close the rep and start the next one there |
| Keep them | Only recording slots, in RAM | A buffer for reps, oldest out first |
| Know which scenario | The file's name is read when it loads | Keep it with the reps |
| Write them | Saving a recording from the menu | One file per scenario, `TMREP…`, on the way out of the Lab. The Lab only lists `TMREC`, so they don't clutter it |
| Send them | TM Sync sends the card's directory when it starts, before it gets a new card | Send the rep files too, **before** the new card replaces them |
| Show them | Replays and scenarios | Read a rep as a clip |

**When they arrive:** TM Sync runs before Training Mode, so reps from tonight arrive the next time it's started, not when you stop playing.

## What it can and can't judge

- **Can:** what you did, on which frame, how it ended, how often, and whether that's changing.
- **Can't:** what you understood. Ten perfect reps can be memorized, because the CPU plays a recording. The closest thing is choosing right
  when it varies (10), and doing it in a real game (9).
- **Whether it "worked" depends on the scenario.** Did it hit, did it kill, did you get back? You say it once, in your words, or it goes by
  what you agreed on in the chat.
- **Who sees them:** reps follow the level picked in the Chat tab, like everything else.

## Not known yet, so first

1. **Is there enough RAM for the buffer?** Saving a recording already needs a lot at once.
2. **How long does writing the file take** on the way out of the Lab?
3. **What's lost if you turn the Wii off** without leaving the Lab? As designed, everything since the last write.

## Order

1. On the Wii only: keep the reps, write the file, look at it by hand. Answers all three questions.
2. TM Sync sends it, and the app plays reps as clips (2, 3). Useful before any AI.
3. Counting and comparing, without Claude (1, 8).
4. Claude on top (4-7), then the later ones (9, 10).

# Talking to Claude about a clip

Nothing here is built yet. The mockup is on the "Chat" page of the design canvas. Its answers are about your
real wcbq clip, and I checked every frame number in them against the replay.

## User stories

**1. How'd he get out of that?**
I thought I had him, and I don't see what he did. I want the moment it slipped, not a recap.
*Worked when:* it names the frame, and I can go there from the answer.

**2. Was it me or him?**
A combo dropped. Either I was late, or it was never true.
*Worked when:* it says which one, and by how many frames.

**3. Show me.**
Frame numbers in a paragraph mean nothing until I see them.
*Worked when:* I click a frame and the player goes there. I click a range and that part plays.

**4. What if I'd done something else?**
I want to know if fAir would've worked there.
*Worked when:* it does the math from the frame data, and says which part is a guess.

**5. Don't make it up.**
I'm building habits on this. A confident wrong frame is worse than no answer.
*Worked when:* every number comes from the clip or the frame data. When it can't know, like what they were
thinking, it says so.

**6. Tell me when I'm wrong.**
I ask why I missed an L-cancel that I didn't miss.
*Worked when:* it corrects me, and doesn't explain something that never happened.

**7. I already know the game.**
*Worked when:* it's a few sentences, in player words. No drills or scenarios I didn't ask for.

**8. It got that wrong.**
*Worked when:* I can say so in one click, and it never gets that one wrong again.

**9. Leave me alone.**
*Worked when:* it's a tab. It never talks first, and nothing leaves my Mac until I ask something.

## Design

- **The side panel gets two tabs, Scenarios and Chat.** The player stays put, so you watch while you talk.
- **The tabs look like manila folders.** The open one joins the panel under it, and the other sits behind.
- **`Command L` opens Chat with the cursor in the box,** and goes back to Scenarios. It works while you're typing. Both tabs
  show it in their tooltips.
- **List and Grid** stay beside the tabs, only while Scenarios is open.
  `C` switches. List and Grid stay with Scenarios.
- **One chat per scenario.** Pick another and you get that one's chat.
- **Frames are buttons.** `113` goes there and pauses. `90-109` plays that part on a loop and marks it on the
  timeline.
- **"Checked the clip"** shows what it looked at when you hover it.
- **Starter questions** only show up when the clip can answer them.
- **Marked wrong:** a small flag on every answer. Say what's wrong, and it becomes a test.

## What it gets to know

The app does the counting. Claude does the explaining. It never works out a frame or a knockback in its head.

| What | From | Have it? |
|---|---|---|
| Every state, frame by frame, with hits, percent, hitstun, hitlag, shieldstun, L-cancels and invul | The replay | Most of it, from frame data |
| Both players' inputs | The replay | Yes, in the preview |
| Positions, distance, who has center or ledge | The replay and stage shapes | Positions yes, the rest no |
| Startup, hit frames, IASA, hitboxes | libmelee | Yes |
| Damage, angle and knockback of each hitbox | FightCore. It's GPL, so I'd check how we can include it | Needs work |
| Knockback, hitstun, CC and ASDI down, shieldstun and DI | A calculator it can use | In my Melee notes, not in the app |
| How the engine works, with sources | The Melee mechanics notes we've been building | Yes, needs trimming |
| Your matchup notes and Marth rules | A folder you pick, off by default | Later |

It starts with a short event list and looks closer when it needs to. This is the real one for the part about
the shield:

```
 70  Roy    techs, rolls right on the left platform. Invul 70-89
 73  Marth  Turn. First frame after upTilt, 0 late
 91  Marth  Jumpsquat
107  Marth  upAir
110  Roy    Shield
113  Marth  upAir hits shield
119  Roy    slides off the platform
126  Marth  upAir land, L-canceled, 7 frames
```

## Testing it

**1. Is the event list right?** Normal tests, no Claude involved. If this is wrong, everything is.

**2. Are the answers right?** Real clips, with answers worked out from the replay. A first set from this clip:

| Question | It passes if |
|---|---|
| Was the second upTilt true? | Yes, hits on 43, hitstun through 46 |
| How late was I after the first upTilt? | 1 frame |
| How'd he shield the upAir? | Open 90-109, shield on 110, upAir on 113 |
| Which of my moves hit? | upTilt, upTilt, upAir and upTilt. The first upAir hit shield, and the fAir missed |
| Why did I miss the L-cancel on that upAir? | Says you didn't miss it |
| Did he mean to roll in? | Says it can't know |
| What should I practice? | Talks about this clip, and doesn't make up a drill |

**3. Is it making anything up?** Code checks every answer: each number has to appear in something it looked up.
This catches the worst mistakes, and it can run on every real answer too, not only in tests.

**4. Is it worth reading?** Only you can judge this. Rate about 20 answers once. After that, another Claude
grades to match your ratings, and we check it against you now and then.

- Start with 20 to 50 questions from clips that confused you. Anthropic suggests that size to start.
- Ask each one 3 times, since answers vary. All 3 have to be right.
- Half the set should be questions with a trap, so it doesn't learn to always find a mistake.
- Anything you mark wrong joins the set.
- Run it when we change what Claude is told, or when a new model comes out.

## Whose Claude

| | How | Cost | Catch |
|---|---|---|---|
| **Claude app** | #24 already connects it. Add the clip tools | Your plan | Not in our window, so frames can't be clicked |
| **Chat tab** | An API key from the Claude Console, kept in the Mac's keychain | My guess is around 10 cents a question on Opus, half that on Sonnet | Paid apart from your plan |

Anthropic doesn't let other apps sign in with a Claude plan, so the tab needs a key.

## Order

1. Event list, clip tools and calculator, on #24. You can talk about clips in the Claude app right away.
2. The tests, so we know it's good before we build a window for it.
3. The Chat tab, using the same tools.

Frame data comes first, because the event list needs it.

## Questions for you

1. **Is an API key OK for the tab?** If not, we stop after step 2 and use the Claude app.
2. **Is that order right,** or do you want the tab sooner?

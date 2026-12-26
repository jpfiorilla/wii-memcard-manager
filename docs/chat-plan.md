# Talking to Claude about a clip

**Built:** the event list, the tools, the tab, the number check, notes and levels, and the same clip tools for AI
apps. **Not built:** damage, knockback, CC and DI math, and your matchup notes. The mockup is on the "Chat" page
of the design canvas.

Code: `electron/main/chat/`. What Claude is told is in `prompt.ts`. Run `ANTHROPIC_API_KEY=... npm run test:chat`
after changing it.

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

**10. Don't make me say it twice.**
I told it I always roll after a missed tech. Next week, on another clip, it should know.
*Worked when:* it's in my notes, the next chat uses it, and the Claude app can read it too.

**11. How much does it get to see?**
I might want it on this clip and nothing else.
*Worked when:* I pick that in the chat, I can always see what I picked, and it never looks at more on its own.

**12. That's not a habit.**
It saw me do something once and wrote it down like I always do it.
*Worked when:* it only notes what I tell it, or what it saw in two clips or more. I can change or delete any of it.

## Design

- **The side panel gets two tabs, Scenarios and Chat.** The player stays put, so you watch while you talk.
- **The tabs look like manila folders.** The open one joins the panel under it, and the other sits behind.
- **`Command L` opens Chat with the cursor in the box,** and goes back to Scenarios. It works while you're typing. Both tabs
  show it in their tooltips.
- **List and Grid** stay beside the tabs, only while Scenarios is open.
- **One chat per scenario.** Pick another and you get that one's chat.
- **Frames are buttons.** `113` goes there and pauses. `90-109` plays that part on a loop and marks it on the
  timeline.
- **"Checked the clip"** shows what it looked at when you hover it.
- **Starter questions** only show up when the clip can answer them.
- **Marked wrong:** a small flag on every answer. Say what's wrong, and it becomes a test.

## What it can look at

Picked under the box, in the chat. Each one adds to the one before.

| | It looks at | It keeps |
|---|---|---|
| **This clip** (to start with) | The clip in the player | That clip's chat |
| **This clip and your notes** | Your notes too | What you tell it about your play |
| **All your scenarios** | Your other clips too, when a question needs them | What it sees in two clips or more |

- It only looks at anything after you ask something.
- When a question needs more than it can see, it says so. It never changes the setting itself.
- Marking an answer wrong deletes any note that came with it.
- There's no way for an app to write to the memory in your Claude app. Instead, the Claude app can read and add to the
  same notes once you connect it and turn on "Use your notes". Asking it once to remember that your Melee notes are in
  Wii Memcard Manager helps it think to look.
- AI apps can only look until you turn on "Make changes".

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

Picked in the menu under the box.

| | How | Cost | Catch |
|---|---|---|---|
| **The Claude app** (to start with) | Connect it once. A question typed in Chat opens there with the clip's id, and you press send. It looks at the clip through `electron/mcp`, and can take the player to a frame | Your plan | The conversation is in another window |
| **Here** | An API key from the Claude Console, kept in the keychain | About 5 to 10 cents a question | Paid apart from your plan. Max, Ultra and Team plans come with some API credit each month |

[Anthropic doesn't let an app offer Claude sign-in or plan usage](https://code.claude.com/docs/en/legal-and-compliance) to
the people who use it without approval, so answering here needs a key.

### Your own Claude Code

If you use Claude Code yourself, you can switch it on for your own computer, and answers show up here on your plan. The app
doesn't offer it, and it's off for everyone who hasn't done this:

1. Install [Claude Code](https://claude.com/claude-code) and sign in with `claude auth login`.
2. `mkdir -p ~/"Library/Application Support/Wii Memcard Manager/chat" && touch ~/"Library/Application Support/Wii Memcard Manager/chat/own-claude-code"`
3. Open Chat. Delete that file to switch it off.

The app runs Claude Code as it comes, without any of its file or terminal tools, and never sees the sign-in. It gets the same
tools as an API key would for that question, and answers are checked the same way. Before this could be offered to everyone,
Anthropic would have to approve it.

The Claude app gets its tools from the running app, so updating Wii Memcard Manager doesn't mean connecting it again.
Versions connected before 1.11.0 need it once more.

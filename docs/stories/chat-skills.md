# Claude coaches like a coach

**Status:** built, on the `chat-skills` branch.

Claude can already read a clip frame by frame. These are for what to say about it.

## Stories

**1. What should I have done?**
I got hit, and I ask what I should have done.
*Worked when:* it finds the earliest moment it went wrong, not only the last hit, and says what was safer there.

**2. Could I have reacted to that?**
*Worked when:* it counts: the frame the cue shows, plus my 15 frames, plus the startup of my answer. If that's too late it says it was a guess, and between which two things.

**3. It was a 50/50 and I guessed wrong.**
*Worked when:* it doesn't call that a mistake. It says what covers both, or which one loses less.

**4. They missed, and I got nothing.**
*Worked when:* it says where I had to be standing for the whiff punish.

**5. I got the hit and dropped the punish.**
*Worked when:* it says whether the next hit was guaranteed, something I had to react to, or a read.

**6. What do I practice?**
*Worked when:* it's one thing, small enough for tonight.

**7. Don't lecture me.**
*Worked when:* the answer is about this clip. It never says which guide or idea it's using unless I ask.

## How

Seven short guides in `electron/main/chat/skills/`, one for each kind of question. Claude gets a list of them and reads the one that fits
before it answers, at every level. Adding one is adding a file.

They're written in our own words, from Kodorin's *Melee Fundamentals For Improvement v2* and lloD's *Guide to Improvement*.

## Decided

- **Your reaction time is 15 frames.**

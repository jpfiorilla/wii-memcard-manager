# User stories

Real situations someone is in when they reach for this app. Each one says what happened, what
they want, and what "it worked" looks like. `docs/design-pass.md` walks each story through the app
and records what changed because of it.

Add a story whenever a real session turns up something new. Keep them about life, not features:
"I got back from a tournament", not "I clicked From replays".

---

### 1. Back from a tournament with new replays
**What happened:** They played a weekend tournament. The TO's setups saved Slippi replays, and they
copied their sets onto the Mac, one folder per tournament with a folder per set inside.
**They want:** Practice the spots they marked or lost, on the Wii, this week.
**Worked when:** They pick the tournament folder, the app makes savestates from those games, and
the next TM Sync puts them on the card without any other step.
**Watch out for:** Offline setups have no connect codes. The opponent may be the same character.
They may not have pressed D-pad down mid-set.

### 2. One set they want to drill
**What happened:** They lost a close set to a particular player and want only those games.
**They want:** Savestates from that one set, not the whole bracket.
**Worked when:** They pick the set's folder with subfolders off, and only those games are used.

### 3. A normal night of SlippWii
**What happened:** They played online on the Wii and pressed D-pad down at moments they want to
practice.
**They want:** Those moments waiting in TM:CE next time they boot TM Sync.
**Worked when:** Nothing to do on the Mac. Auto-Improover is on, the savestates appear, the card
updates.

### 4. Forgot Auto-Improover was off
**What happened:** They played a session with the switch off, then noticed.
**They want:** The savestates from that session anyway.
**Worked when:** From replays on the Wii mirror folder shows only that session's games as new, and
running it makes them.

### 5. A friend played on their Wii
**What happened:** Friends came over and played on the setup while they weren't playing.
**They want:** Nothing from those games.
**Worked when:** Games they aren't in produce nothing, and the result says so plainly instead of
looking like nothing worked.

### 6. Coach sent replays
**What happened:** A coach reviewed their games and sent back replays, or the files are in a shared
Drive folder, not in the mirror folder.
**They want:** Savestates from the moments in those files.
**Worked when:** They point the base folder somewhere else once, pick the folder, run it.

### 7. Prepping for one matchup
**What happened:** Their next bracket is full of Falcos.
**They want:** The card full of Falco situations.
**Worked when:** One click on the Falco tile puts the newest Falco recordings on the card.
**Watch out for:** Latest and the matchups are what gets used nearly every time. Other playlists stay
out of the way.

### 8. Half the savestates are junk
**What happened:** They pressed D-pad down too eagerly, or tm_replay caught a bad moment, and many
savestates are useless.
**They want:** Clear them out quickly, including ones not on the card right now, without them
coming back.
**Worked when:** They can tell it's junk by watching it, delete it from right there, and land on the
next one. Re-running From replays doesn't bring them back.

### 9. The window is too short
**What happened:** Six seconds before the press doesn't include how the situation started.
**They want:** Longer savestates from now on, and the recent ones redone.
**Worked when:** They change the length in Settings (not a JSON file) and redo the games they care
about.

### 10. Fresh setup on a new Mac
**What happened:** New machine, or first time using the app.
**They want:** Get to "the Wii gets my recordings" with as little reading as possible.
**Worked when:** Choose the recordings folder, put the SD card in once, done. Anything else it needs
it asks for in the place they would look.

### 11. No Wi-Fi where the Wii is
**What happened:** Playing at a friend's or a venue where the Wii can't reach the Mac.
**They want:** The card on the SD card before they leave.
**Worked when:** Putting the SD card in the Mac copies the current card onto it.

### 12. Watching last night's kill combos
**What happened:** They want to see the highlights from a session, or find something to post.
**They want:** Play them back without hunting for files.
**Worked when:** Menu bar, Play Latest Clips.

### 13. Did it actually work?
**What happened:** They pressed D-pad down a few times and aren't sure anything happened.
**They want:** A quick yes or no without opening logs.
**Worked when:** A notification after the game names what was made, and the app shows the new ones
playing, so they can see it caught the right moment.

### 14. Coming back after a break
**What happened:** They haven't played in a month and the folder has hundreds of recordings.
**They want:** A card that reflects what they're working on now.
**Worked when:** Latest still means what they made most recently, older ones are filed away, and
nothing was deleted.

### 15. Deleted junk savestates on the Wii
**What happened:** While practicing in TM:CE they deleted savestates that turned out useless.
**They want:** Those gone from the recordings folder too, so the next sync doesn't put them back.
**Worked when:** The next TM Sync (or putting the SD card in the Mac) takes them out of the
recordings folder on its own, somewhere they can still get them back from.
**Watch out for:** A formatted or swapped SD card looks like "everything was deleted".

### 16. Which one is this again?
**What happened:** The card lists 25 savestates with names like `fox DL 1.12`, and they don't remember
what any of them are.
**They want:** To see the situation without loading it on the Wii.
**Worked when:** The situation is on screen without hunting for it: stage, both characters, percents.
If it came from a replay that's still on the Mac, the whole clip plays.
**Watch out for:** Ones made by hand in TM:CE only have a first moment to show, so a still has to be
enough. A screen full of moving clips is too much to take in: one plays at a time, any others are stills.

### 17. Ten new ones from last night
**What happened:** They played for an hour with Auto-Improover on. There are ten new Fox savestates
and maybe four are worth drilling.
**They want:** To go through the new ones once, keep the good ones and cut the rest.
**Worked when:** They watch each one, make one decision, and the next plays by itself. Ten take a
minute or two, without going back to the mouse each time.
**Watch out for:** There are nearly always new ones, so sorting is a view they switch to when they feel
like it, never something that opens by itself. A wrong cut has to be easy to take back.

### 18. That one where he recovers high
**What happened:** They remember the situation, not the file name or the day.
**They want:** To find it by what it looks like.
**Worked when:** They narrow to the matchup, recognize it from the stills, and read off the name to
pick in TM:CE's list on the Wii.
**Watch out for:** The name shown has to be the one TM:CE shows, not the file name.

### 19. The same moment twice
**What happened:** They pressed D-pad down twice in a second, so there's `fox DL 1.14` and
`fox DL 1.14 (2)`, using two of the 25 slots.
**They want:** One of them.
**Worked when:** They can see the two are the same situation and which starts better, and drop the
other.

### 20. A good one got pushed off the card
**What happened:** They've been working on `fox drillshines you at ledge` for two weeks. A big session
made enough new savestates that Latest dropped it.
**They want:** That one on the card until they say otherwise, with new ones filling the rest.
**Worked when:** They mark it as a keeper once, and it's still there after the next sync.

### 21. Knowing what it is without watching it
**What happened:** They worked out that `fox PS 1.57` is worth coming back to. Tomorrow it will be
`fox PS 1.57` again, here and in TM:CE's list on the Wii.
**They want:** To call it what it is, in their own words.
**Worked when:** They rename it while it's playing, and the Wii shows the new name too.
**Watch out for:** TM:CE names are at most 31 characters and only allow some punctuation.

# User stories

Real situations someone is in when they reach for this app. Each one says what happened, what
they want, and what "it worked" looks like. `docs/design-pass.md` walks each story through the app
and records what changed because of it.

Add a story whenever a real session turns up something new. Keep them about life, not features:
"I got back from a tournament", not "I clicked From replays".

## What all of them are for

**Take a load off the player's mind.** In a grab you know what state they're in, about how long you have, and that it's your turn, so
you can relax and think. Most other hits feel like anything could happen. They're just as fixed, but nobody can see it. The app shows it
until you know it without looking.

So, for anything new:

- **Does it settle something?** Whose turn it is, how long there is, what was open. "Now there's one less thing to wonder about" is the best result.
- **Does it ask for anything?** Things to clear out, decide or keep up with are load. So are lists nobody asked for.
- **Is it the least that says it?** One number over two. More detail is there when you turn it on, and off until then.

---

### 1. Back from a tournament with new replays
**What happened:** They played a weekend tournament. The TO's setups saved Slippi replays, and they
copied their sets onto the Mac, one folder per tournament with a folder per set inside.
**They want:** Practice the spots they marked or lost, on the Wii, this week.
**Worked when:** They pick the tournament folder, the app makes scenarios from those games, and
the next TM Sync puts them on the card without any other step.
**Watch out for:** Offline setups have no connect codes. The opponent may be the same character.
They may not have pressed D-pad down mid-set.

### 2. One set they want to drill
**What happened:** They lost a close set to a particular player and want only those games.
**They want:** Scenarios from that one set, not the whole bracket.
**Worked when:** They pick the set's folder with subfolders off, and only those games are used.

### 3. A normal night of SlippWii
**What happened:** They played online on the Wii and pressed D-pad down at moments they want to
practice.
**They want:** Those moments waiting in TM:CE next time they boot TM Sync.
**Worked when:** Nothing to do on the Mac. Auto-Improover is on, the scenarios appear, the card
updates.

### 4. Forgot Auto-Improover was off
**What happened:** They played a session with the switch off, then noticed.
**They want:** The scenarios from that session anyway.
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
**They want:** Scenarios from the moments in those files.
**Worked when:** They point the base folder somewhere else once, pick the folder, run it.

### 7. Prepping for one matchup
**What happened:** Their next bracket is full of Falcos.
**They want:** The card full of Falco situations.
**Worked when:** One click on the Falco tile puts the newest Falco scenarios on the card.
**Watch out for:** Latest and the matchups are what gets used nearly every time. Other playlists stay
out of the way.

### 8. Half the scenarios are junk
**What happened:** They pressed D-pad down too eagerly, or tm_replay caught a bad moment, and many
scenarios are useless.
**They want:** Clear them out quickly, including ones not on the card right now, without them
coming back.
**Worked when:** They can tell it's junk by watching it, delete it from right there, and land on the
next one. Re-running From replays doesn't bring them back.
A wrong delete is easy to take back.

### 9. The window is too short
**What happened:** Seven seconds before the press doesn't include how the situation started.
**They want:** Longer scenarios from now on, and the recent ones redone.
**Worked when:** They change the length in Settings (not a JSON file) and redo the games they care
about.

### 10. Fresh setup on a new Mac
**What happened:** New machine, or first time using the app.
**They want:** Get to "the Wii gets my scenarios" with as little reading as possible.
**Worked when:** Choose the scenarios folder, put the SD card in once, done. Anything else it needs
it asks for in the place they would look.

With no folder or no scenarios yet, the window shows what the app is for in three pictures of one real moment (play, press D-pad down, practice it) and one button for the next step.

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
**Worked when:** A notification after the game names what was made, and they can
play them in the app to see it caught the right moment.

A spinner beside the title turns while the app is doing anything, and hovering it says what.

### 14. Coming back after a break
**What happened:** They haven't played in a month and the folder has hundreds of scenarios.
**They want:** A card that reflects what they're working on now.
**Worked when:** Latest still means what they made most recently, older ones are filed away, and
nothing was deleted.

### 15. Deleted junk scenarios on the Wii
**What happened:** While practicing in TM:CE they deleted scenarios that turned out useless.
**They want:** Those gone from the scenarios folder too, so the next sync doesn't put them back.
**Worked when:** The next TM Sync (or putting the SD card in the Mac) takes them out of the
scenarios folder on its own, somewhere they can still get them back from.
**Watch out for:** A formatted or swapped SD card looks like "everything was deleted".

### 16. Which one is this again?
**What happened:** The card lists 25 scenarios with names like `fox DL 1.12`, and they don't remember
what any of them are.
**They want:** To see the situation without loading it on the Wii.
**Worked when:** The situation is on screen without hunting for it: stage, both characters, percents.
If it came from a replay that's still on the Mac, the whole clip plays. Pointing at a still plays
it right there, without changing what's in the player and without anything popping up over it.
**Watch out for:** Ones made by hand in TM:CE only have a first moment to show, so a still has to be
enough. A screen full of moving clips is too much to take in: one plays at a time, any others are stills.

Each preview uses the real stage's colors, dimmed: blue sky and brick for Yoshi's Story, blue sky, grass and brown for Dream Land. They know the stage before reading the name.

### 17. That one where he recovers high
**What happened:** They remember the situation, not the file name or the day.
**They want:** To find it by what it looks like.
**Worked when:** They narrow to the matchup, switch from List to Grid, recognize it, and
read off the name to pick in TM:CE's list on the Wii.
**Watch out for:** The name shown has to be the one TM:CE shows, not the file name.

### 18. The same moment twice
**What happened:** They pressed D-pad down twice in a second, so there's `fox DL 1.14` and
`fox DL 1.14 (2)`, using two of the 25 slots.
**They want:** One of them.
**Worked when:** They can see the two are the same situation and which starts better, and drop the
other.

### 19. Knowing what it is without watching it
**What happened:** They worked out that `fox PS 1.57` is worth coming back to. Tomorrow it will be
`fox PS 1.57` again, here and in TM:CE's list on the Wii.
**They want:** To call it what it is, in their own words.
**Worked when:** They rename it while it's playing, and the Wii shows the new name too.
**Watch out for:** TM:CE names are at most 31 characters and only allow some punctuation.

### 21. What did I actually press?
**What happened:** They missed a punish they thought they had, and want to know why.
**They want:** To see their own inputs, and the opponent's, on the frame they happened.
**Worked when:** They turn on controller inputs, step to the moment frame by frame, and see the late press.
**Watch out for:** The controllers can't cover someone recovering low, which is often the moment that matters.

### 22. Keeping the good ones
**What happened:** They hit an edgeguard on Peach they want to practice for weeks. By Friday, 25 newer
scenarios have pushed it off Latest.
**They want:** It in a pile with the other edgeguards, whoever they were against.
**Worked when:** They right-click it, pick "Edgeguards", and keep going through the list. Another day,
they pick Edgeguards from the "…" menu and it's on the card.
**Watch out for:** Adding must not change what's on the card or which scenario is playing. This is a side
feature: it lives in menus, not on the main screen.

### 23. Got it down
**What happened:** They've practiced one of the edgeguards until it's automatic.
**They want:** It out of the pile, but not gone.
**Worked when:** They untick the playlist in the same menu, and the scenario is still in Latest and its matchup.
**Watch out for:** Taking it out of a playlist and deleting it must never look like the same thing.

### 24. A set with the tags swapped
**What happened:** They download a tournament set from Lucky Stats. They played Marth against a Roy, but
the set was reported wrong, so its files say they were the Roy.
**They want:** Their own moments, and to know later who each one was against.
**Worked when:** The app goes by their main, so the scenario is from the Marth's side and remembers the
Roy player's tag as the opponent.
**Watch out for:** What the files say about who played what can be wrong. Their tag settles dittos, and
says whether they were in the set at all.

### 25. Same person, different name
**What happened:** They keep running into someone online. The replay says a connect code and a username
that changes, but they know who it is.
**They want:** That person's tag on everything against them.
**Worked when:** They right-click one scenario, pick "Who is this?", start typing, and the tag is suggested
because they've met in bracket. Every scenario with that code now has it.
**Watch out for:** Scenarios with no code can't be found by themselves, so they select them all (Shift or
Command click) and name them in one go.

### 26. Just the clip
**What happened:** They're watching a clip loop, or showing it to a friend, and the buttons are in the way.
**They want:** The stage, the characters, the percents, and where the clip is.
**Worked when:** They move the pointer off the player, or leave it still for a moment, and the buttons fade
out. They point at the player again and the buttons are where they were.
**Watch out for:** Hotkeys work whether or not the buttons show. Buttons never fade while the pointer is on
them, or while their menu is open.

### 27. The new version
**What happened:** Something they asked for is out. They don't want to paste a command to get it.
**They want:** To press one button.
**Worked when:** "Update" shows up by itself, they press it, and the app comes back as the new version.
**Watch out for:** Never restart by itself. It might be saving the game they're playing on the Wii. If the
update can't take the app's place, the old app has to still be there.

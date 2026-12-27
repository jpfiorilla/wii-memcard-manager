# Messages

**Status:** built, the way B looks.

Before this, the app mostly spoke up when something went wrong. When something went right it said nothing, and the Mac notifications were about its own chores, like
"Memory card ready".

## Stories

**1. Did it get that?**
I pressed D-pad down twice that game.
*Worked when:* after the game it says "2 scenarios saved", with a picture, and Show takes me to them.

**2. Oops.**
*Worked when:* whatever I just deleted or converted says so, with Undo right there.

**3. Is the Wii up to date?**
*Worked when:* it says when the Wii has the new card.

**4. Where did the MP4 go?**
*Worked when:* it says it's done, with Show in Finder.

**5. I'm playing.**
The app is behind everything, or I'm across the room.
*Worked when:* the same message is a Mac notification instead, and clicking it opens the app on that scenario.

**6. Not twice.**
*Worked when:* a message is in the app when I'm looking at it, or on the Mac when I'm not. Never both.

**7. Don't tell me about chores.**
*Worked when:* I don't hear about building the card, copying, backing up or checking. The spinner is there for that.

**8. It didn't work.**
*Worked when:* it says what and why, and stays until I've read it. The rest leave by themselves.

**9. Don't cover what I'm looking at.**
*Worked when:* I can keep scrubbing and picking while one is up, and nothing moves.

**10. Five at once.**
*Worked when:* they add up to one, "5 scenarios saved", instead of a stack.

## What says something

| | In the app | On the Mac, when you're elsewhere | Button |
|---|---|---|---|
| Scenarios or clips saved after a game | yes | yes | Show |
| Deleted, or converted | yes | | Undo |
| Deleted on the Wii | yes | yes | Show |
| The Wii has the new card | yes | yes | |
| MP4 exported | yes | yes | Show in Finder |
| Claude answered, and you're in another tab | yes | yes | Show |
| An update is ready | the button that's already there | | |
| An update you asked for is downloading | a thin bar in the same spot, and then the app restarts | | |
| Something failed | yes, until you close it | yes | |
| Card built, copied, backed up, checked, looking for a new version | | | |

## Designs

- **A. Cards in the corner.** Room for a bigger picture and two at once. They're on top of the list, which is where you go next.
- **B. In the header.** The empty room beside the name, where the spinner already is. Nothing is covered and nothing moves. One at a time: a new one
  takes the place of the last.
- **C. A bell that keeps them.** You can look back at what you missed. It's also one more thing with a dot that wants to be cleared.

**Pick: B.** A picture, a few words and one button all fit. With a narrow window the names go first, then the picture.

A problem gives way to whatever's new, and comes back after it. Command Z works long after the message is gone.

## To decide

- **Looking back:** B forgets. If you miss them, C's list can come from clicking the spinner's place later on.

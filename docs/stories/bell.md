# The bell

**Status:** stories, for later. It was design C in [messages](messages.md).

A message in the header is there for a few seconds and then it's gone. That's right while you're looking. It isn't when you played for three hours
and sit down at the laptop after.

## Stories

**1. What happened while I was playing?**
*Worked when:* I open the bell and read the whole session top to bottom: 9 scenarios and 3 clips from 14 games, the Wii got the new card twice.

**2. I missed that one.**
It went away while I was reading something else.
*Worked when:* it's the first thing in the bell, and its button still works: Show, Undo, Show in Finder.

**3. Something went wrong an hour ago.**
*Worked when:* I can tell from the bell without opening it, and it says what and when.

**4. It doesn't nag.**
*Worked when:* a normal night puts no number or dot on it. Only things that need me do.

**5. I've seen it.**
*Worked when:* opening it is enough. There's no marking as read, and nothing to clear.

**6. One session, not 14 lines.**
*Worked when:* games from the same night are one line that opens up, and I can go to all of its scenarios at once.

**7. Too late for that.**
*Worked when:* a button that can't work anymore isn't there, like Undo on something that's gone for good.

**8. After I close the app.**
*Worked when:* it's all still there tomorrow, for as long as the Trash keeps things.

**9. What's new?**
The app updated itself.
*Worked when:* what changed is in the bell once, in a sentence or two, and I can read it when I feel like it.

**10. Things that wait for me.** Later, when there are any.
A video from [another PC](real-melee.md), how your reps went, or an answer from Claude.
*Worked when:* they show up here by themselves, and the bell didn't have to change.

## What's there already

Everything the app says goes through one place (`electron/main/messages.ts` and `src/components/messages/`), with its words, picture and button. Keeping
them is mostly writing down what goes by. Buttons are the work: they'd have to be something that can be written down, like "show these two", and not
a piece of running code.

## When

After there's more that finishes while you're away. Reps and videos from another PC are the first two that would make it worth having.

# Trash

**Status:** built, the way A looks.

Before this, deleting brought up an "Undo delete" button that only knew about that session. Behind it there were three different places: a scenario went to the
Mac's Trash, a clip was gone for good the next time the app opened, and what you deleted on the Wii went in a folder called "Deleted on Wii".

## Stories

**1. I deleted the wrong one just now.**
*Worked when:* ⌘Z puts it back, and I didn't have to look for anything.

**2. I deleted the wrong one last week.**
*Worked when:* it's in the Trash and I can put it back, even if I've closed the app since.

**3. Which one was it?**
They're all called "fox BF 1.39".
*Worked when:* I can play it in there before I put it back.

**4. It comes back the way it was.**
*Worked when:* its name, chat, trim, playlists and place in the list are all the same.

**5. I deleted it on the Wii.**
*Worked when:* it's in the same Trash, and says that's where I deleted it.

**6. Clips and scenarios.**
*Worked when:* there's one Trash for both, and each goes back to the tab it was in.

**7. I don't want to clean it.**
*Worked when:* after 30 days they leave by themselves. Scenarios go to the Mac's Trash from there, so that's still not the end of them.

**8. This one, really gone.**
*Worked when:* I can delete one for good. It asks first, because there's no undo for that.

**9. I'm not looking for it.**
*Worked when:* it stays out of the way, and nothing moves when I delete something.

## Designs

- **A. At the bottom of the list.** A quiet row under Scenarios and Clips, always there, with how many are in it. It opens in place of the list, by the
  day you deleted them, and the player plays them. Trim and Delete turn into Put back and Delete for good. Costs the list one row.
- **B. A tab of its own.** Easy to find, but as big as Chat for something you open once a month. There's no room for it in List.
- **C. After the playlists.** Close to how the Finder has it. That row is about what goes on the card though, and clips never do.

**Pick: A.**

"Undo delete" goes away. Right after deleting, Undo is in the message that says it's in the Trash ([messages](messages.md)), and ⌘Z does the same.

## Copy and look (changed December 27, 2026)

"In the Trash", "Nothing in here", "Put back" and "Delete for good" read oddly, and the Scenarios tab looked open while you were in the Trash.

- Trash is a place of its own: neither tab is open, it says **Trash** and how many at the top, and the row at the bottom takes you **Back to
  Scenarios**.
- **Restore** and **Delete forever**, like everywhere else. The messages say **Deleted fox DL 1.14** and **Restored fox DL 1.14**.
- Empty, it says so and what goes in it.

## How it works

- `electron/main/trash/` has it. Deleted scenarios are kept in `trash` in the app's data folder, and clips stay where they are, marked.
- **"Deleted on Wii" folder:** it stays where it is, and what's in it counts as in the Trash.
- **The first 30 days:** nothing leaves until there's been a Trash for 30 days, so what was already in that folder doesn't all go at once.
- **Deleted on the Wii, then put back:** the Wii can say again that it's gone before it has the next card. That's only listened to once.

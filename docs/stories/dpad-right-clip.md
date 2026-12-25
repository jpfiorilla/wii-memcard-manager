# D-pad right: clip that

**Status:** just ideas for now. Not designed or built.

D-pad down means "I want to practice this". D-pad right would mean "I want to keep this".

## Stories

### Pressing it

**1. That was sick.**
I just hit something good. I want to keep it without stopping, pausing or remembering the game clock.
*Worked when:* I press right after it happens and play on. The clip is there when I'm done.

**2. I pressed it late.**
I was still playing. I pressed right 5 seconds after the combo, or on the respawn platform after they died.
*Worked when:* the whole thing is in there anyway, because the clip starts well before I pressed.

**3. It wasn't a combo.**
A sick edgeguard, a ledgedash, a DI mixup, or something dumb.
*Worked when:* it works the same. The app doesn't try to work out what was good.

**4. Send it to the group chat.**
*Worked when:* it's already an MP4, or one click from it. I don't open Dolphin.

**5. Too much is better than too little.**
*Worked when:* there's extra at the start and I don't care. A clip never cuts off the thing I pressed it for.

**6. Good, but I want to practice it too.**
*Worked when:* right and down both work on the same moment. I get a clip and a scenario.

**7. I wasn't the one who pressed it.**
My opponent hit right, or a friend was on my setup.
*Worked when:* only my presses count, the same as D-pad down.

**8. I hit it by accident.**
*Worked when:* I see it's junk, delete it, and it doesn't come back.

**9. Clips from a tournament.**
I pressed right during a set on someone else's setup, and I have the replays now.
*Worked when:* From replays finds those presses too, not only games from my Wii.

**10. I forgot I pressed it.**
*Worked when:* I find it later, without digging through folders.

### Clips in the app

**11. Going through last night.**
I pressed right 9 times. I want to watch them back and keep 2.
*Worked when:* I open the Clips tab and they play in the same player as scenarios, with the same hotkeys. I
delete the junk as I go.

**12. This isn't a scenario.**
*Worked when:* clips never go on the memory card, never count toward the 25, and never mix with scenarios.

### With Project Clippi

**13. I already have a Clippi setup.**
My overlays, scenes and OBS recording are in Project Clippi. I don't want to rebuild them.
*Worked when:* I save my clips as a queue, open it in Clippi, and record it there. Every clip starts and ends
where it did in the app.

**14. Only the good ones.**
*Worked when:* I select 5 clips from different nights, and the queue has those 5 in the order I see them.

**15. Combos I found in Clippi.**
I ran the combo finder over a whole tournament, and now I have a queue of 40.
*Worked when:* I open that file in the app and they're in Clips, ready to watch.

**16. Two from the same game.**
*Worked when:* both are in the queue. Neither replaces the other.

**17. I moved my replays.**
A queue only says where each replay is, so moving the folder breaks it.
*Worked when:* the app says which replays it can't find, and I point it at the folder once.

**18. Clippi changed.**
*Worked when:* a test here fails before a queue of mine does.

### As a video

**19. Quick one for the chat.**
*Worked when:* I export the drawn version in seconds and it's in Downloads, like Export MP4 now.

**20. The real thing.**
Friends who play want to see actual Melee: real characters, real stage, real sound.
*Worked when:* I pick "In Melee", carry on with what I'm doing, and get told when the MP4 is ready.

**21. All of them at once.**
*Worked when:* I select 6, export, and get 6 files, or one video with all 6 in order. My pick.

**22. My laptop can't run Melee well.**
*Worked when:* the video is smooth anyway. It can take longer than the clip lasts, but it never drops frames.

**23. It can't make one here.**
No Slippi Launcher, no Melee ISO, or a replay that's gone.
*Worked when:* it says which one is missing before it starts, not 10 minutes in.

## What we already have

- Replays record every D-pad press, right included. Your three Lucky Stats sets have 4 down presses, 1 right and
  1 left between both players.
- Finding your presses, and telling them from your opponent's, already works for D-pad down.
- Export MP4 already draws any scenario. A clip could be drawn the same way, straight from the replay.
- The combo clipper already writes `queue.json` for each day in `~/Slippi/Clips`, in the format Clippi saves and
  opens: replay, first frame, last frame. Clippi hasn't been tried with one of ours yet.
- The clipper can already play a day's clips in Slippi Launcher's Dolphin.

## How

**1. Clips tab.** D-pad right makes clips, and they play in the player like scenarios do now. Combos the clipper
already finds could show up here too.

**2. Clippi, for now.** Save selected clips as a queue, and open one from Clippi. This is small, since the
format is already in the app.

*Keeping up with Clippi:* I wouldn't put Clippi itself in the app. It's a whole Electron app, and all we share with
it is this file. Its author publishes the part that describes the file as a small package,
`@vinceau/slp-realtime` (MIT). We'd use that only in a test that checks our queues against it, plus a short note here
on what Clippi does with a queue and which version we read (`e67c1b4`, July 2026).

**3. Real Melee, later.** It's possible: `slp-to-video` does it by having Dolphin save every frame and the sound to
files, then turning those into a video. It's saved frame by frame, so a slow computer should only make it slower,
not choppy. Two things to find out first, on your computers:

- Whether the Dolphin that comes with Slippi Launcher can save frames without someone clicking through it.
  `slp-to-video` builds its own Dolphin, and only has instructions for Linux.
- How long 20 seconds takes on the MacBook, and on the Windows PC.

You'd need your own Melee ISO, which Slippi Launcher already knows about.

## To decide

1. **Do auto-found combos go in Clips too?** I'd say yes, marked as found rather than pressed.
2. **Where does List/Grid go?** Three tabs leave no room beside them at the narrow width.

## Decided

- **Clips get their own tab,** beside Scenarios and Chat, and preview the way scenarios do.
- **Clippi first, real Melee later.** The long goal is MP4s of actual Melee.
- **Don't read combos, for now.** Every D-pad right clip is the same generous stretch of time.
- **Clip more rather than less.** I'd start at 20 seconds before the press and 3 after. As a drawn MP4 that's
  around 7 MB, so size isn't a reason to go shorter.
- Two presses close together make one longer clip.

# D-pad right: clip that

**Status:** the Clips tab is built (1.14.0): finding your presses, and playing, naming, deleting and exporting clips like scenarios. Combos, ordering, and video of real Melee aren't.

D-pad down means "I want to practice this". D-pad right would mean "I want to keep this".

## Stories

### Pressing it

**1. That was sick.**
I just hit something good. I want to keep it without stopping, pausing or remembering the game clock.
*Worked when:* I press right after it happens and play on. The clip is there when I'm done.

**2. I pressed it late.**
I was still playing. I pressed right 5 seconds after the combo, or on the respawn platform after they died.
*Worked when:* the whole thing is in there anyway, because the clip starts well before I pressed.

**2b. It ends when they're dead.**
I took the stock and pressed 4 seconds later, so a third of the clip is me standing there and the next stock starting.
*Worked when:* the clip is that stock, from when they came back to when they died, and a couple of seconds after.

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

**10b. It was the last stock.**
The game ends on the frame they die, so there's no time to press anything.
*Worked when:* I press right in the first few seconds of the next game, before anything has happened, and I get the end of the last one.
*Built (1.35.4). A replay stops on that frame (all 105 that were checked), but it does have the buttons from the countdown of the next game. Press before
"Go", and it shows up when that game ends. Only games within 10 minutes of each other count. If you'd pressed during the stock already, it isn't made twice. The last
game of the night has no next one, so for that there's Clip in Games.*

### Clips in the app

**11. Going through last night.**
I pressed right 9 times. I want to watch them back and keep 2.
*Worked when:* I open the Clips tab and they play in the same player as scenarios, with the same hotkeys. I
delete the junk as I go.

**11b. The good part is 4 seconds of it.**
Clips start 20 seconds early on purpose, so most of one is me walking around.
*Worked when:* I press ⌘T, drag the ends in while seeing exactly which frame I'm cutting on, and press Return. It plays, shows and exports as those 4 seconds.

**11c. I cut too much.**
*Worked when:* I trim it again and the rest is still there. Nothing is ever really cut off.

**11d. I already asked Claude about it.**
*Worked when:* the frames and links in those answers still go to the same moments after I trim it.

**12. This isn't a scenario.**
*Worked when:* clips never go on the memory card, never count toward the 25, and never mix with scenarios.

### Without Project Clippi

**13. One app, start to finish.**
I don't want to install, learn and keep open a second app to get from "that was sick" to a video.
*Worked when:* finding, picking, ordering and recording all happen here. The only other things I need are the ones that
draw Melee: Slippi's Dolphin, and OBS for now.

**14. Only the good ones, in order.**
*Worked when:* I select 5 clips from different nights, drag them into the order I want, and watch them back to back.

**15. Record these.**
*Worked when:* I press Record. The app opens Dolphin, starts and stops OBS for each clip, and I get one video or one for each.
No black frames, no trimming.

**16. Find me the combos in this folder.**
A whole tournament, not only games from my Wii.
*Worked when:* I point the app at a folder and the combos show up in Clips, by the same rules it uses on my own games.

**17. I still have my old Clippi files.**
Or a friend sends me theirs.
*Worked when:* I open a Clippi queue here and the clips are there. I can save one for somebody who uses Clippi.

**18. I moved my replays.**
*Worked when:* the app says which replays it can't find, and I point it at the folder once.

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

## What a press keeps (changed December 27, 2026)

The whole stock, and 2.5 seconds after. No judging what was good in it: a stock already is a beginning, a middle and an end.

1. The one you took in the last 8 seconds.
2. Or the one you take in the next 10.
3. Or the one you lost in the last 8.
4. If nobody died around then, 20 seconds before the press and 3 after, like it always did.

It starts when they're off the respawn platform. In 106 of your games half the stocks last under 41 seconds, and 1 in 10 over 78, so some
clips are longer now. Clips you already have stay the way they are.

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

**2. Do Clippi's job here.** What Clippi adds is the combo finder, the queue, and starting and stopping OBS while Dolphin
plays it. The app already has two of the three:

| | Here now | Missing |
|---|---|---|
| Find combos | Yes, on games from the Wii | On any folder, like From replays |
| Queue | Yes, one for each day, in Clippi's format | Picking and ordering clips yourself |
| Play it in Dolphin | Yes, a day at a time | From a button |
| Record it with OBS | No | OBS lets other apps start and stop it, so this is the real work |

Clippi stays a file format we can open and save, not something you have to run. Its code is open (MIT), so we can check how it
gets clean cuts out of OBS (we read `e67c1b4`, July 2026). A test keeps our files readable by it.

**3. Without OBS, later.** It's possible: `slp-to-video` does it by having Dolphin save every frame and the sound to
files, then turning those into a video. It's saved frame by frame, so a slow computer should only make it slower,
not choppy. Two things to find out first, on your computers:

- Whether the Dolphin that comes with Slippi Launcher can save frames without someone clicking through it.
  `slp-to-video` builds its own Dolphin, and only has instructions for Linux.
- How long 20 seconds takes on the MacBook, and on the Windows PC.

You'd need your own Melee ISO, which Slippi Launcher already knows about.

## Trimming

Built (1.24.0). ⌘T is also Trim in QuickTime. The whole clip stays on disk, and the list keeps which part of it is left, so going back costs nothing.

- **Drag a handle:** the player shows the frame you're on. Let go of the start and it plays from there; let go of the end and it plays the last second up to it.
- **To the exact frame:** stop on it with `,` and `.`, then `[` starts it there and `]` ends it there.
- **Picked a part to loop first?** Trimming starts from that.

## To decide

**Do auto-found combos go in Clips too?** I'd say yes, marked as found rather than pressed.

## What your games say

We read all 364 replays on your MacBook, December 6 to 25.

- **You pressed right on purpose twice,** both on December 25: Fox on Battlefield (the 7:54 game) and Mario on Fountain (the 8:01 game). Both came
  about a second after an edgeguard took the stock.
- **20 seconds back covers both.** The Fox stock starts about 6 seconds before the press, the Mario one about 16.
- **15 other times your thumb rolled.** Right went down within 7 frames of down, on a press you meant as down. Without a rule, each of those would
  be a junk clip.
- Your opponents pressed it 3 times. Those don't count.

## Decided
- **Right within 10 frames of down is only down.** To get both a scenario and a clip, press them one after the other.

- **Clips get their own tab,** beside Scenarios and Chat, and preview the way scenarios do.
- **You never need Clippi.** The app does what it does, and can open and save its files.
- **OBS first, then straight to MP4.** The long goal is MP4s of actual Melee with nothing else open.
- **List/Grid belongs to Scenarios,** so it moves inside that tab when Clips arrives.
- **Don't read combos, for now.** Every D-pad right clip is the same generous stretch of time.
- **Clip more rather than less.** I'd start at 20 seconds before the press and 3 after. As a drawn MP4 that's
  around 7 MB, so size isn't a reason to go shorter.
- Two presses close together make one longer clip.

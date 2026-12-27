# Clips in real Melee, from another PC

**Status:** stories. The lowest priority there is.

Export MP4 makes the drawn version in seconds. Sometimes you want actual Melee: real characters, real stage, real sound. Your Mac can't make that
by itself, because [Dolphin on a Mac can't save its frames](https://github.com/davisdude/slp2mp4#features). A PC in the other room can.

This is how stories 20 to 23 in [D-pad right](dpad-right-clip.md) would work with a second PC.

## Stories

### Asking for one

**1. This one, for real.**
*Worked when:* I right-click a clip, pick "Export in Melee", and go back to what I was doing.

**2. It's the clip I made.**
*Worked when:* it starts and ends where I trimmed it, and has the name I gave it.

**3. All the good ones from tonight.**
*Worked when:* I select 6 and get 6 videos, or one with all 6 in order.

**4. My look.**
*Worked when:* I pick once: how big, music on or off, percents on or off. It's the same every time after that.

### Waiting

**5. How long?**
*Worked when:* the clip says it's waiting, being made or done, without me going to look at the PC.

**6. The PC is off.**
*Worked when:* it waits its turn and gets made when the PC is back on. I don't have to ask again, or leave the Mac on.

**7. Don't take over the PC.**
I'm streaming or playing on it.
*Worked when:* it doesn't start while a game or OBS is open, nothing pops up, and it carries on later.

**8. Changed my mind.**
*Worked when:* I can call it off from the Mac, even halfway.

### Getting it

**9. It's done.**
*Worked when:* a message says "fox DL 1.18 is ready", with Show in Finder. The video is on the Mac, not somewhere on the PC.

**10. Send it from my phone.**
*Worked when:* it's in Google Drive too, so I can share it from the couch.

**11. Which one is this again?**
*Worked when:* the clip in the app knows it has a video, and plays that or the drawn one.

### Setting it up

**12. Five minutes, once.**
*Worked when:* I open one thing on the PC and it finds my Mac, the way the Wii does. No addresses, ports or passwords.

**13. What's missing?**
It needs Slippi, a Melee ISO and room on the disk.
*Worked when:* the PC says which one isn't there before I ask for anything.

**14. Only my things.**
*Worked when:* nobody else on the Wi-Fi can send it work, and it can only get to the replays I sent.

**15. It broke.**
*Worked when:* the Mac says what went wrong in a sentence, and the rest of the line keeps going.

**16. I don't have another PC.**
*Worked when:* I never see any of this.

## How they'd talk

| | A. A folder they both have | B. Over the Wi-Fi | C. The Google Drive connection |
|---|---|---|---|
| How | The Mac puts a small file and the replay in a Google Drive folder. The PC sees it, makes the video and puts it back | The PC finds the Mac like the Wii does, and asks for work | Both apps sign in to Google and use its API |
| PC is off (6) | It's waiting in the folder | Waits on the Mac, so that has to be on too | Waiting in Drive |
| Setting up (12) | Pick the folder on both | Nothing to pick, only a code to match them | Sign in on both |
| On your phone (10) | Already there | No | Already there |
| How fast it notices | Up to a minute or so | Right away | When it checks |
| Works away from home | Yes | No | Yes |
| What's new to build | Very little: the app already watches a folder | A second half of the server the Wii uses | The most: Google has to approve an app that reads your Drive |

**Pick: A.** Your scenarios are in Google Drive already, so both computers can have the folder today. It doesn't have to be Google's either: Dropbox,
Syncthing or a shared folder work the same.

**An MCP doesn't help here.** That's for letting Claude into your Drive. The two apps would still need a way to talk to each other. It could be
nice on top: "Claude, make videos of the best 3 from last night" is asking for the same thing from the chat.

## What makes the video

[slp2mp4](https://github.com/davisdude/slp2mp4) does most of it on Windows and Linux: it opens Slippi's Dolphin without a window to click through,
saves every frame and the sound, and makes an MP4. It can turn off the music and the HUD, and its license lets us use it. It even has a mode for
watching a synced folder. (We read `67f8042`, December 2026.)

What it doesn't do:

- **Part of a game.** It always makes the whole thing. Slippi's Dolphin can start and stop on a frame, which the app already uses to play clips, so
  that's a small addition. Without it, a 20 second clip would take a whole game to make.
- **Say how it's going,** or do one at a time as they come in.

So the companion is small: watch the folder, make the part that was asked for, put back the video and a line about how it went.

## Find out first

1. **Does it look right** when it starts in the middle of a game? Slippi has to play up to there first.
2. **How long does a stock take** on your PC? Half of them are over 41 seconds.
3. **Which PC?** The one you stream from would have to wait its turn (7).

## Order

1. By hand: copy one replay to the PC and make a stock of it. If that's bad, stop here.
2. The companion and the folder (1, 2, 5, 6, 9).
3. The rest.

# Wii Memcard Manager

Keeps a **Training Mode CE** memory card on a real Wii stocked with the scenarios you want to practice.
A **scenario** is a few seconds from a real game that you can play again on the Wii. TM:CE calls it a
recording and keeps it in a `.gci` file; the app says "scenario" everywhere. Put them in a folder, and the
next time the Wii starts **TM Sync**, it pulls the updated card over Wi-Fi and boots TM:CE.

![Marth hits Peach with fAir in the player, with hitboxes and frame data showing, beside a grid of scenarios](docs/screenshot.png)

Two programs, released together with one version number:

- **Wii Memcard Manager** (Mac menu bar app) watches your `.gci` folder, builds `GTME.raw` (the game's
  save + up to 25 scenarios chosen by a playlist: Latest, Latest of each, Shuffle, per-matchup, or
  custom), and serves it on your network.
- **TM Sync** (Wii, Homebrew Channel) downloads that card if it changed, then boots regular Nintendont.
  Press **START** to skip the sync. The Mac app installs it for you.

![How a scenario gets to the Wii](docs/data-flow.svg)

## Wii mirror and clips

The app also mirrors SlippWii games from the Wii to `~/Slippi/Spectate` (in place of Slippi
Launcher's Console Mirror), keeps the Mac awake while the Wii is on, and clips your kill combos from
each game when it ends into `~/Slippi/Clips/<day>/` (`queue.json` for Slippi Dolphin playback,
`clips.json` with details). This used to be the separate slp-autoclip tool.

Menu bar: mirror status, an on/off switch, **Play Latest Clips** / **Play All Clips** (Slippi's
playback Dolphin, found from Slippi Launcher's install), **Open Clips Folder**, and **Edit Clip
Settings…**, which opens `clipper.json` in the app's data folder (Wii address, which player is you,
clip rules, padding). Saving the file applies it, waiting for any game in progress to end. On first
run the settings are carried over from `~/code/slp-autoclip/config.json` if it exists.

**Hotkeys:** Space or `K` plays and pauses, Command `C` copies the frame as a picture, `←` `→` go 2 seconds, `J` `L` go 4, `,` `.` go 1 frame, `H` shows hitboxes, `D` shows DI while it plays, then also the stick, `S` shows drift, then also jumps, `C` shows
controller inputs, `↑` `↓` pick the previous or next scenario, `⌫` deletes, `⌘Z` takes back the last delete or convert, `⌘E` (`Ctrl+E`) puts a 480p MP4 of the one playing, whole games too (73:60, like Melee), in Downloads, with whatever you have on in the player, `⌘U` gets the newest version and restarts in it, and `⌘,` (`Ctrl+,`) opens settings. They're all defined in
`src/hotkeys.ts`; use `Tip` to show one in a tooltip.

**Auto-Improover (scenarios on D-pad down):** press D-pad down during a game and, when it ends, the app writes a
scenario of the 6.5 seconds before each press into your scenarios folder (you as the human, your
opponent as the CPU replaying their inputs), named like `falco FoD 2.22 2026-12-18` (opponent first, then stage, game clock and day), in a file ending in the day it was made (`falco FoD 2.22 - 2026-12-18.gci`). The folder watch
puts it on the card, so the next TM Sync has it. Built on Aitch's
[tm_replay](https://github.com/AlexanderHarrison/tm_replay), the library Melee Improover uses
(`native/slp-savestates`). Turn it off in the header or menu bar; Settings sets how many seconds
before each press it starts. Presses close together become one scenario that goes on to the last of them. If you die within two seconds of that start, it starts once you're off the
respawn platform instead. **From replays…** does the same for replays you already have: pick a
tournament or set under your base replays folder. Offline games without connect codes find you by
nametag, port or character from clip settings, then by who pressed D-pad down.

**Seeing hitstun:** whoever is in hitstun fills with orange, and it drains as it runs out. Pause, or step
with , and . and you also see the rest of the way they go, where they are when they can act, or lying on the floor in orange when it's a tech, and everywhere DI could have sent them. The DI button keeps that on while it plays, and a second press adds the stick they held for it, with marks where it's the most DI. The drift button shows everywhere someone falling with no jump left can still go: a box for where they are in 15 frames, lines at 30 and 45, and where they can land. When Peach floats, it outlines everywhere she can hit in 15 frames in yellow, with a line for where she can drift. For Puff the yellow is how far bAir reaches, and after she misses there's a box for everywhere she can be until she can act. A second press adds, in faint gray, everywhere the next jump could take whoever still has one.

**The stage as it was:** Fountain of Dreams platforms, Randall, and Pokemon Stadium transformations are where they were in the game, as long as the
replay is still there and new enough to say (Slippi 3.18; Randall works with any).

**Clips (D-pad right):** press D-pad right after something good and keep playing. When the game ends, the whole stock you just
took, or are about to, shows up in the Clips tab (Command 2) by the day you played, and play like scenarios do. If nobody died around then, it's the last 20 seconds. Too late for the last stock? Press it during the countdown of the next game. Trim one with Command T. They never go on the memory card.
Pressed the wrong one? Convert to scenario or Convert to clip in the right-click menu makes it what the other button would have. Games already
in your replays folder are looked through too. Pressing right by accident while pressing down doesn't count, and neither do presses by
your opponent.

**Games:** the Games tab (Command 3) has every game in your replays folder by day and by set, one line each: your stocks in pink over theirs in blue,
and whoever won with what they had left. Click a head on the timeline to see that stock go. Scenario and Clip do what the D-pad would have on that frame, or keep the
part you Shift drag on the timeline. Map shows every opening where it happened: hover a dot to see it, click to watch the whole punish. The floor is
brighter where you spent more of neutral. In the Chat tab Claude reads the whole game, so ask where you lost it.

**Lessons:** Add a lesson at the bottom of Games takes a transcript (pasted from YouTube, or a .txt, .srt or .vtt), and the replays or scenarios it was about.
Claude finds what to work on and where it happened in your games, and what your coach said shows up there while you watch. It can make a scenario of each place.
Going to a lesson? Right-click scenarios and take them to it, then add the transcript after. Right-click a takeaway to fix it, or to read what was said.

**Deleted on the Wii:** delete a scenario in TM:CE and, the next time TM Sync starts (or the SD
card goes into the Mac), it moves out of your scenarios folder into `Deleted on Wii/` so it
doesn't come back, and shows up in the Trash. A card that looks wiped or replaced moves nothing.

**Trash:** at the bottom of Scenarios and Clips (Command 4), with everything you deleted here or on the Wii. Play one to see if it's the
right one, and restore it the way it was. After 30 days scenarios go to the Trash on your Mac, and clips are gone.

**Messages:** what came of something shows up beside the name of the app, or as a Mac notification when you're not looking at it.

**Chat:** Open the Chat tab beside the scenarios (Command L) and ask Claude about the clip in the player: why something
got shielded, whether a combo was true, how late you were. Connect the Claude app once, and questions open there and use
your Claude plan. Claude can look at the clip frame by frame and take the player to the moment it means. Or give it an
[API key](https://platform.claude.com/keys/api-keys) to get answers in the tab itself, which Anthropic charges for by the
question. You can keep sending while it answers. The menu under the box says which, and what Claude can look at. Nothing is sent until you ask something.

**Connections:** Connect, in Settings, adds the app to the Claude desktop app, and Other apps copies the same
connection for any AI app that supports [MCP](https://modelcontextprotocol.io). It works on this computer only, while
Wii Memcard Manager is open. AI apps can look at your scenarios. Reading your notes and making changes are separate
settings, both off to start with. What you ask, and what it reads to answer, goes to the AI app you connected.

Real-world scenarios the app is designed around are in [`docs/user-stories.md`](docs/user-stories.md).

## Set up

1. Download `Wii Memcard Manager_<version>.zip` from the
   [latest release](https://github.com/jpfiorilla/wii-memcard-manager/releases/latest) and move the app
   to Applications. It's unsigned: if macOS says it's damaged, run
   `xattr -cr "/Applications/Wii Memcard Manager.app"`.
2. Choose your `.gci` folder in the app.
3. Put the Wii's SD card in the Mac once. The app installs TM Sync, points it at this Mac and copies
   the card (`tm-sync-<version>.zip` on the release is for manual installs).
4. On the Wii, launch TM:CE once from **regular** Nintendont (Slippi Nintendont has no memory card
   emulation), then start **TM Sync** from the Homebrew Channel from then on.

Logs: menu bar → Open Log (`~/Library/Logs/Wii Memcard Manager/`; TM Sync's log is uploaded there too).

## Develop

```bash
npm install
npm run dev
npm run fetch:tm-sync   # latest CI build of TM Sync (needs gh); building it locally needs devkitPPC
npm run build
```

TM Sync's source and docs are in [`tm-sync/`](tm-sync/README.md).

To release, bump the version in `package.json`, `tm-sync/source/version.h` and `tm-sync/meta.xml`,
and merge to `main`. CI builds both, tags it and publishes the release, and installed copies update themselves.

## License

MIT. The memory card code in `electron/main/gcmemcard/` follows Dolphin's `GCMemcard` (GPLv2+);
any part ported directly from Dolphin falls under GPLv2+.

# Someday

Things worth doing if other people start using the app. Not needed while it has one user.

## Secondaries

**The problem:** Offline, the app assumes you're the one playing your main. If you go secondary into
someone who plays your main, it picks them, even when the set has your tag on the right player.
John doesn't play secondaries in bracket, so for him the assumption is right. Plenty of players do.

**Why the tag can't settle it on its own:** Tournament sets sometimes have the two tags swapped. A
swapped set where you played your main looks exactly like a correct one where you went secondary.

**What it would take:**
- "Secondaries" in settings under "Main", each with its own alt.
- If they play your main and you have secondaries, only then look at the tag, the alts and the rest
  of the set. If those disagree, ask once per set.
- Dittos of a secondary follow the same rules as dittos of your main.
- Playlists by opponent need to know who you were too: `opponentSide()` only knows one main.

**Where it lives:** `electron/main/clipper/identify.ts`, and `opponentSide()` in
`electron/main/gcmemcard/tmceExportHeader.ts`.

## Frame data as its own package

`electron/main/preview/frameData.json` and `hitboxes.json` could be a small package of their own, with
the scripts that build them. TM:CE tools could use it too. Fine inside the app until something else
needs it.

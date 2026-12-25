# Rhythm

Put a scenario's inputs on the timeline, hear them as clicks, and move them frame by frame until it's
the rhythm you want to practice. Design A is built on the `rhythm` branch.

Try the designs: https://claude.ai/artifact/4bvgvkD42Jx5PobpnNQrPX ("Rhythm" page, press Play on a design)

## What real moments look like

From four of your scenarios (Guava and wcbq sets):

- 33 to 60 inputs in about 6.5 seconds, around half of them the stick.
- Several land on the same frame, such as X with the stick.
- So all of it at once can't be read or heard. It needs one short part at a time, with sticks and presses on separate rows.

The designs use a real part of the wcbq game: three wavedashes, with L coming 5, 4 and 6 frames after X.

## User stories

### R1. So close
**What happened:** They marked a moment where the idea was right and the timing wasn't.
**They want:** To see which input was off, fix it, and hear how it should go.
**Worked when:** They drag L one frame earlier and the loop plays the new rhythm. A faint outline stays where L really was.
**Watch out for:** The clip still shows what happened. It can't show how it would have gone.

### R2. Only the hard part
**What happened:** The whole scenario is over six seconds and the part they care about is one.
**They want:** To loop just that.
**Worked when:** They mark the part on the timeline and only it plays, spread wide enough to grab one frame.

### R3. Too many clicks
**What happened:** The part has extra stick movement and mashed buttons in it.
**They want:** To hear only the inputs that matter.
**Worked when:** They leave out the rest, and it's a rhythm they can tap along to.
**Watch out for:** Leaving an input out must never look like deleting the scenario.

### R4. The input that isn't there
**What happened:** They never pressed the button, so there's nothing to move.
**They want:** To put it where it should have been.
**Worked when:** They right-click that frame, pick the button, and it's in the loop.

### R5. Got it right once
**What happened:** They marked a moment because it worked.
**They want:** To hear their own rhythm and copy it.
**Worked when:** They turn rhythm on, press play and change nothing.

### R6. At the Wii, hands full
**What happened:** They're on the CRT with the controller in their hands, and the Mac is across the room.
**They want:** To keep hearing it between attempts.
**Worked when:** It loops until they stop it, with the same gap each time.
**Watch out for:** It can't sync to the Wii. It's a metronome, not a backing track.

### R7. Back tomorrow
**What happened:** They worked out the rhythm yesterday.
**They want:** To pick it up again.
**Worked when:** The scenario still has their rhythm, and one button puts everything back.

### R8. Hear which button it was
**What happened:** Every press is the same click, so the rhythm says when but not what.
**They want:** To know the button from its sound, without looking, and in time without thinking about it.
**Worked when:** With their eyes on the CRT they can tell X then L from X then A.
**Watch out for:** Sounds must start on their frame. A slow start would teach the wrong timing.

### R9. The stick won't shut up
**What happened:** Around half the inputs are the stick, and its clicks bury the presses.
**They want:** The presses by themselves, and the stick only when it's what they're working on.
**Worked when:** It starts silent, and one click on the row brings it in.

## Sounds

"What it does" is in the app to try. Not decided yet.

Playable on the Rhythm page of the design canvas: "Sounds for each button".

| Set | What it's like |
|---|---|
| What it does | X and Y rise, L and R are a low shield, A cuts, B is a zap, Z snaps shut, C-stick swishes |
| Drum kit | L kick, A snare, X hat, Z clap |
| Notes | One note each, all in one D minor chord |

- "What it does" measured as the most distinct of the three, and what it teaches is Melee.
- Presses are matched for loudness and start within 3 ms.
- L comes from the left and R from the right.
- The stick has a soft tick once you unmute it.
- `,` and `.` play whatever is on the frame they step to.
- Each row has a speaker that mutes it. The stick starts muted. A muted row dims but still shows.

## How it works

| | |
|---|---|
| Turn it on | A metronome button beside hitboxes and controller inputs, `R` |
| Pick a part | Drag across the rows, or `Shift` drag on the timeline. Then drag the pink box or its ends |
| Back to the whole clip | `Esc`, or the button beside the rows |
| Move an input | Drag it, or click it and press `[` or `]` for one frame |
| Leave out, put back | Right-click the input |
| Add an input | Right-click an empty frame |
| Play, pause | `Space`, as now |
| Undo it all | The arrow button, only there once something changed |

- Presses click high and sticks click low, as in the throw rhythms artifact.
- Colors match the controller overlay: A green, B red, Z purple, C-stick yellow.
- Moving inputs changes only the rhythm, never the scenario on the Wii.

## Two designs

**A. Two rows, over the clip.** Sticks on one row, presses on the other, with the frames between presses written out: X 4 L.
Small enough that the clip stays the main thing.

**B. Piano roll, under the clip.** A row per button, and bars as long as the button was held.
Shows more, but the clip shrinks, and it grows with each extra button.

**Picked: A.** The number between X and L is the thing being practiced, and A shows it. B's hold lengths matter for few inputs.

## Later, if missed

- Slowing it down.
- Showing the window an input should land in. The artifact knows this for Marth's throws only.
- The opponent's inputs, to practice reacting.

## Left out

- Writing the new rhythm back into the scenario, so TM:CE plays it. Everything after the change would stop matching the game.

## Decided

1. Design A.
2. Rhythm covers the whole clip until a part is picked on the timeline. Picking a part works without rhythm too, and loops it.
   With the whole clip showing, inputs are thin marks without letters; a part spreads them out.
3. The stick counts once it holds a direction for 3 frames, so directions it only passes through are left out.

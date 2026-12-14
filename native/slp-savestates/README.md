# slp-savestates

Small helper the app bundles: for every time you pressed D-pad down in a Slippi replay, writes a
Training Mode CE savestate (`.gci`) of the seconds before the press, with you as the human and your
opponent as the CPU replaying their inputs. Built on Aitch's
[tm_replay](https://github.com/AlexanderHarrison/tm_replay) (MIT), the same library Melee Improover
uses. A patched copy lives in `vendor/tm_replay` so the recording can go into TM-CE recording
slots 1 to N (default 2) for both HMN and CPU; see `vendor/tm_replay/VENDORED.md`.

```
slp-savestates --slp Game.slp --out "<GCI folder>" --code HORSE#0 [--frames 360] [--slots 2] [--button dpad-down]
```

Prints one JSON line per press: `{"frame":..,"file":..,"name":..}` or `{"frame":..,"error":..}`.
`npm run build` compiles it with cargo (`scripts/prepare-savestates.mjs`) into `build/slp-savestates/`.

# slp-savestates

Small helper the app bundles: for every time you pressed D-pad down in a Slippi replay, writes a
Training Mode CE savestate (`.gci`) of the seconds before the press, with you as the human and your
opponent as the CPU replaying their inputs. Built on Aitch's
[tm_replay](https://github.com/AlexanderHarrison/tm_replay) (MIT), the same library Melee Improover
uses; dependency versions are pinned by `Cargo.lock`.

```
slp-savestates --slp Game.slp --out "<GCI folder>" --code HORSE#0 [--frames 360] [--button dpad-down]
```

Prints one JSON line per press: `{"frame":..,"file":..,"name":..}` or `{"frame":..,"error":..}`.
`npm run build` compiles it with cargo (`scripts/prepare-savestates.mjs`) into `build/slp-savestates/`.

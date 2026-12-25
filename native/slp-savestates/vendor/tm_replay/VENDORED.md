Vendored copy of https://github.com/AlexanderHarrison/tm_replay at
fe4063cad99bb4b1432ff54c3553cc76a72dc59d (MIT, see License.md), with two changes:
`construct_tm_replay_from_slp_slots`, which writes the recording into the first N HMN and CPU
recording slots instead of only slot 1. `construct_tm_replay_from_slp` is unchanged (it calls the
new function with 1 slot).
`good_frame`, whether a savestate can start on a frame, moved out of that function and made public.

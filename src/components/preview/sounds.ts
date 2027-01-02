/**
 * What each input sounds like: what the button does, so a rhythm teaches which button as well as when.
 * Each one starts at full volume within 2 ms, so the timing is exact.
 */
import type { Note } from "./rhythm";

type Ctx = BaseAudioContext;
type Sound = (ctx: Ctx, out: AudioNode, at: number) => AudioScheduledSourceNode[];

const START_S = 0.0015;
const VOLUME = 0.4;

let noise: AudioBuffer | null = null;
function noiseFor(ctx: Ctx) {
  if (noise?.sampleRate === ctx.sampleRate) return noise;
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return noise;
}

function envelope(ctx: Ctx, out: AudioNode, at: number, peak: number, length: number) {
  const volume = ctx.createGain();
  volume.gain.setValueAtTime(0.0001, at);
  volume.gain.exponentialRampToValueAtTime(peak, at + START_S);
  volume.gain.exponentialRampToValueAtTime(peak * 0.06, at + length * 0.85);
  volume.gain.linearRampToValueAtTime(0, at + length);
  volume.connect(out);
  return volume;
}

function begin<T extends AudioScheduledSourceNode>(source: T, at: number, length: number): T {
  source.start(at);
  source.stop(at + length + 0.01);
  return source;
}

type Tone = { type: OscillatorType; from: number; to?: number; over?: number; peak: number; length: number; after?: number };
const tone = ({ type, from, to = from, over = 0.05, peak, length, after = 0 }: Tone): Sound => (ctx, out, at) => {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at + after);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, at + after + over);
  osc.connect(envelope(ctx, out, at + after, peak, length));
  return [begin(osc, at + after, length)];
};

type Hiss = { type: BiquadFilterType; from: number; to?: number; q: number; peak: number; length: number };
const hiss = ({ type, from, to = from, q, peak, length }: Hiss): Sound => (ctx, out, at) => {
  const source = ctx.createBufferSource();
  source.buffer = noiseFor(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, at);
  if (to !== from) filter.frequency.exponentialRampToValueAtTime(to, at + length);
  source.connect(filter).connect(envelope(ctx, out, at, peak, length));
  return [begin(source, at, length)];
};

const zap: Sound = (ctx, out, at) => {
  const length = 0.2;
  const osc = ctx.createOscillator();
  const wobble = ctx.createOscillator();
  const depth = ctx.createGain();
  osc.frequency.setValueAtTime(756, at);
  osc.frequency.exponentialRampToValueAtTime(420, at + length * 0.7);
  wobble.frequency.value = 592;
  depth.gain.setValueAtTime(900, at);
  depth.gain.exponentialRampToValueAtTime(1, at + length);
  wobble.connect(depth).connect(osc.frequency);
  osc.connect(envelope(ctx, out, at, 0.5, length));
  return [begin(osc, at, length), begin(wobble, at, length)];
};

const together = (...sounds: Sound[]): Sound => (ctx, out, at) => sounds.flatMap((sound) => sound(ctx, out, at));

/** `level` evens out how loud they are to an ear. `side` is where it comes from, -1 to 1. */
type Voice = { sound: Sound; level: number; side?: number };

const VOICES: Record<string, Voice> = {
  // Cuts.
  A: { level: 0.94, sound: together(hiss({ type: "bandpass", from: 6500, to: 1800, q: 1.2, peak: 0.95, length: 0.08 }), tone({ type: "triangle", from: 260, to: 150, peak: 0.5, length: 0.07 })) },
  B: { level: 0.57, sound: zap },
  // Both jump up, Y a fifth higher.
  X: { level: 0.96, sound: tone({ type: "triangle", from: 330, to: 880, over: 0.08, peak: 0.62, length: 0.12 }) },
  Y: { level: 0.83, sound: tone({ type: "triangle", from: 495, to: 1320, over: 0.08, peak: 0.55, length: 0.12 }) },
  // Snaps shut.
  Z: {
    level: 1.62,
    sound: together(
      tone({ type: "square", from: 1150, peak: 0.3, length: 0.018 }),
      hiss({ type: "bandpass", from: 2600, q: 5, peak: 0.9, length: 0.02 }),
      tone({ type: "square", from: 760, peak: 0.2, length: 0.03, after: 0.045 }),
    ),
  },
  // A shield coming up, each from its own side.
  L: { level: 1.23, side: -0.55, sound: together(tone({ type: "sine", from: 190, to: 120, over: 0.09, peak: 0.95, length: 0.17 }), hiss({ type: "bandpass", from: 900, to: 500, q: 2, peak: 0.45, length: 0.05 })) },
  R: { level: 1.04, side: 0.55, sound: together(tone({ type: "sine", from: 240, to: 155, over: 0.09, peak: 0.85, length: 0.17 }), hiss({ type: "bandpass", from: 1100, to: 600, q: 2, peak: 0.45, length: 0.05 })) },
};
/** Swishes. */
const C_STICK: Voice = { level: 1.55, sound: together(hiss({ type: "bandpass", from: 700, to: 5200, q: 1.6, peak: 0.95, length: 0.12 }), tone({ type: "sawtooth", from: 118, to: 88, over: 0.08, peak: 0.4, length: 0.09 })) };
/** A soft tick, under everything else. */
const STICK: Voice = { level: 1, sound: hiss({ type: "highpass", from: 5200, q: 0.7, peak: 0.2, length: 0.012 }) };

/** Plays an input at a time on the context's clock. Gives back what to stop if it shouldn't sound after all. */
export function playInput(ctx: Ctx, { row, glyph, isCStick }: Pick<Note, "row" | "glyph" | "isCStick">, at: number): AudioScheduledSourceNode[] {
  const { sound, level, side = 0 } = row === "stick" ? STICK : isCStick ? C_STICK : (VOICES[glyph] ?? STICK);
  const volume = ctx.createGain();
  volume.gain.value = VOLUME * level;
  const from = ctx.createStereoPanner();
  from.pan.value = side;
  volume.connect(from).connect(ctx.destination);
  return sound(ctx, volume, at);
}

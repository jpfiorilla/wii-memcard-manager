import type { Drift } from "./drift";
import type { Float } from "./float";
import { FloatMarks } from "./FloatMarks";
import { DriftMarks } from "./DriftMarks";
import { RiseMarks } from "./RiseMarks";
import type { Rise } from "./rises";
import { useFade } from "./useFade";
import type { Stuck, Threat } from "./weave";
import { WeaveMarks } from "./WeaveMarks";

/** The cones, down and up. On their own, so only they get drawn again while they fade. */
export function FadingDrifts({ drifts, floats, threats, stuck, rises, scale, isPaused }: { drifts: Drift[]; floats: Float[]; threats: Threat[]; stuck: Stuck[]; rises: Rise[]; scale: number; isPaused: boolean }) {
  return (
    <>
      <RiseMarks rises={useFade(rises)} scale={scale} />
      <DriftMarks drifts={useFade(drifts)} scale={scale} isPaused={isPaused} />
      <WeaveMarks threats={useFade(threats)} stuck={useFade(stuck)} scale={scale} />
      <FloatMarks floats={useFade(floats)} scale={scale} />
    </>
  );
}

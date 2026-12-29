import type { Drift } from "./drift";
import { DriftMarks } from "./DriftMarks";
import { RiseMarks } from "./RiseMarks";
import type { Rise } from "./rises";
import { useFade } from "./useFade";

/** The cones, down and up. On their own, so only they get drawn again while they fade. */
export function FadingDrifts({ drifts, rises, scale, isPaused }: { drifts: Drift[]; rises: Rise[]; scale: number; isPaused: boolean }) {
  return (
    <>
      <RiseMarks rises={useFade(rises)} scale={scale} />
      <DriftMarks drifts={useFade(drifts)} scale={scale} isPaused={isPaused} />
    </>
  );
}

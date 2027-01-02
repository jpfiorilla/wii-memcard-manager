import { LESSON } from "@/theme/tokens";

/** Anything a coach said. */
export const Whistle = ({ size = 18 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={LESSON} strokeWidth={2.1} strokeLinejoin="round" strokeLinecap="round" aria-hidden style={{ flex: "none" }}>
    <path d="M2 8.5h13.5a5.75 5.75 0 1 1-5.6 7V13H2z" />
    <circle cx={15.5} cy={14.2} r={1.7} fill={LESSON} stroke="none" />
    <path d="M9 5V3M13 5l1-2M5 5 4 3" />
  </svg>
);

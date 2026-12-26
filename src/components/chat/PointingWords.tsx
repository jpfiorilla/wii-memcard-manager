import type { KeyboardEvent, ReactNode } from "react";
import { Box } from "@mui/material";
import { FOCUS, PINK } from "@/theme/tokens";

type PointingWordsProps = { isOn: boolean; onToggle: () => void; children: ReactNode };

/** Part of an answer that draws what it means on the stage. A span, because a button can't wrap with the sentence around it. */
export function PointingWords({ isOn, onToggle, children }: PointingWordsProps) {
  return (
    <Box
      component="span"
      role="button"
      tabIndex={0}
      aria-pressed={isOn}
      data-track="Chat: point at something"
      onClick={onToggle}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        e.stopPropagation();
        onToggle();
      }}
      sx={{
        mx: "-3px",
        px: "3px",
        py: "1px",
        borderRadius: "5px",
        boxDecorationBreak: "clone",
        cursor: "pointer",
        fontWeight: 600,
        textDecoration: "underline 2px",
        textDecorationColor: isOn ? PINK : "#7d63b4",
        textUnderlineOffset: "4px",
        bgcolor: isOn ? "rgba(255, 61, 154, 0.28)" : "transparent",
        "&:hover": { bgcolor: isOn ? "rgba(255, 61, 154, 0.36)" : "#3a2f5e" },
        ...FOCUS,
      }}
    >
      {children}
    </Box>
  );
}

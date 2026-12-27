import { useEffect, useState } from "react";
import { ButtonBase, Tooltip } from "@mui/material";
import CheckIcon from "@mui/icons-material/CheckRounded";
import CopyIcon from "@mui/icons-material/ContentCopyRounded";
import { FOCUS, HOVER, QUIET, SIZE } from "@/theme/tokens";

const SHOWN_MS = 2000;

/** Copies the whole chat as text, and says so for a moment. */
export function CopyChat({ onCopy }: { onCopy: () => Promise<void> }) {
  const [isCopied, setIsCopied] = useState(false);
  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [isCopied]);
  const Icon = isCopied ? CheckIcon : CopyIcon;
  return (
    <Tooltip describeChild placement="top-end" title="Copies every question and answer, and what Claude looked at">
      <ButtonBase
        data-track="Chat: copy"
        onClick={() => void onCopy().then(() => setIsCopied(true))}
        sx={{ height: 28, mr: "-6px", mb: "-4px", px: "6px", gap: "6px", borderRadius: "6px", fontSize: SIZE.aside, color: QUIET, "&:hover": { bgcolor: HOVER }, ...FOCUS }}
      >
        <Icon sx={{ fontSize: 16 }} />
        <span aria-live="polite">{isCopied ? "Copied" : "Copy chat"}</span>
      </ButtonBase>
    </Tooltip>
  );
}

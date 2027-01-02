import { useEffect, useState } from "react";
import { Box, ButtonBase, Tooltip, keyframes } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { Keycaps, Tip } from "@/components/controls/Tip";
import { StillPreview } from "@/components/preview/StillPreview";
import { CONTROL, FOCUS, HOVER, LINE, PINK, QUIET, RADIUS, RAISED, RAISED_ON, SIZE, STAGE, TEXT } from "@/theme/tokens";
import { close, useExporting, useMessage, useUpdating, type Message } from "./messages";

const SHOWN_MS = 5000;
/** Long enough to read it and get to the button. */
const WITH_BUTTON_MS = 8000;

const arrive = keyframes({ from: { opacity: 0, transform: "translateY(-6px)" }, to: { opacity: 1, transform: "none" } });
const cut = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
/** Names go first when there's no room, and then the picture. */
const NO_ROOM_FOR = { names: "@container (max-width: 330px)", picture: "@container (max-width: 250px)" };

function Pill({ message }: { message: Message }) {
  const { title, body, isProblem, isInTrash, still, action } = message;
  const [isHeld, setIsHeld] = useState(false);
  const [isLooking, setIsLooking] = useState(() => document.hasFocus());

  useEffect(() => {
    const look = () => setIsLooking(document.hasFocus());
    window.addEventListener("focus", look);
    window.addEventListener("blur", look);
    return () => {
      window.removeEventListener("focus", look);
      window.removeEventListener("blur", look);
    };
  }, []);
  // It waits while you're pointing at it, or looking at something else.
  useEffect(() => {
    if (isProblem || isHeld || !isLooking) return;
    const timer = setTimeout(() => close(message), action ? WITH_BUTTON_MS : SHOWN_MS);
    return () => clearTimeout(timer);
  }, [message, isProblem, isHeld, isLooking, action]);

  const words = (
    <Box component="span" sx={{ minWidth: 0, display: "flex", gap: "6px" }}>
      <Box component="span" sx={{ ...cut, flex: "0 1 auto", fontWeight: body ? 600 : 400 }}>
        {title}
      </Box>
      {body && (
        <Box component="span" sx={{ ...cut, flex: "0 9999 auto", minWidth: 0, color: QUIET, [NO_ROOM_FOR.names]: { display: "none" } }}>
          {body}
        </Box>
      )}
    </Box>
  );
  return (
    <Box
      role={isProblem ? "alert" : "status"}
      data-track-area="Message"
      onMouseEnter={() => setIsHeld(true)}
      onMouseLeave={() => setIsHeld(false)}
      onFocus={() => setIsHeld(true)}
      onBlur={() => setIsHeld(false)}
      sx={{
        // Over a dialog too, since those have things to say as well.
        position: "relative",
        zIndex: "tooltip",
        minWidth: 0,
        height: CONTROL,
        boxSizing: "border-box",
        pl: still ? "5px" : "12px",
        pr: action || isProblem ? "5px" : "14px",
        display: "flex",
        alignItems: "center",
        gap: "10px",
        borderRadius: RADIUS.control,
        border: `1px solid ${LINE}`,
        bgcolor: RAISED,
        color: TEXT,
        fontSize: SIZE.body,
        animation: `${arrive} 160ms ease-out`,
        "@media (prefers-reduced-motion: reduce)": { animation: "none" },
      }}
    >
      {still && (
        <Box sx={{ flex: "none", position: "relative", width: 50, height: 30, borderRadius: "5px", overflow: "hidden", bgcolor: STAGE, [NO_ROOM_FOR.picture]: { display: "none" } }}>
          <StillPreview recording={still} isPlaying={false} />
        </Box>
      )}
      {isInTrash && <DeleteOutlineIcon sx={{ flex: "none", fontSize: 18, color: QUIET }} />}
      {isProblem && <ErrorOutlineIcon sx={{ flex: "none", fontSize: 18, color: "error.main" }} />}
      {body ? (
        <Tooltip describeChild title={body}>
          {words}
        </Tooltip>
      ) : (
        words
      )}
      {action && (
        <ButtonBase
          data-track={`Message > ${action.label}`}
          onClick={() => {
            close(message);
            action.run();
          }}
          sx={{ flex: "none", height: 28, px: "10px", gap: "8px", borderRadius: "7px", bgcolor: RAISED_ON, fontSize: SIZE.body, fontWeight: 600, whiteSpace: "nowrap", "&:hover": { filter: "brightness(1.15)" }, ...FOCUS }}
        >
          {action.label}
          {action.hotkey && <Keycaps hotkeys={[action.hotkey]} />}
        </ButtonBase>
      )}
      {isProblem && (
        <Tip lines={[{ label: "Close" }]}>
          <ButtonBase aria-label="Close" data-track="Message > Close" onClick={() => close(message)} sx={{ flex: "none", width: 28, height: 28, borderRadius: "7px", color: QUIET, "&:hover": { bgcolor: HOVER }, ...FOCUS }}>
            <CloseIcon sx={{ fontSize: 18 }} />
          </ButtonBase>
        </Tip>
      )}
    </Box>
  );
}

/** Thin and quiet: there's nothing to do about it. */
const ProgressBar = ({ label, progress }: { label: string; progress: number }) => (
  <Box
    role="progressbar"
    aria-label={label}
    aria-valuenow={Math.round(progress * 100)}
    sx={{ height: CONTROL, display: "flex", alignItems: "center", gap: "12px", color: QUIET, fontSize: SIZE.body, whiteSpace: "nowrap", animation: `${arrive} 160ms ease-out`, "@media (prefers-reduced-motion: reduce)": { animation: "none" } }}
  >
    {label}
    <Box sx={{ width: 120, height: 3, borderRadius: 2, overflow: "hidden", bgcolor: "rgba(255, 255, 255, 0.14)" }}>
      {/* It comes in steps, so it glides from one to the next. */}
      <Box sx={{ height: "100%", borderRadius: 2, bgcolor: PINK, transformOrigin: "left", transition: "transform 400ms linear" }} style={{ transform: `scaleX(${progress})` }} />
    </Box>
  </Box>
);

/** Takes the empty room in the header, so it covers nothing and nothing moves for it. */
export function MessagePill() {
  const message = useMessage();
  const updating = useUpdating();
  const exporting = useExporting();
  const bar = updating ? { label: `Updating to ${updating.version}`, progress: updating.progress } : exporting !== null ? { label: "Exporting", progress: exporting } : null;
  return <Box sx={{ flex: 1, minWidth: 0, containerType: "inline-size", display: "flex" }}>{message ? <Pill key={message.key} message={message} /> : bar && <ProgressBar {...bar} />}</Box>;
}

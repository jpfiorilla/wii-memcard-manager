import { Box, Divider, MenuItem } from "@mui/material";
import ChatBubbleOutlineIcon from "@mui/icons-material/ChatBubbleOutline";
import FileUploadOutlinedIcon from "@mui/icons-material/FileUploadOutlined";
import FolderOutlinedIcon from "@mui/icons-material/FolderOutlined";
import MovieOutlinedIcon from "@mui/icons-material/MovieOutlined";
import SdCardOutlinedIcon from "@mui/icons-material/SdCardOutlined";
import { Whistle } from "@/components/lessons/Whistle";
import { Keycaps } from "@/components/controls/Tip";
import type { CardRecording } from "@/vite-env";
import type { MenuTarget } from "./RecordingMenu";
import { RightClickMenu } from "./RightClickMenu";

const FOLDER_APP = /mac/i.test(navigator.platform) ? "Finder" : "its folder";

type GameMenuProps = {
  target: MenuTarget | null;
  /** The one in the player, which is on a frame to make something from. */
  playing: CardRecording | null;
  hasPart: boolean;
  onClose: () => void;
  onAsk: (game: CardRecording) => void;
  onMake: (to: "scenarios" | "clips", game: CardRecording) => void;
  onExport: (game: CardRecording) => void;
  onLesson: (game: CardRecording) => void;
};

/** Everything you can do to a game. Deleting isn't in it, since the replay belongs to Slippi. */
export function GameMenu({ target, playing, hasPart, onClose, onAsk, onMake, onExport, onLesson }: GameMenuProps) {
  if (!target) return null;
  const [game] = target.recordings;
  const isPlaying = game.path === playing?.path;
  const isPart = isPlaying && hasPart;
  const pick = (action: () => void) => () => {
    onClose();
    action();
  };
  return (
    <RightClickMenu at={target} label={game.name} width={{ minWidth: 220 }} onClose={onClose}>
      <MenuItem data-track="Game menu > Ask Claude" onClick={pick(() => onAsk(game))}>
        <ChatBubbleOutlineIcon sx={{ fontSize: 20 }} />
        Ask Claude about it
      </MenuItem>
      {isPlaying && [
        <MenuItem key="scenario" data-track="Game menu > Scenario" onClick={pick(() => onMake("scenarios", game))}>
          <SdCardOutlinedIcon sx={{ fontSize: 20 }} />
          Make a scenario {isPart && "of this part"}
        </MenuItem>,
        <MenuItem key="clip" data-track="Game menu > Clip" onClick={pick(() => onMake("clips", game))}>
          <MovieOutlinedIcon sx={{ fontSize: 20 }} />
          Clip {isPart ? "this part" : "this stock"}
        </MenuItem>,
      ]}
      <MenuItem data-track="Game menu > Export MP4" onClick={pick(() => onExport(game))}>
        <FileUploadOutlinedIcon sx={{ fontSize: 20 }} />
        Export {isPart ? "this part as MP4" : "MP4"}
        <Box component="span" sx={{ ml: "auto", pl: "24px", display: "flex" }}>
          <Keycaps hotkeys={["exportVideo"]} />
        </Box>
      </MenuItem>
      <MenuItem data-track="Game menu > Add a lesson" onClick={pick(() => onLesson(game))}>
        <Whistle size={20} />
        Add a lesson about it…
      </MenuItem>
      <Divider />
      <MenuItem data-track="Game menu > Show replay" onClick={pick(() => void window.games.showReplay(game.path))}>
        <FolderOutlinedIcon sx={{ fontSize: 20 }} />
        Show the replay in {FOLDER_APP}
      </MenuItem>
    </RightClickMenu>
  );
}

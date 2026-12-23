import { Box, Button, Tooltip, Typography } from "@mui/material";
import FolderOutlinedIcon from "@mui/icons-material/FolderOutlined";

const lastSegment = (p: string) => p.split(/[/\\]/).filter(Boolean).pop() ?? p;

type FolderRowProps = {
  path: string | undefined;
  detail?: string;
  /** Shown over the name, before the full path. */
  about?: string;
  /** What the button changes, for screen readers and usage counts. */
  changeLabel: string;
  onChange: () => void;
};

/** A folder the app uses, by its own name (the whole path is in the tooltip), and a way to change it. */
export function FolderRow({ path, detail, about, changeLabel, onChange }: FolderRowProps) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: "12px" }}>
      <FolderOutlinedIcon sx={{ fontSize: 20, color: "text.secondary" }} />
      <Tooltip describeChild title={[about, path].filter(Boolean).join(" ")} placement="top-start">
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontWeight: 600 }}>
            {path ? lastSegment(path) : "…"}
          </Typography>
          {detail && (
            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
              {detail}
            </Typography>
          )}
        </Box>
      </Tooltip>
      <Button variant="outlined" aria-label={changeLabel} data-track={changeLabel} onClick={onChange}>
        Change
      </Button>
    </Box>
  );
}

import { useState } from "react";
import { Box, ButtonBase, Divider, IconButton, Menu, MenuItem, Tooltip, Typography } from "@mui/material";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import { CharacterIcon } from "@/components/memcard/CharacterIcon";
import { CONTROL, FOCUS, RADIUS, SIZE, picked } from "@/theme/tokens";
import type { PlaylistSummary, PlaylistView } from "./types";

const LATEST = "latest";

const pill = (isOn: boolean) => ({ height: CONTROL, borderRadius: RADIUS.control, fontSize: SIZE.body, fontWeight: 600, ...picked(isOn), ...FOCUS });

type PlaylistBarProps = {
  view: PlaylistView;
  onSelect: (id: string) => void;
  onNew: () => void;
  onEdit: (id: string) => void;
};

/** What the Wii gets: Latest and the matchups up front, everything else behind "…". */
export function PlaylistBar({ view, onSelect, onNew, onEdit }: PlaylistBarProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const latest = view.playlists.find((p) => p.id === LATEST);
  const matchups = view.playlists.filter((p) => p.group === "matchup");
  const extras = view.playlists.filter((p) => p.group !== "matchup" && p.id !== LATEST);
  const activeExtra = extras.find((p) => p.id === view.active);

  const track = (p: PlaylistSummary) => ({ "data-track": `Select playlist: ${p.group}`, "data-track-detail": p.name });
  const pick = (id: string) => {
    setAnchor(null);
    onSelect(id);
  };

  return (
    <Box component="nav" aria-label="What the Wii gets" sx={{ flex: "none", display: "flex", alignItems: "center", gap: "4px", pb: "16px" }}>
        {latest && (
          <Tooltip describeChild title={latest.description}>
            <ButtonBase {...track(latest)} aria-pressed={view.active === LATEST} onClick={() => pick(LATEST)} sx={{ ...pill(view.active === LATEST), flex: "none", px: "14px", gap: "8px" }}>
              <AccessTimeIcon sx={{ fontSize: 20 }} />
              Latest
            </ButtonBase>
          </Tooltip>
        )}
        {matchups.map((p) => (
          <Tooltip key={p.id} title={`${p.name}, ${p.description}`}>
            <ButtonBase
              {...track(p)}
              aria-label={p.name}
              aria-pressed={view.active === p.id}
              onClick={() => pick(p.id)}
              sx={{ ...pill(view.active === p.id), flex: "0 1 48px", minWidth: 26, flexDirection: "column", gap: "1px" }}
            >
              <CharacterIcon ckind={p.opponent!} size={22} />
              <Box component="span" sx={{ fontSize: SIZE.small, fontWeight: 400, lineHeight: "13px", color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
                {p.available}
              </Box>
            </ButtonBase>
          </Tooltip>
        ))}

      <Tooltip title={anchor ? "" : "More playlists"}>
        <ButtonBase
          aria-label="More playlists"
          aria-haspopup="menu"
          aria-expanded={Boolean(anchor)}
          onClick={(e) => setAnchor(e.currentTarget)}
          sx={{ ...pill(Boolean(activeExtra)), flex: "none", minWidth: 40, px: activeExtra ? "12px" : 0, gap: "8px" }}
        >
          {activeExtra && (
            <Box component="span" sx={{ maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {activeExtra.name}
            </Box>
          )}
          <MoreHorizIcon sx={{ fontSize: 22 }} />
        </ButtonBase>
      </Tooltip>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { sx: { mt: "6px", minWidth: 200 } } }}
      >
        {extras.map((p) => (
          <Tooltip key={p.id} describeChild title={p.description} placement="right">
            <MenuItem {...track(p)} selected={p.id === view.active} onClick={() => pick(p.id)}>
              <Typography noWrap sx={{ fontSize: "inherit", flex: 1, maxWidth: 260 }}>
                {p.name}
              </Typography>
              {p.group === "yours" && (
                <IconButton
                  size="small"
                  aria-label={`Edit ${p.name}`}
                  data-track="Edit playlist"
                  data-track-detail={p.name}
                  onClick={(e) => {
                    e.stopPropagation();
                    setAnchor(null);
                    onEdit(p.id);
                  }}
                  sx={{ my: "-4px", mr: "-8px", color: "text.secondary" }}
                >
                  <EditOutlinedIcon sx={{ fontSize: 18 }} />
                </IconButton>
              )}
            </MenuItem>
          </Tooltip>
        ))}
        <Divider />
        <MenuItem
          onClick={() => {
            setAnchor(null);
            onNew();
          }}
        >
          New playlist…
        </MenuItem>
      </Menu>
    </Box>
  );
}

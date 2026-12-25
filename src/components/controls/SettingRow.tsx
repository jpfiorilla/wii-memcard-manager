import type { ReactElement, ReactNode } from "react";
import { Box, Tooltip } from "@mui/material";
import { CONTROL } from "@/theme/tokens";

/** A setting: what it is on the left, its control on the right. Clicking the words works the control too, unless it's a group of them. */
export function SettingRow({ label, about = "", isGroup = false, children }: { label: string; about?: ReactNode; isGroup?: boolean; children: ReactElement }) {
  return (
    <Box component={isGroup ? "div" : "label"} sx={{ minHeight: CONTROL, display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", cursor: isGroup ? "default" : "pointer" }}>
      <Tooltip describeChild title={about} placement="top-start">
        <span>{label}</span>
      </Tooltip>
      {children}
    </Box>
  );
}

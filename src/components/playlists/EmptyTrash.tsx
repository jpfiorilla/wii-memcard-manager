import { Box, Typography } from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { SIZE, TEXT } from "@/theme/tokens";

export const EmptyTrash = () => (
  <Box sx={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "4px", textAlign: "center", color: "text.secondary" }}>
    <DeleteOutlineIcon sx={{ fontSize: 40, mb: "8px", opacity: 0.6 }} />
    <Typography sx={{ fontSize: SIZE.title, fontWeight: 600, color: TEXT }}>Trash is empty</Typography>
    <Typography sx={{ fontSize: SIZE.body }}>Deleted scenarios and clips stay here for 30 days</Typography>
  </Box>
);

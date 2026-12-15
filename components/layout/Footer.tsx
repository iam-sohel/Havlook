"use client";

import Link from "next/link";
import { Box, Link as MuiLink, Typography } from "@mui/material";

export default function Footer() {
  return (
    <Box
      component="footer"
      sx={{
        mt: 6,
        bgcolor: "secondary.dark",
        color: "#F4EFE6",
        py: 4,
        px: 2,
        textAlign: "center",
        borderTop: "1px solid",
        borderColor: "divider",
      }}
    >
      <Typography
        variant="body2"
        sx={{
          color: "#F4EFE6",
          fontWeight: 500,
        }}
      >
        {"© 2026 HavLook. All Rights Reserved."}
      </Typography>
      <MuiLink
        component={Link}
        href="/seller/login"
        underline="hover"
        sx={{
          display: "inline-block",
          mt: 1.5,
          color: "#F4EFE6",
          fontWeight: 600,
          "&:hover": { color: "#FFFFFF" },
        }}
      >
        Seller Portal
      </MuiLink>
    </Box>
  );
}

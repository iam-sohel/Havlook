"use client";

import { Box, Typography } from "@mui/material";

interface Props {
  title: string;
}

export default function SectionTitle({ title }: Props) {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.5,
        minWidth: 0,
        mb: { xs: 2, md: 2.75 },
      }}
    >
      <Box
        aria-hidden
        sx={{
          width: 4,
          height: { xs: 24, md: 29 },
          borderRadius: 99,
          bgcolor: "primary.main",
          flexShrink: 0,
          boxShadow: "0 0 0 4px rgba(241, 90, 41, 0.08)",
        }}
      />
      <Typography
        variant="h5"
        component="h2"
        sx={{
          minWidth: 0,
          fontWeight: 800,
          fontSize: { xs: "1.12rem", sm: "1.3rem", md: "1.5rem" },
          letterSpacing: "-0.025em",
          lineHeight: 1.2,
          color: "text.primary",
        }}
      >
        {title}
      </Typography>
    </Box>
  );
}

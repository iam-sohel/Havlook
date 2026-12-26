"use client";

import Link from "next/link";
import { Box, Typography } from "@mui/material";
import AnimatedButton from "@/components/animations/AnimatedButton";

interface Props {
  title: string;
  href?: string;
  actionLabel?: string;
}

export default function SectionTitle({
  title,
  href,
  actionLabel = "View all",
}: Props) {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 2,
        minWidth: 0,
        mb: { xs: 1.75, sm: 2.25, md: 2.75 },
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minWidth: 0 }}>
        <Box
          aria-hidden
          sx={{
            width: 4,
            height: { xs: 25, md: 30 },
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

      {href ? (
        <AnimatedButton
          effect="text-roll"
          alternateLabel="Explore"
          component={Link}
          href={href}
          variant="text"
          size="small"
          sx={{
            flexShrink: 0,
            minWidth: "auto",
            px: { xs: 0.75, sm: 1.25 },
            fontWeight: 700,
            fontSize: { xs: "0.75rem", sm: "0.8125rem" },
            textTransform: "none",
            color: "primary.dark",
            "&:hover": { bgcolor: "rgba(241, 90, 41, 0.08)" },
          }}
        >
          {actionLabel}
        </AnimatedButton>
      ) : null}
    </Box>
  );
}

"use client";

import { Alert, Container, Paper, Typography } from "@mui/material";

export default function Newsletter() {
  return (
    <Container maxWidth="lg" sx={{ py: { xs: 4, md: 6 } }}>
      <Paper
        elevation={0}
        sx={{
          p: { xs: 3.5, md: 5 },
          borderRadius: 3,
          textAlign: "center",
          bgcolor: "background.paper",
          border: "1px solid",
          borderColor: "divider",
          boxShadow: 1,
        }}
      >
        <Typography
          variant="h4"
          component="h2"
          sx={{ fontWeight: 700, letterSpacing: "-0.01em" }}
        >
          Stay Updated
        </Typography>

        <Typography
          sx={{
            mt: 1,
            mb: 2.5,
            color: "text.secondary",
          }}
        >
          We&apos;re preparing newsletter updates for the HavLook community.
        </Typography>

        <Alert
          severity="info"
          sx={{ maxWidth: 540, mx: "auto", textAlign: "left" }}
        >
          Newsletter sign-ups aren&apos;t available yet. Please check back soon.
        </Alert>
      </Paper>
    </Container>
  );
}

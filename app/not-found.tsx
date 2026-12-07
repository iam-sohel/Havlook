"use client";

import Link from "next/link";

import {
  Box,
  Button,
  Container,
  Stack,
  Typography,
} from "@mui/material";

import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";

/**
 * HAVLOOK — Root 404 Not Found page.
 */
export default function NotFound() {
  return (
    <>
      <Header />

      <Container maxWidth="md" sx={{ py: { xs: 8, md: 12 } }}>
        <Stack spacing={3} sx={{ alignItems: "flex-start" }}>
          <Typography variant="overline" color="text.secondary">
            404 — Page not found
          </Typography>
          <Typography component="h1" variant="h4" sx={{ fontWeight: 700 }}>
            We couldn&apos;t find that page
          </Typography>
          <Typography variant="body1" color="text.secondary">
            The page you&apos;re looking for may have moved or doesn&apos;t exist.
            Try heading back to the storefront or browsing all products.
          </Typography>
          <Box>
            <Button
              component={Link}
              href="/"
              variant="contained"
              size="large"
              disableElevation
              sx={{ borderRadius: 2, fontWeight: 700 }}
            >
              Go to home
            </Button>
            <Button
              component={Link}
              href="/products"
              variant="outlined"
              size="large"
              sx={{ ml: 1.5, borderRadius: 2, fontWeight: 700 }}
            >
              Browse products
            </Button>
          </Box>
        </Stack>
      </Container>

      <Footer />
    </>
  );
}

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
 * HAVLOOK — Product details error boundary.
 *
 * Triggered when loading a product fails for a non-404 reason (network error,
 * timeout, or upstream 5xx). Provides retry and catalogue navigation instead of
 * disguising an outage as a 404 or staying stuck on skeletons.
 */
export default function ProductDetailsError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <>
      <Header />

      <Container maxWidth="md" sx={{ py: { xs: 8, md: 12 } }}>
        <Stack spacing={3} sx={{ alignItems: "flex-start" }}>
          <Typography variant="overline" color="text.secondary">
            Temporarily unavailable
          </Typography>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            We couldn&apos;t load this product
          </Typography>
          <Typography color="text.secondary">
            Please try again in a moment, or browse our other products.
          </Typography>
          <Box>
            <Button
              variant="contained"
              size="large"
              onClick={() => reset()}
            >
              Try again
            </Button>
            <Button
              component={Link}
              href="/products"
              variant="outlined"
              size="large"
              sx={{ ml: 1.5 }}
            >
              Browse all products
            </Button>
          </Box>
        </Stack>
      </Container>

      <Footer />
    </>
  );
}

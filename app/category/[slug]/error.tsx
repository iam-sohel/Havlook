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
 * HAVLOOK — Category page error boundary.
 */
export default function CategoryError({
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
            We couldn&apos;t load this category
          </Typography>
          <Typography color="text.secondary">
            Please try again in a moment, or browse all available products.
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

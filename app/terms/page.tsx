import type { Metadata } from "next";

import {
  Box,
  Button,
  Container,
  Paper,
  Stack,
  Typography,
} from "@mui/material";

import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";

export const metadata: Metadata = {
  title: "Terms & Conditions • HavLook",
  description: "HavLook storefront terms and conditions.",
};

export default function TermsPage() {
  return (
    <>
      <Header />

      <Box component="main" sx={{ bgcolor: "background.default", py: { xs: 4, md: 6 } }}>
        <Container maxWidth="md">
          <Paper
            elevation={0}
            sx={{
              p: { xs: 3, md: 5 },
              borderRadius: 3,
              border: "1px solid",
              borderColor: "divider",
              bgcolor: "background.paper",
            }}
          >
            <Stack spacing={3}>
              <Typography component="h1" variant="h4" sx={{ fontWeight: 700 }}>
                Terms &amp; Conditions
              </Typography>

              <Typography variant="body1" color="text.secondary">
                Welcome to HavLook. By creating an account or placing an order on
                HavLook, you agree to use the platform responsibly, provide
                accurate contact and delivery details, and comply with
                applicable local laws.
              </Typography>

              <Box>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
                  1. Accounts &amp; Security
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  You are responsible for keeping your login credentials and
                  account verification codes confidential.
                </Typography>
              </Box>

              <Box>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
                  2. Orders, Pricing &amp; Availability
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Product availability and pricing are verified against our live
                  catalogue at checkout. Orders are confirmed once payment or
                  cash-on-delivery confirmation completes.
                </Typography>
              </Box>

              <Box>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
                  3. Seller &amp; Buyer Conduct
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Sellers must provide accurate product information and fulfill
                  confirmed orders promptly. Fraudulent activity may result in
                  account suspension.
                </Typography>
              </Box>

              <Box sx={{ pt: 1 }}>
                <Button
                  href="/"
                  variant="contained"
                  disableElevation
                  sx={{ borderRadius: 2, fontWeight: 700 }}
                >
                  Back to Home
                </Button>
              </Box>
            </Stack>
          </Paper>
        </Container>
      </Box>

      <Footer />
    </>
  );
}

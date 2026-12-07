"use client";

import { useState, type FormEvent } from "react";
import {
  Alert,
  Box,
  Button,
  Container,
  Paper,
  TextField,
  Typography,
} from "@mui/material";

import { validateEmail } from "@/components/auth/validation";

export default function Newsletter() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [subscribedEmail, setSubscribedEmail] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);

    const validationError = validateEmail(email);
    setError(validationError);
    if (validationError) {
      setSubscribedEmail(null);
      return;
    }

    const trimmed = email.trim();
    setSubscribedEmail(trimmed);
    setEmail("");
    setTouched(false);
    setError(null);
  };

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
          Subscribe to receive exclusive offers, new arrivals and special discounts.
        </Typography>

        <Box
          component="form"
          onSubmit={handleSubmit}
          noValidate
          sx={{
            display: "flex",
            gap: 2,
            justifyContent: "center",
            alignItems: "flex-start",
            flexWrap: "wrap",
          }}
        >
          <TextField
            type="email"
            placeholder="Enter your email"
            aria-label="Newsletter email address"
            value={email}
            onChange={(event) => {
              const nextValue = event.target.value;
              setEmail(nextValue);
              if (touched) {
                setError(validateEmail(nextValue));
              }
              if (subscribedEmail) {
                setSubscribedEmail(null);
              }
            }}
            onBlur={() => {
              if (email.trim()) {
                setTouched(true);
                setError(validateEmail(email));
              }
            }}
            error={touched && Boolean(error)}
            helperText={touched && error ? error : " "}
            sx={{
              width: {
                xs: "100%",
                sm: 420,
              },
            }}
          />

          <Button
            type="submit"
            variant="contained"
            size="large"
            disableElevation
            sx={{
              fontWeight: 700,
              px: 4,
              minHeight: 56,
            }}
          >
            Subscribe
          </Button>
        </Box>

        {subscribedEmail ? (
          <Alert
            severity="success"
            sx={{ mt: 2, maxWidth: 540, mx: "auto", textAlign: "left" }}
          >
            Thanks! We&apos;ve noted {subscribedEmail} for future HavLook updates.
          </Alert>
        ) : null}
      </Paper>
    </Container>
  );
}
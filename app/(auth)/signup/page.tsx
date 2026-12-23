"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";

import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  FormControlLabel,
  FormHelperText,
  Link as MuiLink,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import AuthCard from "@/components/auth/AuthCard";
import OrDivider from "@/components/auth/OrDivider";
import OtpCodeInput, {
  OtpSuccessCheckmark,
  OtpVerifyingDash,
  type OtpVisualStatus,
} from "@/components/auth/OtpCodeInput";
import PasswordField from "@/components/auth/PasswordField";
import SocialAuthButton from "@/components/auth/SocialAuthButton";

import {
  validateConfirmPassword,
  validateEmail,
  validateFirstName,
  validateLastName,
  validatePassword,
  validatePhone,
  validateTermsAccepted,
} from "@/components/auth/validation";

import useAuthStore from "@/store/authStore";

interface Msg91WidgetConfiguration {
  widgetId: string;
  tokenAuth: string;
  identifier?: string;
  exposeMethods?: boolean;
  success: (data: unknown) => void;
  failure: (error: unknown) => void;
}

declare global {
  interface Window {
    initSendOTP?: (
        configuration: Msg91WidgetConfiguration,
    ) => void;
  }
}

/**
 * MSG91 returns an access token after successful OTP verification.
 * The exact response property is not assumed here.
 */
const extractMsg91AccessToken = (
    data: unknown,
): string | null => {
  const visited = new Set<unknown>();

  const findToken = (
      value: unknown,
      depth = 0,
  ): string | null => {
    if (depth > 4 || value == null) {
      return null;
    }

    if (typeof value === "string") {
      const trimmed = value.trim();

      // JWT format
      if (
          /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(
              trimmed,
          )
      ) {
        return trimmed;
      }

      return null;
    }

    if (typeof value !== "object") {
      return null;
    }

    if (visited.has(value)) {
      return null;
    }

    visited.add(value);

    if (Array.isArray(value)) {
      for (const item of value) {
        const token = findToken(
            item,
            depth + 1,
        );

        if (token) {
          return token;
        }
      }

      return null;
    }

    const objectValue =
        value as Record<string, unknown>;

    for (const child of Object.values(
        objectValue,
    )) {
      const token = findToken(
          child,
          depth + 1,
      );

      if (token) {
        return token;
      }
    }

    return null;
  };

  return findToken(data);
};

export default function SignupPage() {
  const router = useRouter();

  const {
    register,
    verifyEmailOtp,
    verifyPhoneOtp,
    completeRegistration,
    sendEmailVerificationOtp,
    loading,
    error,
    clearError,
  } = useAuthStore();

  const [step, setStep] = useState<
      1 | 2 | 3 | 4
  >(1);

  const [firstName, setFirstName] =
      useState("");

  const [lastName, setLastName] =
      useState("");

  type SignupMethod = "email" | "phone";

  const [signupMethod, setSignupMethod] =
      useState<SignupMethod>("email");

  const [email, setEmail] =
      useState("");

  const [phone, setPhone] =
      useState("");

  const [password, setPassword] =
      useState("");

  const [confirmPassword, setConfirmPassword] =
      useState("");

  const [acceptedTerms, setAcceptedTerms] =
      useState(false);

  const [firstNameError, setFirstNameError] =
      useState<string | null>(null);

  const [lastNameError, setLastNameError] =
      useState<string | null>(null);

  const [emailError, setEmailError] =
      useState<string | null>(null);

  const [phoneError, setPhoneError] =
      useState<string | null>(null);

  const [passwordError, setPasswordError] =
      useState<string | null>(null);

  const [confirmError, setConfirmError] =
      useState<string | null>(null);

  const [termsError, setTermsError] =
      useState<string | null>(null);

  const [emailOtp, setEmailOtp] =
      useState("");

  const [emailOtpError, setEmailOtpError] =
      useState<string | null>(null);

  const [emailOtpTouched, setEmailOtpTouched] =
      useState(false);

  const [emailOtpStatus, setEmailOtpStatus] =
      useState<OtpVisualStatus>("idle");

  const [emailOtpShakeKey, setEmailOtpShakeKey] =
      useState(0);

  const [phoneVerifyStatus, setPhoneVerifyStatus] =
      useState<OtpVisualStatus>("idle");

  const [
    completeSuccess,
    setCompleteSuccess,
  ] = useState(false);

  const [
    phoneWidgetError,
    setPhoneWidgetError,
  ] = useState<string | null>(null);

  const [touched, setTouched] =
      useState<Record<string, boolean>>({});

  const isEmailSubmittingRef = useRef(false);
  const isPhoneSubmittingRef = useRef(false);
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    clearError();
  }, [clearError]);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  /*
   * ============================================================
   * MSG91 PHONE WIDGET
   * ============================================================
   *
   * Next.js <Script> handles loading the MSG91 SDK.
   * When the SDK is loaded, initializeMsg91Widget() starts
   * the default MSG91 OTP UI.
   */
  const initializeMsg91Widget = () => {
    const widgetId =
        process.env.NEXT_PUBLIC_MSG91_WIDGET_ID?.trim();

    const tokenAuth =
        process.env.NEXT_PUBLIC_MSG91_TOKEN_AUTH?.trim();

    if (!widgetId || !tokenAuth) {
      setPhoneWidgetError(
          "MSG91 configuration is missing. Check NEXT_PUBLIC_MSG91_WIDGET_ID and NEXT_PUBLIC_MSG91_TOKEN_AUTH.",
      );
      return;
    }

    if (typeof window.initSendOTP !== "function") {
      setPhoneWidgetError(
          "MSG91 OTP widget could not be initialized.",
      );
      return;
    }

    const configuration: Msg91WidgetConfiguration = {
      widgetId,
      tokenAuth,
      identifier: `91${phone.replace(/\D/g, "")}`,
      exposeMethods: false,

      success: async (data: unknown) => {
        if (isPhoneSubmittingRef.current) {
          return;
        }

        const accessToken =
            extractMsg91AccessToken(data);

        if (!accessToken) {
          setPhoneVerifyStatus("error");
          setPhoneWidgetError(
              "MSG91 verification succeeded, but access token was not received.",
          );
          return;
        }

        isPhoneSubmittingRef.current = true;
        setPhoneWidgetError(null);
        setPhoneVerifyStatus("verifying");

        try {
          const verifyResult =
              await verifyPhoneOtp(
                  phone.trim(),
                  accessToken,
              );

          if (!verifyResult.ok) {
            setPhoneVerifyStatus("error");
            isPhoneSubmittingRef.current = false;
            return;
          }

          const completeResult =
              await completeRegistration(
                  undefined,
                  phone.trim(),
              );

          if (!completeResult.ok) {
            setPhoneVerifyStatus("error");
            isPhoneSubmittingRef.current = false;
            return;
          }

          setPhoneVerifyStatus("success");
          setStep(4);
          setCompleteSuccess(true);

          redirectTimerRef.current = window.setTimeout(() => {
            router.push(
                `/login?registered=1&method=phone&identifier=${encodeURIComponent(
                    phone.trim(),
                )}`,
            );
          }, 3000);
        } catch {
          setPhoneVerifyStatus("error");
          isPhoneSubmittingRef.current = false;
        }
      },

      failure: (widgetError: unknown) => {
        setPhoneVerifyStatus("error");
        setPhoneWidgetError(
            typeof widgetError === "string"
                ? widgetError
                : "MSG91 phone verification failed.",
        );
      },
    };

    window.initSendOTP(configuration);
  };

  /*
   * ============================================================
   * TOUCH / VALIDATION
   * ============================================================
   */

  const markTouched = (key: string) => {
    setTouched((current) =>
        current[key]
            ? current
            : {
              ...current,
              [key]: true,
            },
    );
  };

  const revalidate = (
      field:
          | "firstName"
          | "lastName"
          | "email"
          | "phone"
          | "password"
          | "confirmPassword"
          | "terms",
      value: string | boolean,
  ) => {
    switch (field) {
      case "firstName":
        setFirstNameError(
            validateFirstName(
                value as string,
            ),
        );
        break;

      case "lastName":
        setLastNameError(
            validateLastName(
                value as string,
            ),
        );
        break;

      case "email":
        setEmailError(
            validateEmail(value as string),
        );
        break;

      case "phone":
        setPhoneError(
            validatePhone(value as string),
        );
        break;

      case "password":
        setPasswordError(
            validatePassword(
                value as string,
            ),
        );
        break;

      case "confirmPassword":
        setConfirmError(
            validateConfirmPassword(
                value as string,
                password,
            ),
        );
        break;

      case "terms":
        setTermsError(
            validateTermsAccepted(
                value as boolean,
            ),
        );
        break;
    }
  };

  /*
   * ============================================================
   * REGISTER
   * ============================================================
   */

  const handleSubmit = async (
      e: FormEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();

    clearError();

    const hasEmail =
        signupMethod === "email";

    const hasPhone =
        signupMethod === "phone";

    const firstErr =
        validateFirstName(firstName);

    const lastErr =
        validateLastName(lastName);

    /*
     * Email and phone are individually
     * optional.
     *
     * Exactly one is required.
     */
    const emailErr = hasEmail
        ? validateEmail(email)
        : null;

    const phoneErr = hasPhone
        ? validatePhone(phone)
        : null;

    const passwordErr =
        validatePassword(password);

    const confirmErr =
        validateConfirmPassword(
            confirmPassword,
            password,
        );

    const termsErr =
        validateTermsAccepted(
            acceptedTerms,
        );

    setFirstNameError(firstErr);
    setLastNameError(lastErr);
    setEmailError(emailErr);
    setPhoneError(phoneErr);
    setPasswordError(passwordErr);
    setConfirmError(confirmErr);
    setTermsError(termsErr);

    setTouched({
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      password: true,
      confirmPassword: true,
      terms: true,
    });

    if (
        firstErr ||
        lastErr ||
        emailErr ||
        phoneErr ||
        passwordErr ||
        confirmErr ||
        termsErr
    ) {
      return;
    }

    const result = await register(
        firstName.trim(),
        lastName.trim(),
        hasEmail
            ? email.trim()
            : "",
        hasPhone
            ? phone.trim()
            : "",
        password,
    );

    if (!result.ok) {
      return;
    }

    /*
     * EMAIL REGISTRATION
     */
    if (hasEmail) {
      setEmailOtp("");
      setEmailOtpError(null);
      setEmailOtpTouched(false);
      setEmailOtpStatus("idle");
      setStep(2);
      return;
    }

    /*
     * PHONE REGISTRATION
     *
     * MSG91 widget starts when step becomes 3.
     */
    setPhoneWidgetError(null);
    setPhoneVerifyStatus("idle");
    isPhoneSubmittingRef.current = false;
    setStep(3);
  };

  /*
   * ============================================================
   * EMAIL OTP
   * ============================================================
   */

  const validateEmailOtp = (
      value: string,
  ): string | null => {
    const trimmed = value.trim();

    if (!trimmed) {
      return "OTP is required.";
    }

    if (!/^\d{6}$/.test(trimmed)) {
      return "Enter a 6-digit code.";
    }

    return null;
  };

  const handleEmailOtpSubmit = async (
      e: FormEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();

    if (
      isEmailSubmittingRef.current ||
      emailOtpStatus === "verifying" ||
      emailOtpStatus === "success"
    ) {
      return;
    }

    clearError();

    const validationError =
        validateEmailOtp(emailOtp);

    if (validationError) {
      setEmailOtpError(
          validationError,
      );
      setEmailOtpTouched(true);
      setEmailOtpStatus("idle");
      return;
    }

    isEmailSubmittingRef.current = true;
    setEmailOtpError(null);
    setEmailOtpTouched(false);
    setEmailOtpStatus("verifying");

    try {
      const result =
          await verifyEmailOtp(
              email,
              emailOtp,
          );

      if (!result.ok) {
        setEmailOtpError(
            result.message ??
            "Invalid verification code.",
        );
        setEmailOtpTouched(true);
        setEmailOtpStatus("error");
        setEmailOtpShakeKey((k) => k + 1);
        setStep(2);
        isEmailSubmittingRef.current = false;
        return;
      }

      /*
       * Email has now been verified.
       * Keep verifying state until registration completion also succeeds.
       */
      const completeResult =
          await completeRegistration(
              email.trim(),
              undefined,
          );

      if (!completeResult.ok) {
        setEmailOtpError(
            completeResult.message ??
            "We couldn't complete your registration. Please try again.",
        );
        setEmailOtpTouched(true);
        setEmailOtpStatus("error");
        setEmailOtpShakeKey((k) => k + 1);
        setStep(2);
        isEmailSubmittingRef.current = false;
        return;
      }

      setEmailOtpError(null);
      setEmailOtpTouched(false);
      setEmailOtpStatus("success");
      setCompleteSuccess(true);

      redirectTimerRef.current = window.setTimeout(() => {
        router.push(
            `/login?registered=1&method=email&identifier=${encodeURIComponent(
                email.trim(),
            )}`,
        );
      }, 3000);
    } catch {
      setEmailOtpError(
          "We couldn't verify your email code due to a network error. Please try again.",
      );
      setEmailOtpTouched(true);
      setEmailOtpStatus("error");
      setEmailOtpShakeKey((k) => k + 1);
      isEmailSubmittingRef.current = false;
    }
  };

  /*
   * ============================================================
   * UI
   * ============================================================
   */

  return (
      <AuthCard
          title={
            step === 1
                ? "Create your account"
                : step === 2
                    ? completeSuccess
                        ? "Account Created"
                        : "Verify Your Email"
                    : step === 3
                        ? "Verify Your Phone"
                        : "Account Created"
          }
          subtitle={
            step === 1
                ? "Create an account to get started"
                : step === 2
                    ? completeSuccess
                        ? "Your account has been created successfully"
                        : "Enter the verification code sent to your email"
                    : step === 3
                        ? "Complete phone verification using OTP"
                        : "Your account has been created successfully"
          }
      >
        {error && !(step === 2 && emailOtpTouched && emailOtpError) ? (
            <Alert
                severity="error"
                sx={{ mb: 2 }}
                onClose={clearError}
            >
              {error}
            </Alert>
        ) : null}

        {/* ======================================================
          STEP 1 — REGISTRATION
         ====================================================== */}
        {step === 1 && (
            <>
              <Box
                  component="form"
                  onSubmit={handleSubmit}
                  noValidate
              >
                <Stack spacing={2}>
                  <TextField
                      label="First Name"
                      value={firstName}
                      onChange={(e) => {
                        setFirstName(
                            e.target.value,
                        );

                        if (
                            touched.firstName
                        ) {
                          revalidate(
                              "firstName",
                              e.target.value,
                          );
                        }
                      }}
                      onBlur={() => {
                        markTouched(
                            "firstName",
                        );

                        revalidate(
                            "firstName",
                            firstName,
                        );
                      }}
                      error={Boolean(
                          touched.firstName &&
                          firstNameError,
                      )}
                      helperText={
                        touched.firstName
                            ? firstNameError
                            : ""
                      }
                      fullWidth
                  />

                  <TextField
                      label="Last Name"
                      value={lastName}
                      onChange={(e) => {
                        setLastName(
                            e.target.value,
                        );

                        if (
                            touched.lastName
                        ) {
                          revalidate(
                              "lastName",
                              e.target.value,
                          );
                        }
                      }}
                      onBlur={() => {
                        markTouched(
                            "lastName",
                        );

                        revalidate(
                            "lastName",
                            lastName,
                        );
                      }}
                      error={Boolean(
                          touched.lastName &&
                          lastNameError,
                      )}
                      helperText={
                        touched.lastName
                            ? lastNameError
                            : ""
                      }
                      fullWidth
                  />

                  <FormControl fullWidth>
                    <InputLabel id="signup-method-label">Signup with</InputLabel>
                    <Select
                        labelId="signup-method-label"
                        value={signupMethod}
                        label="Signup with"
                        onChange={(e) => {
                          const method = e.target.value as SignupMethod;
                          setSignupMethod(method);
                          setEmailError(null);
                          setPhoneError(null);
                        }}
                    >
                      <MenuItem value="email">Email</MenuItem>
                      <MenuItem value="phone">Phone</MenuItem>
                    </Select>
                  </FormControl>

                  {signupMethod === "email" ? (
                      <TextField
                          label="Email"
                          type="email"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (touched.email) revalidate("email", e.target.value);
                          }}
                          onBlur={() => {
                            markTouched("email");
                            revalidate("email", email);
                          }}
                          error={Boolean(touched.email && emailError)}
                          helperText={touched.email ? emailError : ""}
                          fullWidth
                      />
                  ) : (
                      <TextField
                          label="Phone Number"
                          type="tel"
                          value={phone}
                          onChange={(e) => {
                            const value = e.target.value.replace(/\D/g, "").slice(0, 10);
                            setPhone(value);
                            if (touched.phone) revalidate("phone", value);
                          }}
                          onBlur={() => {
                            markTouched("phone");
                            revalidate("phone", phone);
                          }}
                          error={Boolean(touched.phone && phoneError)}
                          helperText={touched.phone ? phoneError : ""}
                          fullWidth
                          slotProps={{ htmlInput: { inputMode: "numeric", maxLength: 10 } }}
                      />
                  )}
                  <PasswordField
                      label="Password"
                      name="password"
                      value={password}
                      onChange={(e) => {
                        setPassword(
                            e.target.value,
                        );

                        if (
                            touched.password
                        ) {
                          revalidate(
                              "password",
                              e.target.value,
                          );
                        }

                        if (
                            touched.confirmPassword
                        ) {
                          setConfirmError(
                              validateConfirmPassword(
                                  confirmPassword,
                                  e.target.value,
                              ),
                          );
                        }
                      }}
                      onBlur={() => {
                        markTouched(
                            "password",
                        );

                        revalidate(
                            "password",
                            password,
                        );
                      }}
                      error={Boolean(
                          touched.password &&
                          passwordError,
                      )}
                      helperText={
                        touched.password
                            ? passwordError
                            : ""
                      }
                  />

                  <PasswordField
                      label="Confirm Password"
                      name="confirmPassword"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(
                            e.target.value,
                        );

                        if (
                            touched.confirmPassword
                        ) {
                          revalidate(
                              "confirmPassword",
                              e.target.value,
                          );
                        }
                      }}
                      onBlur={() => {
                        markTouched(
                            "confirmPassword",
                        );

                        revalidate(
                            "confirmPassword",
                            confirmPassword,
                        );
                      }}
                      error={Boolean(
                          touched.confirmPassword &&
                          confirmError,
                      )}
                      helperText={
                        touched.confirmPassword
                            ? confirmError
                            : ""
                      }
                  />

                  <FormControlLabel
                      control={
                        <Checkbox
                            checked={
                              acceptedTerms
                            }
                            onChange={(e) => {
                              setAcceptedTerms(
                                  e.target.checked,
                              );

                              if (
                                  touched.terms
                              ) {
                                revalidate(
                                    "terms",
                                    e.target
                                        .checked,
                                );
                              }
                            }}
                            onBlur={() => {
                              markTouched(
                                  "terms",
                              );

                              revalidate(
                                  "terms",
                                  acceptedTerms,
                              );
                            }}
                        />
                      }
                      label={
                        <Typography variant="body2">
                          I agree to the{" "}
                          <MuiLink
                            component={Link}
                            href="/terms"
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(event) => event.stopPropagation()}
                            sx={{ fontWeight: 600 }}
                          >
                            Terms &amp; Conditions
                          </MuiLink>
                        </Typography>
                      }
                  />

                  {touched.terms &&
                  termsError ? (
                      <FormHelperText error>
                        {termsError}
                      </FormHelperText>
                  ) : null}

                  <Button
                      type="submit"
                      variant="contained"
                      fullWidth
                      disabled={loading}
                  >
                    {loading
                        ? "Creating account..."
                        : "Create Account"}
                  </Button>
                </Stack>
              </Box>

              <OrDivider />

              <Stack spacing={1.5}>
                <SocialAuthButton />
              </Stack>

              <Box
                  sx={{
                    mt: 2,
                    textAlign: "center",
                  }}
              >
                <Typography variant="body2">
                  Already have an account?{" "}
                  <MuiLink
                      component={Link}
                      href="/login"
                  >
                    Login
                  </MuiLink>
                </Typography>
              </Box>
            </>
        )}

        {/* ======================================================
          STEP 2 — EMAIL OTP
         ====================================================== */}
        {step === 2 && (
            <Box
                component="form"
                onSubmit={
                  handleEmailOtpSubmit
                }
            >
              {emailOtpStatus !== "success" ? (
                  <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ mb: 2 }}
                  >
                    We sent a verification
                    code to {email}
                  </Typography>
              ) : null}

              <OtpCodeInput
                  label="Enter verification code"
                  value={emailOtp}
                  onChange={(nextValue) => {
                    setEmailOtp(nextValue);
                    if (emailOtpStatus === "error") {
                      setEmailOtpStatus("idle");
                    }
                    if (emailOtpTouched || emailOtpError) {
                      setEmailOtpError(null);
                      setEmailOtpTouched(false);
                    }
                  }}
                  status={emailOtpStatus}
                  shakeKey={emailOtpShakeKey}
                  errorMessage={
                    emailOtpTouched ? emailOtpError : null
                  }
                  verifyingMessage="Verifying code and completing account…"
                  successMessage="Email verified! Redirecting you to login…"
                  disabled={loading}
                  autoFocus
              />

              {emailOtpStatus !== "success" ? (
                  <>
                    <Button
                        type="submit"
                        variant="contained"
                        fullWidth
                        disabled={
                          loading ||
                          emailOtpStatus === "verifying"
                        }
                    >
                      {loading ||
                      emailOtpStatus === "verifying"
                          ? "Verifying..."
                          : "Verify Email"}
                    </Button>

                    <Box
                        sx={{
                          mt: 2,
                          textAlign: "center",
                        }}
                    >
                      <MuiLink
                          component="button"
                          type="button"
                          disabled={
                            loading ||
                            emailOtpStatus === "verifying"
                          }
                          onClick={async () => {
                            if (
                              isEmailSubmittingRef.current ||
                              emailOtpStatus === "verifying"
                            ) {
                              return;
                            }

                            clearError();

                            setEmailOtpError(
                                null,
                            );

                            setEmailOtpTouched(
                                false,
                            );

                            setEmailOtpStatus("idle");

                            await sendEmailVerificationOtp(
                                email,
                            );
                          }}
                          sx={{
                            border: 0,
                            background: "none",
                            cursor:
                              loading ||
                              emailOtpStatus === "verifying"
                                ? "default"
                                : "pointer",
                            opacity:
                              loading ||
                              emailOtpStatus === "verifying"
                                ? 0.55
                                : 1,
                          }}
                      >
                        Resend OTP
                      </MuiLink>
                    </Box>
                  </>
              ) : null}
            </Box>
        )}

        {/* ======================================================
          STEP 3 — MSG91 PHONE OTP
         ====================================================== */}
        {step === 3 && (
            <Box>
              <Script
                  id="msg91-otp-widget-script"
                  src="https://verify.msg91.com/otp-provider.js"
                  strategy="afterInteractive"
                  onLoad={initializeMsg91Widget}
                  onError={() =>
                      setPhoneWidgetError(
                          "Unable to load MSG91 OTP widget. Please check your internet connection and MSG91 configuration.",
                      )
                  }
              />

              <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mb: 2 }}
              >
                Verify your phone number{" "}
                <strong>
                  {phone}
                </strong>{" "}
                using the MSG91 OTP
                widget.
              </Typography>

              {phoneWidgetError ? (
                  <Alert
                      severity="error"
                      sx={{ mb: 2 }}
                      onClose={() => {
                        setPhoneWidgetError(
                            null,
                        );
                        setPhoneVerifyStatus("idle");
                      }}
                  >
                    {phoneWidgetError}
                  </Alert>
              ) : phoneVerifyStatus === "verifying" ? (
                  <Stack
                      spacing={1.5}
                      role="status"
                      aria-live="polite"
                      sx={{
                        minHeight: 100,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                  >
                    <OtpVerifyingDash />
                    <Typography
                        variant="body2"
                        color="text.secondary"
                    >
                      Verifying your phone and completing registration…
                    </Typography>
                  </Stack>
              ) : (
                  <Box
                      sx={{
                        minHeight: 100,
                        display: "flex",
                        alignItems: "center",
                        justifyContent:
                            "center",
                      }}
                  >
                    <Typography
                        variant="body2"
                        color="text.secondary"
                    >
                      Opening MSG91 verification...
                    </Typography>
                  </Box>
              )}
            </Box>
        )}

        {/* ======================================================
          STEP 4 — SUCCESS
         ====================================================== */}
        {step === 4 && (
            <Stack
                spacing={2}
                role="status"
                aria-live="polite"
                sx={{
                  alignItems: "center",
                  textAlign: "center",
                  py: 1,
                }}
            >
              {completeSuccess ? (
                  <>
                    <OtpSuccessCheckmark />
                    <Typography
                        variant="body2"
                        sx={{
                          color: "#15803D",
                          fontWeight: 600,
                        }}
                    >
                      Your account has been created successfully. Redirecting you to login…
                    </Typography>
                  </>
              ) : null}
            </Stack>
        )}
      </AuthCard>
  );
}


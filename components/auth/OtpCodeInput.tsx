"use client";

import {
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type SyntheticEvent,
} from "react";
import { keyframes } from "@emotion/react";
import { Box, Typography } from "@mui/material";

export type OtpVisualStatus = "idle" | "verifying" | "success" | "error";

export interface OtpCodeInputProps {
  /** Visible accessible label associated with the OTP input. */
  label: string;
  /** Controlled 6-digit numeric string. */
  value: string;
  /** Called with sanitized numeric digits (0–6 chars). */
  onChange: (nextValue: string) => void;
  /** Visual state driven by real backend verification lifecycle. */
  status: OtpVisualStatus;
  /** Monotonically increasing counter to re-trigger error shake on repeat failures. */
  shakeKey?: number;
  /** Optional inline validation or backend error message. */
  errorMessage?: string | null;
  /** Short message displayed beneath the green checkmark on full success. */
  successMessage?: string;
  /** Short message displayed while real backend verification is in flight. */
  verifyingMessage?: string;
  /** Disable editing while keeping the input mounted for animations. */
  disabled?: boolean;
  /** Optional callback when the user submits via Enter inside the field. */
  autoFocus?: boolean;
}

const OTP_LENGTH = 6;

const otpShake = keyframes`
  0%, 100% { transform: translateX(0); }
  18% { transform: translateX(-6px); }
  36% { transform: translateX(6px); }
  54% { transform: translateX(-4px); }
  72% { transform: translateX(4px); }
  88% { transform: translateX(-1.5px); }
`;

const dashPulse = keyframes`
  0%, 100% {
    transform: scaleX(1) scaleY(1);
    box-shadow: 0 0 0 0 rgba(241, 90, 41, 0.32);
  }
  50% {
    transform: scaleX(1.38) scaleY(1.35);
    box-shadow: 0 0 0 6px rgba(241, 90, 41, 0);
  }
`;

const checkPop = keyframes`
  0% {
    transform: scale(0.45);
    opacity: 0;
  }
  60% {
    transform: scale(1.08);
    opacity: 1;
  }
  100% {
    transform: scale(1);
    opacity: 1;
  }
`;

const checkStroke = keyframes`
  0% { stroke-dashoffset: 28; }
  100% { stroke-dashoffset: 0; }
`;

const caretBlink = keyframes`
  0%, 49% { opacity: 1; }
  50%, 100% { opacity: 0; }
`;

const sanitizeOtp = (raw: string): string =>
  raw.replace(/\D/g, "").slice(0, OTP_LENGTH);

/**
 * Reusable circular green checkmark badge shown only after full backend success.
 * Reused by both email OTP completion and phone MSG91 completion on the website.
 */
export function OtpSuccessCheckmark({ size = 56 }: { size?: number }) {
  return (
    <Box
      role="img"
      aria-label="Verified"
      sx={{
        width: size,
        height: size,
        borderRadius: "50%",
        bgcolor: "success.main",
        color: "#FFFFFF",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        boxShadow: "0 6px 18px rgba(22, 163, 74, 0.28)",
        animation: `${checkPop} 460ms cubic-bezier(0.34, 1.56, 0.64, 1) forwards`,
        "@media (prefers-reduced-motion: reduce)": {
          animation: "none",
          opacity: 1,
          transform: "scale(1)",
        },
      }}
    >
      <svg
        width={Math.round(size * 0.5)}
        height={Math.round(size * 0.5)}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <Box
          component="path"
          d="M5 12.5L10 17.5L19 7"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          sx={{
            strokeDasharray: 28,
            strokeDashoffset: 0,
            animation: `${checkStroke} 360ms cubic-bezier(0.65, 0, 0.35, 1) 180ms both`,
            "@media (prefers-reduced-motion: reduce)": {
              animation: "none",
              strokeDashoffset: 0,
            },
          }}
        />
      </svg>
    </Box>
  );
}

/**
 * Small spring-animated HavLook dash used during async phone verification
 * after the MSG91 widget hands back an access token.
 */
export function OtpVerifyingDash() {
  return (
    <Box
      aria-hidden="true"
      sx={{
        width: 24,
        height: 4,
        borderRadius: 999,
        bgcolor: "primary.main",
        animation: `${dashPulse} 1050ms cubic-bezier(0.34, 1.56, 0.64, 1) infinite`,
        "@media (prefers-reduced-motion: reduce)": {
          animation: "none",
        },
      }}
    />
  );
}

export default function OtpCodeInput({
  label,
  value,
  onChange,
  status,
  shakeKey = 0,
  errorMessage,
  successMessage = "Code verified successfully.",
  verifyingMessage = "Verifying your code…",
  disabled = false,
  autoFocus = false,
}: OtpCodeInputProps) {
  const inputId = useId();
  const helperId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const slotRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [isFocused, setIsFocused] = useState(false);
  const [caretIndex, setCaretIndex] = useState(0);

  const sanitized = sanitizeOtp(value);
  const isLocked = disabled || status === "verifying" || status === "success";
  const hasError = Boolean(errorMessage) || status === "error";
  const isVerifying = status === "verifying";
  const isSuccess = status === "success";
  const isComplete = sanitized.length === OTP_LENGTH;

  const syncCaretFromInput = (el: HTMLInputElement | null) => {
    if (!el) return;
    const rawPos = el.selectionStart ?? el.value.length;
    setCaretIndex(Math.min(Math.max(rawPos, 0), OTP_LENGTH - 1));
  };

  const handleInputChange = (raw: string) => {
    if (isLocked) return;
    const next = sanitizeOtp(raw);
    onChange(next);
    const nextPos = Math.min(next.length, OTP_LENGTH - 1);
    setCaretIndex(nextPos);
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    if (isLocked) {
      event.preventDefault();
      return;
    }
    const text = event.clipboardData.getData("text");
    const digits = sanitizeOtp(text);
    if (!digits) {
      event.preventDefault();
      return;
    }
    event.preventDefault();
    onChange(digits);
    const endPos = digits.length;
    setCaretIndex(Math.min(endPos, OTP_LENGTH - 1));
    window.requestAnimationFrame(() => {
      inputRef.current?.setSelectionRange(endPos, endPos);
    });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isLocked) return;
    const key = event.key;
    // Allow navigation, editing, submit, and shortcuts.
    if (
      key === "ArrowLeft" ||
      key === "ArrowRight" ||
      key === "Backspace" ||
      key === "Delete" ||
      key === "Tab" ||
      key === "Enter" ||
      key === "Home" ||
      key === "End" ||
      event.ctrlKey ||
      event.metaKey
    ) {
      return;
    }
    // Block non-digit printable keys immediately so invalid chars never flicker.
    if (key.length === 1 && !/^\d$/.test(key)) {
      event.preventDefault();
    }
  };

  const handleOverlayClick = (event: MouseEvent<HTMLInputElement>) => {
    if (isLocked || !inputRef.current) return;
    const clickX = event.clientX;
    let targetIndex = sanitized.length;

    for (let i = 0; i < OTP_LENGTH; i += 1) {
      const slot = slotRefs.current[i];
      if (!slot) continue;
      const rect = slot.getBoundingClientRect();
      if (clickX >= rect.left && clickX <= rect.right) {
        targetIndex = Math.min(i, sanitized.length);
        break;
      }
    }

    if (targetIndex < sanitized.length) {
      inputRef.current.setSelectionRange(targetIndex, targetIndex + 1);
    } else {
      inputRef.current.setSelectionRange(targetIndex, targetIndex);
    }
    setCaretIndex(Math.min(targetIndex, OTP_LENGTH - 1));
  };

  const handleFocus = (event: FocusEvent<HTMLInputElement>) => {
    setIsFocused(true);
    syncCaretFromInput(event.currentTarget);
  };

  const handleBlur = () => {
    setIsFocused(false);
  };

  const renderSlot = (index: number) => {
    const digit = sanitized[index] ?? "";
    const isActive =
      isFocused &&
      !isLocked &&
      (index === caretIndex || (sanitized.length === OTP_LENGTH && index === OTP_LENGTH - 1));
    const isLeftGroup = index < 3;

    const borderColor = hasError
      ? "error.main"
      : isVerifying
        ? "rgba(241, 90, 41, 0.5)"
        : isActive
          ? "primary.main"
          : digit
            ? "#202020"
            : "#CFC4B5";

    const backgroundColor = hasError
      ? "rgba(220, 38, 38, 0.04)"
      : isActive
        ? "rgba(241, 90, 41, 0.04)"
        : isVerifying
          ? "#FAF8F4"
          : "#FFFFFF";

    return (
      <Box
        key={index}
        ref={(node: HTMLDivElement | null) => {
          slotRefs.current[index] = node;
        }}
        aria-hidden="true"
        sx={{
          boxSizing: "border-box",
          flex: isSuccess ? "0 0 0px" : "1 1 0%",
          minWidth: 0,
          maxWidth: isSuccess ? 0 : { xs: 44, sm: 50 },
          height: { xs: 42, sm: 56 },
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
          borderRadius: { xs: "6px", sm: "10px" },
          borderStyle: "solid",
          borderWidth: isSuccess ? 0 : "1.5px",
          borderColor,
          bgcolor: backgroundColor,
          color: "#202020",
          fontSize: { xs: "1.0625rem", sm: "1.375rem" },
          fontWeight: 700,
          fontVariantNumeric: "tabular-nums",
          lineHeight: 1,
          overflow: "hidden",
          userSelect: "none",
          boxShadow: isActive
            ? "inset 0 0 0 0.5px #F15A29, 0 0 0 3px rgba(241, 90, 41, 0.16)"
            : digit && !hasError
              ? "0 1px 2px rgba(32, 32, 32, 0.06)"
              : "none",
          opacity: isSuccess ? 0 : isVerifying ? 0.78 : 1,
          transform: isSuccess
            ? `translateX(${isLeftGroup ? "18px" : "-18px"}) scaleX(0.28) scaleY(0.84)`
            : isVerifying
              ? "scale(0.97)"
              : "translateX(0) scale(1)",
          transition: isSuccess
            ? `transform 320ms cubic-bezier(0.4, 0, 0.2, 1) ${Math.abs(index - 2.5) * 28}ms, opacity 240ms ease ${Math.abs(index - 2.5) * 24}ms, max-width 360ms cubic-bezier(0.4, 0, 0.2, 1) 120ms, flex-basis 360ms cubic-bezier(0.4, 0, 0.2, 1) 120ms, border-width 200ms ease`
            : "border-color 180ms ease, background-color 180ms ease, box-shadow 180ms ease, transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 200ms ease",
          "@media (prefers-reduced-motion: reduce)": {
            transition: "none",
            transform: isSuccess ? "scale(0.8)" : "none",
          },
        }}
      >
        {digit ||
          (isActive ? (
            <Box
              sx={{
                width: 2,
                height: 22,
                borderRadius: 1,
                bgcolor: "primary.main",
                animation: `${caretBlink} 1.05s steps(1, end) infinite`,
                "@media (prefers-reduced-motion: reduce)": {
                  animation: "none",
                },
              }}
            />
          ) : null)}
      </Box>
    );
  };

  return (
    <Box sx={{ mb: 2, width: "100%", maxWidth: 374, mx: "auto" }}>
      <Typography
        component="label"
        htmlFor={inputId}
        variant="body2"
        sx={{
          display: "block",
          mb: 1.25,
          fontWeight: 600,
          color: "text.primary",
          textAlign: isSuccess ? "center" : "left",
          transition: "opacity 200ms ease",
          opacity: isSuccess ? 0 : 1,
        }}
      >
        {label}
      </Typography>

      {/* Outer container maintains stable height across idle, verifying, error, and success */}
      <Box
        key={status === "error" ? `otp-error-${shakeKey}` : "otp-stable"}
        sx={{
          position: "relative",
          minHeight: { xs: 48, sm: 62 },
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          animation:
            status === "error" && shakeKey > 0
              ? `${otpShake} 420ms cubic-bezier(0.36, 0.07, 0.19, 0.97)`
              : "none",
          "@media (prefers-reduced-motion: reduce)": {
            animation: "none",
          },
        }}
      >
        {/* Visual 3 — 3 slot row */}
        <Box
          sx={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: isSuccess ? 0 : { xs: "3px", sm: "8px" },
            transition: "gap 320ms cubic-bezier(0.4, 0, 0.2, 1) 120ms",
            "@media (prefers-reduced-motion: reduce)": {
              transition: "none",
            },
          }}
        >
          {/* First group of 3 */}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              flex: isSuccess ? "0 0 0px" : "1 1 0%",
              minWidth: 0,
              gap: isSuccess ? 0 : { xs: "3px", sm: "8px" },
              overflow: isSuccess ? "hidden" : "visible",
              transition: "flex-grow 360ms cubic-bezier(0.4, 0, 0.2, 1) 120ms, gap 300ms ease 100ms",
              "@media (prefers-reduced-motion: reduce)": {
                transition: "none",
              },
            }}
          >
            {[0, 1, 2].map(renderSlot)}
          </Box>

          {/* Center morphing dash -> verifying spring pill -> green checkmark */}
          <Box
            sx={{
              flex: "0 0 auto",
              width: isSuccess ? 56 : { xs: 14, sm: 26 },
              height: isSuccess ? 56 : { xs: 42, sm: 56 },
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
              transition: "width 380ms cubic-bezier(0.34, 1.56, 0.64, 1) 140ms, height 380ms cubic-bezier(0.34, 1.56, 0.64, 1) 140ms",
              "@media (prefers-reduced-motion: reduce)": {
                transition: "none",
              },
            }}
          >
            {isSuccess ? (
              <Box
                role="img"
                aria-label="Verification complete"
                sx={{
                  width: 56,
                  height: 56,
                  borderRadius: "50%",
                  bgcolor: "success.main",
                  color: "#FFFFFF",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 8px 20px rgba(22, 163, 74, 0.30)",
                  animation: `${checkPop} 460ms cubic-bezier(0.34, 1.56, 0.64, 1) 180ms both`,
                  "@media (prefers-reduced-motion: reduce)": {
                    animation: "none",
                    opacity: 1,
                    transform: "scale(1)",
                  },
                }}
              >
                <svg
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <Box
                    component="path"
                    d="M5 12.5L10 17.5L19 7"
                    stroke="currentColor"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    sx={{
                      strokeDasharray: 28,
                      strokeDashoffset: 0,
                      animation: `${checkStroke} 360ms cubic-bezier(0.65, 0, 0.35, 1) 360ms both`,
                      "@media (prefers-reduced-motion: reduce)": {
                        animation: "none",
                        strokeDashoffset: 0,
                      },
                    }}
                  />
                </svg>
              </Box>
            ) : (
              <Box
                aria-hidden="true"
                sx={{
                  width: isVerifying ? 14 : isComplete ? 14 : 12,
                  height: isVerifying ? 4 : 2.5,
                  borderRadius: 999,
                  bgcolor: hasError
                    ? "error.main"
                    : isVerifying
                      ? "primary.main"
                      : isComplete || isFocused
                        ? "primary.main"
                        : "#CFC4B5",
                  transform: isComplete && !isVerifying && !hasError ? "scaleX(1.1)" : "scaleX(1)",
                  transition:
                    "background-color 200ms ease, width 240ms cubic-bezier(0.34, 1.56, 0.64, 1), height 240ms cubic-bezier(0.34, 1.56, 0.64, 1), transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1)",
                  animation: isVerifying
                    ? `${dashPulse} 1050ms cubic-bezier(0.34, 1.56, 0.64, 1) infinite`
                    : "none",
                  "@media (prefers-reduced-motion: reduce)": {
                    animation: "none",
                    transition: "none",
                  },
                }}
              />
            )}
          </Box>

          {/* Second group of 3 */}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-start",
              flex: isSuccess ? "0 0 0px" : "1 1 0%",
              minWidth: 0,
              gap: isSuccess ? 0 : { xs: "3px", sm: "8px" },
              overflow: isSuccess ? "hidden" : "visible",
              transition: "flex-grow 360ms cubic-bezier(0.4, 0, 0.2, 1) 120ms, gap 300ms ease 100ms",
              "@media (prefers-reduced-motion: reduce)": {
                transition: "none",
              },
            }}
          >
            {[3, 4, 5].map(renderSlot)}
          </Box>
        </Box>

        {/*
          Real accessible input overlaid transparently (NOT display:none)
          so browser autofill, iOS one-time-code SMS/email suggestions,
          paste, keyboard navigation, and screen readers all work natively.
        */}
        <Box
          component="input"
          ref={inputRef}
          id={inputId}
          name="one-time-code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={OTP_LENGTH}
          autoFocus={autoFocus}
          value={sanitized}
          readOnly={isLocked}
          disabled={disabled}
          aria-label={`${label}, 6-digit numeric code`}
          aria-invalid={hasError}
          aria-busy={isVerifying}
          aria-describedby={helperId}
          onChange={(e: ChangeEvent<HTMLInputElement>) =>
            handleInputChange(e.target.value)
          }
          onPaste={handlePaste}
          onKeyDown={handleKeyDown}
          onKeyUp={(e: KeyboardEvent<HTMLInputElement>) =>
            syncCaretFromInput(e.currentTarget)
          }
          onSelect={(e: SyntheticEvent<HTMLInputElement>) =>
            syncCaretFromInput(e.currentTarget)
          }
          onClick={handleOverlayClick}
          onFocus={handleFocus}
          onBlur={handleBlur}
          sx={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            opacity: 0,
            m: 0,
            p: 0,
            border: 0,
            outline: "none",
            background: "transparent",
            color: "transparent",
            caretColor: "transparent",
            fontSize: "16px", // prevents iOS Safari zoom on focus
            letterSpacing: "1.5em",
            cursor: isLocked ? "default" : "text",
            pointerEvents: isSuccess ? "none" : "auto",
            zIndex: 2,
          }}
        />
      </Box>

      {/* Accessible status / feedback line */}
      <Box
        id={helperId}
        role={hasError ? "alert" : "status"}
        aria-live={hasError ? "assertive" : "polite"}
        sx={{
          minHeight: 24,
          mt: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: isSuccess || isVerifying ? "center" : "flex-start",
          gap: 0.75,
        }}
      >
        {isSuccess ? (
          <Typography
            variant="body2"
            sx={{
              color: "#15803D",
              fontWeight: 600,
              textAlign: "center",
            }}
          >
            {successMessage}
          </Typography>
        ) : isVerifying ? (
          <Typography
            variant="body2"
            sx={{
              color: "text.secondary",
              fontWeight: 500,
              textAlign: "center",
            }}
          >
            {verifyingMessage}
          </Typography>
        ) : hasError && errorMessage ? (
          <>
            <Box
              aria-hidden="true"
              sx={{
                width: 16,
                height: 16,
                flexShrink: 0,
                borderRadius: "50%",
                bgcolor: "error.main",
                color: "#FFFFFF",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "0.7rem",
                fontWeight: 800,
                lineHeight: 1,
              }}
            >
              !
            </Box>
            <Typography
              variant="caption"
              sx={{
                color: "error.main",
                fontWeight: 600,
              }}
            >
              {errorMessage}
            </Typography>
          </>
        ) : null}
      </Box>
    </Box>
  );
}

"use client";

import {
  useCallback,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import Button, { type ButtonProps } from "@mui/material/Button";

import styles from "./AnimatedButton.module.css";

type AnimatedButtonEffect =
  | "press"
  | "liquid"
  | "border"
  | "magnetic"
  | "ripple"
  | "text-roll";

type AnimatedButtonStatus = "idle" | "loading" | "success";

interface Ripple {
  id: number;
  x: number;
  y: number;
  size: number;
}

export interface AnimatedButtonProps extends ButtonProps {
  /** A restrained, reusable interaction. Defaults to the accessible 3D press. */
  effect?: AnimatedButtonEffect;
  /** Optional second line used only by the text-roll effect. */
  alternateLabel?: ReactNode;
  /** Visual state must reflect a real action lifecycle supplied by the caller. */
  motionStatus?: AnimatedButtonStatus;
}

/**
 * HavLook's progressive-enhancement button wrapper.
 *
 * It keeps MUI's native button semantics, props, focus handling and disabled
 * behavior. Effects are CSS-first; no timers, fake progress, or network work
 * are hidden inside this presentation component.
 */
export default function AnimatedButton({
  effect = "press",
  alternateLabel,
  motionStatus = "idle",
  className,
  children,
  disabled = false,
  onClick,
  onPointerMove,
  onPointerLeave,
  style,
  ...buttonProps
}: AnimatedButtonProps) {
  const nextRippleId = useRef(0);
  const [ripples, setRipples] = useState<Ripple[]>([]);

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (effect === "magnetic" && event.pointerType === "mouse") {
        const canHover = window.matchMedia(
          "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
        ).matches;

        if (canHover && !disabled) {
          const rect = event.currentTarget.getBoundingClientRect();
          const limit = 7;
          const x = Math.max(
            -limit,
            Math.min(limit, (event.clientX - rect.left - rect.width / 2) * 0.14),
          );
          const y = Math.max(
            -limit,
            Math.min(limit, (event.clientY - rect.top - rect.height / 2) * 0.14),
          );
          event.currentTarget.style.setProperty("--magnetic-x", `${x}px`);
          event.currentTarget.style.setProperty("--magnetic-y", `${y}px`);
        }
      }

      onPointerMove?.(event);
    },
    [disabled, effect, onPointerMove],
  );

  const handlePointerLeave = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      event.currentTarget.style.setProperty("--magnetic-x", "0px");
      event.currentTarget.style.setProperty("--magnetic-y", "0px");
      onPointerLeave?.(event);
    },
    [onPointerLeave],
  );

  const handleClick: NonNullable<ButtonProps["onClick"]> = (event) => {
    if (!disabled && effect === "ripple") {
      const rect = event.currentTarget.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 1.15;
      const fromKeyboard = event.detail === 0;
      const ripple: Ripple = {
        id: nextRippleId.current++,
        x: fromKeyboard ? (rect.width - size) / 2 : event.clientX - rect.left - size / 2,
        y: fromKeyboard ? (rect.height - size) / 2 : event.clientY - rect.top - size / 2,
        size,
      };
      setRipples((current) => [...current.slice(-3), ripple]);
    }

    onClick?.(event);
  };

  const removeRipple = (id: number) => {
    setRipples((current) => current.filter((ripple) => ripple.id !== id));
  };

  const classes = [
    styles.root,
    // `ripple` styles belong only to the child span, never the button root.
    effect === "ripple" ? "" : styles[effect],
    motionStatus === "success" ? styles.success : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const magneticStyle = {
    ...style,
    "--magnetic-x": "0px",
    "--magnetic-y": "0px",
  } as CSSProperties;

  return (
    <Button
      {...buttonProps}
      className={classes}
      disabled={disabled}
      disableRipple
      data-motion-status={motionStatus}
      aria-busy={motionStatus === "loading" || buttonProps["aria-busy"] === true}
      onClick={handleClick}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={effect === "magnetic" ? magneticStyle : style}
    >
      {effect === "text-roll" && alternateLabel ? (
        <span className={styles.textRoll} aria-label={typeof children === "string" ? children : undefined}>
          <span>{children}</span>
          <span aria-hidden="true">{alternateLabel}</span>
        </span>
      ) : (
        <span className={styles.content}>{children}</span>
      )}

      {ripples.map((ripple) => (
        <span
          key={ripple.id}
          aria-hidden="true"
          className={styles.ripple}
          style={
            {
              left: ripple.x,
              top: ripple.y,
              width: ripple.size,
              height: ripple.size,
            } as CSSProperties
          }
          onAnimationEnd={() => removeRipple(ripple.id)}
        />
      ))}
    </Button>
  );
}

"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import {
  Alert,
  Box,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import BoltIcon from "@mui/icons-material/Bolt";
import ErrorOutlinedIcon from "@mui/icons-material/ErrorOutlined";

import useCartStore from "@/store/cartStore";
import useAuthStore from "@/store/authStore";
import type { Product } from "@/types/product";
import { flyProductImageToCart } from "@/utils/flyToCart";
import AnimatedButton from "@/components/animations/AnimatedButton";

const loginRedirect = (returnTo: string) =>
  `/login?reason=login-required&return=${encodeURIComponent(returnTo)}`;

/* ─────────────────────────────────────────────────────────────────────
   Product image resolution
   ───────────────────────────────────────────────────────────────────── */

/**
 * Returns only a real image supplied by the product data.
 *
 * Priority:
 * 1. Product primary image
 * 2. Explicit primary image from images[]
 * 3. First gallery image
 * 4. Empty string
 *
 * No mock/placeholder image is generated here.
 */
function getProductImage(product: Product): string {
  const directImage =
    typeof product.image === "string"
      ? product.image.trim()
      : "";

  if (directImage) {
    return directImage;
  }

  const primaryImage =
    product.images?.find(
      (image) => image.isPrimary,
    );

  if (
    primaryImage?.url &&
    primaryImage.url.trim()
  ) {
    return primaryImage.url.trim();
  }

  const firstImage =
    product.images?.find(
      (image) =>
        typeof image.url === "string" &&
        image.url.trim().length > 0,
    );

  return firstImage?.url?.trim() ?? "";
}

/* ─────────────────────────────────────────────────────────────────────
   Add to Cart
   ───────────────────────────────────────────────────────────────────── */

interface AddToCartButtonProps {
  product: Product;
  variantId?: string | number;
  variantLabel?: string | undefined;
  quantity: number;

  /**
   * Override the price used for the cart line.
   * Used when the selected variant has its own
   * price override.
   */
  priceOverride?: number;

  disabled?: boolean;

  /** True when the Add to Cart action is preparing. */
  loading?: boolean;

  /** Optional user-facing success message. */
  feedback?: {
    type: "success" | "error";
    message: string;
  } | null;

  onAfterAdd?: () => void;
  fullWidth?: boolean;
}

export function AddToCartButton({
  product,
  variantId,
  variantLabel,
  quantity,
  priceOverride,
  disabled,
  loading,
  feedback,
  onAfterAdd,
  fullWidth = true,
}: AddToCartButtonProps) {
  const addToCart = useCartStore(
    (state) => state.addToCart,
  );

  const token = useAuthStore(
    (state) => state.token,
  );

  const router = useRouter();
  const pathname = usePathname();

  const [submitting, setSubmitting] =
    useState(false);

  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    if (!justAdded) return;
    const timeoutId = window.setTimeout(() => setJustAdded(false), 1200);
    return () => window.clearTimeout(timeoutId);
  }, [justAdded]);

  const inFlightRef = useRef(false);

  const [error, setError] =
    useState<string | null>(null);

  const handleClick = async () => {
    if (inFlightRef.current) return;
    setError(null);
    setJustAdded(false);

    /*
     * Cart API is authenticated.
     * Send guests to login first.
     */
    if (!token) {
      router.push(
        loginRedirect(
          pathname ||
            `/products/${product.slug}`,
        ),
      );

      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);

    const productImage = getProductImage(product);

    try {
      const result = await addToCart({
        productId: product.id,
        slug: product.slug,
        title: product.title,
        image: productImage,
        price: priceOverride ?? product.price,
        quantity,
        variantId,
        variantLabel,
      });

      if (result.ok) {
        setJustAdded(true);
        // The animation is deliberately post-commit: the server cart is
        // authoritative, and a failed request must never look successful.
        try {
          flyProductImageToCart({ imageUrl: productImage });
        } catch {
          // Animation is decorative and must not interrupt cart success.
        }
        onAfterAdd?.();
      } else {
        setError(result.message ?? null);
      }
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const busy =
    submitting || loading;

  const label = busy
    ? "Adding…"
    : "Add to cart";

  return (
    <Box
      sx={{
        width: fullWidth
          ? "100%"
          : undefined,
      }}
    >
      <AnimatedButton
        effect="ripple"
        motionStatus={busy ? "loading" : justAdded ? "success" : "idle"}
        variant="contained"
        size="large"
        onClick={handleClick}
        disabled={
          disabled || busy
        }
        fullWidth={fullWidth}
        startIcon={
          busy ? (
            <CircularProgress
              size={16}
              color="inherit"
            />
          ) : undefined
        }
        sx={{
          fontWeight: 700,
          borderRadius: 2,
          minHeight: 44,
        }}
      >
        {justAdded && !busy ? "Added" : label}
      </AnimatedButton>

      {error ? (
        <Alert
          severity="error"
          sx={{
            mt: 1.5,
            py: 0.5,
          }}
        >
          {error}
        </Alert>
      ) : (
        feedback?.type ===
          "success" && (
          <Alert
            severity="success"
            sx={{
              mt: 1.5,
              py: 0.5,
            }}
          >
            {feedback.message}
          </Alert>
        )
      )}
    </Box>
  );
}

/* ─────────────────────────────────────────────────────────────────────
   Buy Now
   ───────────────────────────────────────────────────────────────────── */

interface BuyNowButtonProps {
  product: Product;
  variantId?: string | number;
  variantLabel?: string | undefined;
  quantity: number;
  priceOverride?: number;
  disabled?: boolean;
}

export function BuyNowButton({
  product,
  variantId,
  variantLabel,
  quantity,
  priceOverride,
  disabled,
}: BuyNowButtonProps) {
  const router = useRouter();

  const addToCart = useCartStore(
    (state) => state.addToCart,
  );

  const token = useAuthStore(
    (state) => state.token,
  );

  const [submitting, setSubmitting] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const handleClick = async () => {
    setError(null);

    if (!token) {
      router.push(
        loginRedirect("/checkout"),
      );

      return;
    }

    setSubmitting(true);

    const productImage =
      getProductImage(product);

    const result =
      await addToCart({
        productId: product.id,
        slug: product.slug,
        title: product.title,

        /*
         * Use exactly the same real image
         * resolution as Add to Cart.
         */
        image: productImage,

        price:
          priceOverride ??
          product.price,

        quantity,
        variantId,
        variantLabel,
      });

    setSubmitting(false);

    /*
     * Never advance to checkout unless the
     * item actually made it into the server cart.
     */
    if (result.ok) {
      router.push("/checkout");
    } else {
      setError(
        result.message ?? null,
      );
    }
  };

  return (
    <Box
      sx={{
        width: "100%",
      }}
    >
      <AnimatedButton
        effect="press"
        motionStatus={submitting ? "loading" : "idle"}
        variant="contained"
        color="secondary"
        size="large"
        onClick={handleClick}
        disabled={
          disabled || submitting
        }
        startIcon={
          submitting ? (
            <CircularProgress
              size={16}
              color="inherit"
            />
          ) : (
            <BoltIcon />
          )
        }
        sx={{
          fontWeight: 700,
          borderRadius: 2,
          minHeight: 44,
        }}
        fullWidth
      >
        {submitting
          ? "Processing…"
          : "Buy now"}
      </AnimatedButton>

      {error && (
        <Alert
          severity="error"
          sx={{
            mt: 1.5,
            py: 0.5,
          }}
        >
          {error}
        </Alert>
      )}
    </Box>
  );
}

/* ─────────────────────────────────────────────────────────────────────
   Product Actions
   ───────────────────────────────────────────────────────────────────── */

interface ProductActionsProps {
  product: Product;
  variantId?: string | number;
  variantLabel?: string | undefined;
  quantity: number;
  priceOverride?: number;
  canPurchase: boolean;
  addDisabledReason?: string;
  onAfterAdd?: () => void;
}

export default function ProductActions({
  product,
  variantId,
  variantLabel,
  quantity,
  priceOverride,
  canPurchase,
  addDisabledReason,
  onAfterAdd,
}: ProductActionsProps) {
  const [feedback, setFeedback] =
    useState<{
      type: "success" | "error";
      message: string;
    } | null>(null);

  const handleAdded = () => {
    setFeedback({
      type: "success",
      message: `Added ${quantity} × ${product.title} to cart`,
    });

    onAfterAdd?.();
  };

  return (
    <Stack
      spacing={2}
      sx={{
        mt: 4,
      }}
      aria-label="Purchase actions"
    >
      {addDisabledReason &&
        !canPurchase && (
          <Stack
            direction="row"
            spacing={1}
            sx={{ alignItems: "center" }}
          >
            <ErrorOutlinedIcon
              aria-hidden
              sx={{ fontSize: 18, color: "warning.main" }}
            />
            <Typography
              variant="body2"
              sx={{ color: "warning.dark", fontWeight: 600 }}
            >
              {addDisabledReason}
            </Typography>
          </Stack>
        )}

      <Stack
        direction={{
          xs: "column",
          sm: "row",
        }}
        spacing={1.5}
      >
        <AddToCartButton
          product={product}
          variantId={variantId}
          variantLabel={variantLabel}
          quantity={quantity}
          priceOverride={
            priceOverride
          }
          disabled={!canPurchase}
          feedback={feedback}
          onAfterAdd={handleAdded}
        />

        <BuyNowButton
          product={product}
          variantId={variantId}
          variantLabel={variantLabel}
          quantity={quantity}
          priceOverride={
            priceOverride
          }
          disabled={!canPurchase}
        />
      </Stack>
    </Stack>
  );
}
"use client";

import Link from "next/link";
import Image, { type StaticImageData } from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";

import {
  Card,
  CardContent,
  Typography,
  Box,
  Chip,
  IconButton,
  Snackbar,
  Alert,
  Skeleton,
} from "@mui/material";

import StarIcon from "@mui/icons-material/Star";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import FavoriteIcon from "@mui/icons-material/Favorite";

import useWishlistStore from "@/store/wishlistStore";
import useAuthStore from "@/store/authStore";
import { useAuthHydrated } from "@/hooks/useAuthHydrated";
import { formatPrice } from "@/utils/formatPrice";
import { formatCount } from "@/utils/formatAmount";
import { normalizeProductImageUrl } from "@/utils/normalizeProductImage";
import AnimatedButton from "@/components/animations/AnimatedButton";

const UNIVERSAL_FALLBACK =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400' viewBox='0 0 400 400'%3E%3Crect width='400' height='400' fill='%23F3F1EC'/%3E%3Cpath d='M120 280l55-65 40 45 30-35 55 55H120z' fill='%23c8c3b8'/%3E%3Ccircle cx='255' cy='145' r='25' fill='%23c8c3b8'/%3E%3C/svg%3E";

interface ProductCardProps {
  id: number | string;
  slug: string;
  image: string;
  title: string;
  price: number | string;
  originalPrice?: number | string;
  offer: string;
  rating?: number;
  reviews?: number;
  brand?: string;
  bestseller?: boolean;
  newArrival?: boolean;
  outOfStock?: boolean;
  detailsLoading?: boolean;
}

export default function ProductCard({
  id,
  slug,
  image,
  title,
  price,
  originalPrice,
  offer,
  rating,
  reviews,
  brand = "HavLook",
  bestseller = false,
  newArrival = false,
  outOfStock = false,
  detailsLoading = false,
}: ProductCardProps) {
  const [failedImage, setFailedImage] = useState<string | null>(null);

  const normalizedImage = normalizeProductImageUrl(image);
  const [wishlistBusy, setWishlistBusy] = useState(false);
  const [notice, setNotice] = useState<{
    open: boolean;
    message: string;
    severity: "success" | "error";
  }>({ open: false, message: "", severity: "success" });

  // Derive the image from the current prop so a product change never
  // keeps the previous product's fallback state.
  const resolvedImage = failedImage === normalizedImage ? UNIVERSAL_FALLBACK : normalizedImage;

  const router = useRouter();

  const token = useAuthStore((state) => state.token);

  // Auth state is restored from localStorage AFTER first paint
  // (skipHydration + AuthClientBootstrap). Until then `token` is null
  // even for a logged-in user, so wait before judging authentication.
  const authReady = useAuthHydrated();

  const has = useWishlistStore((state) => state.has);
  const addToWishlistAction = useWishlistStore((state) => state.add);
  const removeFromWishlistAction = useWishlistStore(
    (state) => state.remove,
  );

  const isWishlisted = has(id);

  // The grid card has no variant selection, but the backend requires a
  // specific variant to add to the cart. Send the shopper to the product
  // page to choose options rather than firing an add that can't succeed.
  const handleAddToCart = () => {
    router.push(`/products/${slug}`);
  };

  const handleWishlistToggle = async () => {
    // Wait until persisted authentication state has hydrated.
    if (!authReady || wishlistBusy) return;

    if (!token) {
      router.push(`/login?reason=login-required&return=/wishlist`);
      return;
    }

    setWishlistBusy(true);

    try {
      const result = isWishlisted
        ? await removeFromWishlistAction(id)
        : await addToWishlistAction(id);

      if (!result.ok) {
        setNotice({
          open: true,
          message: result.message || "Wishlist update failed. Please try again.",
          severity: "error",
        });
        return;
      }

      setNotice({
        open: true,
        message: isWishlisted
          ? "Removed from your wishlist."
          : "Added to your wishlist.",
        severity: "success",
      });
    } catch {
      setNotice({
        open: true,
        message: "We couldn't update your wishlist. Please try again.",
        severity: "error",
      });
    } finally {
      setWishlistBusy(false);
    }
  };

  /**
   * next/image fires onError when the upstream file is missing
   * or returns a 4xx response.
   *
   * Swap to the universal placeholder so one broken product
   * image doesn't break the product grid.
   */
  const handleImageError = () => {
    if (normalizedImage !== UNIVERSAL_FALLBACK) {
      setFailedImage(normalizedImage);
    }
  };

  return (
    <Card
      elevation={0}
      sx={{
        borderRadius: { xs: 2.5, sm: 3 },
        overflow: "hidden",
        backgroundColor: "background.paper",
        transition: "transform .22s ease, box-shadow .22s ease, border-color .22s ease",
        border: "1px solid",
        borderColor: "divider",
        width: "100%",
        minWidth: 0,
        maxWidth: "100%",
        boxSizing: "border-box",
        height: "100%",
        display: "flex",
        flexDirection: "column",

        "&:hover": {
          transform: "translateY(-3px)",
          boxShadow: "0 12px 30px rgba(32, 32, 32, 0.10)",
          borderColor: "rgba(241, 90, 41, 0.28)",
        },
        "&:focus-within": {
          borderColor: "primary.main",
          boxShadow: "0 0 0 2px rgba(241, 90, 41, 0.12)",
        },

        "&:hover .product-card-image": {
          transform: "scale(1.06)",
        },
        "@media (prefers-reduced-motion: reduce)": {
          transition: "none",
          "&:hover": { transform: "none", boxShadow: "none" },
          "&:hover .product-card-image": { transform: "none" },
        },
      }}
    >
      <Box sx={{ position: "relative" }}>
        <Link
          href={`/products/${slug}`}
          prefetch={false}
          style={{
            textDecoration: "none",
            color: "inherit",
          }}
        >
          {/* Product photo stage */}
          <Box
            sx={{
              height: { xs: 174, sm: 214, md: 232 },
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              background: "linear-gradient(145deg, #faf8f4 0%, #f2eee8 100%)",
              overflow: "hidden",
            }}
          >
            <Box
              className="product-card-image"
              sx={{
                position: "relative",
                width: { xs: "88%", sm: 194, md: 204 },
                maxWidth: { xs: "100%", sm: 194, md: 204 },
                height: { xs: 154, sm: 176, md: 186 },
                maxHeight: { xs: 154, sm: 176, md: 186 },
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "transform .35s ease",
                "@media (prefers-reduced-motion: reduce)": {
                  transition: "none",
                },
              }}
            >
              <Image
                src={resolvedImage as string | StaticImageData}
                alt={title}
                fill
                sizes="(max-width: 600px) 100vw, (max-width: 1200px) 33vw, 25vw"
                style={{
                  objectFit: "contain",
                  maxWidth: "100%",
                  maxHeight: "100%",
                }}
                onError={handleImageError}
              />
            </Box>
          </Box>
        </Link>

        {/* Badges */}
        <Box
          sx={{
            position: "absolute",
            top: 10,
            left: 10,
            display: "flex",
            flexDirection: "column",
            gap: 0.5,
          }}
        >
          {outOfStock && (
            <Chip
              label="OUT OF STOCK"
              size="small"
              sx={{
                bgcolor: "grey.800",
                color: "#fff",
                fontWeight: 700,
                fontSize: "0.7rem",
                height: 22,
              }}
            />
          )}

          {bestseller && (
            <Chip
              label="Bestseller"
              size="small"
              sx={{
                bgcolor: "secondary.main",
                color: "secondary.contrastText",
                fontWeight: 700,
                fontSize: "0.75rem",
                height: 22,
              }}
            />
          )}

          {!bestseller && newArrival && (
            <Chip
              label="New"
              size="small"
              sx={{
                bgcolor: "primary.main",
                color: "primary.contrastText",
                fontWeight: 700,
                fontSize: "0.75rem",
                height: 22,
              }}
            />
          )}

          <Chip
            label={offer}
            size="small"
            sx={{
              bgcolor: "error.main",
              color: "#fff",
              fontWeight: 700,
              fontSize: "0.75rem",
              height: 22,
            }}
          />
        </Box>

        {/* Wishlist */}
        <IconButton
          onClick={() => void handleWishlistToggle()}
          disabled={!authReady || wishlistBusy}
          aria-label={
            isWishlisted
              ? "Remove from wishlist"
              : "Add to wishlist"
          }
          aria-pressed={isWishlisted}
          sx={{
            position: "absolute",
            top: 8,
            right: 8,
            bgcolor: "background.paper",
            border: "1px solid",
            borderColor: "divider",
            boxShadow: 1,
            width: 44,
            height: 44,
            "&.Mui-disabled": {
              opacity: 0.65,
            },

            "&:hover": {
              bgcolor: "error.light",
              borderColor: "error.main",
            },
          }}
        >
          {isWishlisted ? (
            <FavoriteIcon
              sx={{
                fontSize: 18,
                color: "error.main",
              }}
            />
          ) : (
            <FavoriteBorderIcon
              sx={{
                fontSize: 18,
                color: "text.primary",
              }}
            />
          )}
        </IconButton>
      </Box>

<CardContent
            sx={{
              pt: { xs: 1.25, sm: 2 },
              px: { xs: 1.25, sm: 2 },
              pb: { xs: 1.5, sm: 2 },
              flex: 1,
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: 1,
            }}
          >
        {/* Brand */}
        <Typography
          variant="caption"
          sx={{
            color: "text.secondary",
            textTransform: "uppercase",
            letterSpacing: "0.05em",
            fontWeight: 600,
          }}
        >
          {brand}
        </Typography>

        {/* Product title */}
        <Link
          href={`/products/${slug}`}
          prefetch={false}
          style={{
            textDecoration: "none",
            color: "inherit",
          }}
        >
          <Typography
            sx={{
              fontWeight: 650,
              mt: 0.5,
              minWidth: 0,
              minHeight: { xs: 36, sm: 44 },
              lineHeight: 1.4,
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
              overflowWrap: "anywhere",
              wordBreak: "normal",
            }}
          >
            {title}
          </Typography>
        </Link>

        {/* Rating - only show when rating is available */}
        {rating !== undefined && rating > 0 && (
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 0.75,
              my: { xs: 0.5, sm: 1 },
            }}
          >
            <Box
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 0.25,
                bgcolor: "success.light",
                color: "success.main",
                borderRadius: 1,
                px: 0.6,
                py: 0.1,
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  fontWeight: 700,
                  lineHeight: 1.6,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {rating.toFixed(1)}
              </Typography>

              <StarIcon sx={{ fontSize: 12 }} />
            </Box>

            <Typography
              variant="caption"
              color="text.secondary"
            >
              ({formatCount(reviews ?? 0)})
            </Typography>
          </Box>
        )}

        {/* Price */}
        <Box
          sx={{
            display: "flex",
            alignItems: "baseline",
            gap: { xs: 0.75, sm: 1 },
            mb: { xs: 0.75, sm: 1.5 },
            flexWrap: "wrap",
            rowGap: 0.25,
          }}
        >
          {detailsLoading ? (
            <Skeleton
              variant="text"
              width={88}
              height={30}
              aria-label="Loading product price"
            />
          ) : (
            <Typography
              sx={{
                fontSize: { xs: "1.0625rem", sm: "1.1875rem" },
                fontWeight: 800,
                color: "text.primary",
                letterSpacing: "-0.01em",
                fontVariantNumeric: "tabular-nums",
                lineHeight: 1.2,
              }}
            >
              {Number(price) > 0 ? formatPrice(Number(price)) : "Price unavailable"}
            </Typography>
          )}

          {originalPrice !== undefined &&
            Number(originalPrice) > Number(price) && (
              <Typography
                variant="body2"
                sx={{
                  textDecoration: "line-through",
                  color: "text.secondary",
                  fontVariantNumeric: "tabular-nums",
                  whiteSpace: "nowrap",
                }}
              >
                {formatPrice(Number(originalPrice))}
              </Typography>
            )}
        </Box>

        {/* Add to cart */}
        <AnimatedButton
          effect="press"
          fullWidth
          variant="contained"
          size="small"
          disableElevation
          disabled={outOfStock || (!detailsLoading && !(Number(price) > 0))}
          sx={{
            mt: "auto",
            py: { xs: 1, sm: 1 },
            minHeight: 48,
            fontWeight: 700,
            borderRadius: 2,
          }}
          onClick={handleAddToCart}
        >
          {outOfStock
            ? "Out of stock"
            : !detailsLoading && !(Number(price) > 0)
              ? "Price unavailable"
              : "Add to Cart"}
        </AnimatedButton>
      </CardContent>
    <Snackbar
      open={notice.open}
      autoHideDuration={3500}
      onClose={() => setNotice((current) => ({ ...current, open: false }))}
      anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
    >
      <Alert
        severity={notice.severity}
        variant="filled"
        onClose={() => setNotice((current) => ({ ...current, open: false }))}
        role="status"
        sx={{ width: "100%" }}
      >
        {notice.message}
      </Alert>
    </Snackbar>
    </Card>
  );
}

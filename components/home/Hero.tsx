"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Box, Typography, Stack } from "@mui/material";
import AnimatedButton from "@/components/animations/AnimatedButton";
import { formatPrice } from "@/utils/formatPrice";
import { getProductImage, PRODUCT_PLACEHOLDER } from "@/utils/productImages";
import type { Product } from "@/types/product";

interface Props {
  product: Product;
}

export default function Hero({ product }: Props) {
  const title = product.title?.trim() || "Discover something you'll love";
  const description =
    product.description?.trim() ||
    "Explore this product and discover more from our collection.";

  const offerPrice = formatPrice(product.price);
  const originalPrice = formatPrice(product.originalPrice ?? product.price);
  const discountPct = product.discount
    ? Math.round(
        (((product.originalPrice ?? product.price) - product.price) /
          (product.originalPrice ?? product.price)) *
          100,
      )
    : 0;

  const image = getProductImage(product);
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const resolvedImage = failedImage === image ? PRODUCT_PLACEHOLDER : image;

  return (
    <Box
      component="section"
      aria-label="Featured offer"
      sx={{
        width: "calc(100% - 24px)",
        maxWidth: 1440,
        mx: "auto",
        mt: { xs: 1.5, sm: 2.5, md: 3 },
        color: "text.primary",
        borderRadius: { xs: 3, md: 4 },
        overflow: "hidden",
        border: "1px solid",
        borderColor: "divider",
        background:
          "linear-gradient(115deg, #fffaf4 0%, #fff 54%, #f7eee5 100%)",
        boxShadow: { xs: 1, md: 2 },
      }}
    >
      <Box
        sx={{
          maxWidth: 1400,
          mx: "auto",
          px: { xs: 2, sm: 3.5, md: 6 },
          py: { xs: 3, sm: 4, md: 6 },
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) minmax(0, 0.92fr)" },
          alignItems: "center",
          gap: { xs: 3, md: 6 },
        }}
      >
        <Stack
          spacing={{ xs: 1.5, md: 2 }}
          sx={{
            minWidth: 0,
            textAlign: { xs: "center", md: "left" },
            alignItems: { xs: "center", md: "flex-start" },
          }}
        >
          <Box
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 1,
              px: 1.4,
              py: 0.65,
              borderRadius: 99,
              bgcolor: "rgba(241, 90, 41, 0.09)",
              color: "primary.dark",
              fontSize: "0.72rem",
              fontWeight: 800,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
            }}
          >
            <Box
              aria-hidden
              sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: "primary.main" }}
            />
            Handpicked for you
          </Box>

          <Typography
            variant="h1"
            component="h1"
            sx={{
              width: "100%",
              maxWidth: 620,
              fontWeight: 800,
              fontSize: { xs: "1.7rem", sm: "2.25rem", md: "3.25rem" },
              lineHeight: { xs: 1.16, md: 1.08 },
              letterSpacing: "-0.045em",
              color: "#211b17",
              display: "-webkit-box",
              WebkitBoxOrient: "vertical",
              WebkitLineClamp: { xs: 3, md: 3 },
              overflow: "hidden",
              overflowWrap: "anywhere",
              wordBreak: "normal",
            }}
          >
            {title}
          </Typography>

          <Typography
            sx={{
              width: "100%",
              maxWidth: 470,
              fontSize: { xs: "0.9rem", md: "1.02rem" },
              lineHeight: 1.75,
              color: "text.secondary",
            }}
          >
            {description}
          </Typography>

          <Stack
            direction="row"
            spacing={1.5}
            sx={{
              width: "100%",
              alignItems: "center",
              pt: 0.5,
              flexWrap: "wrap",
              rowGap: 1.25,
              justifyContent: { xs: "center", md: "flex-start" },
            }}
          >
            {discountPct > 0 && (
              <Box
                sx={{
                  px: 1.25,
                  py: 0.55,
                  borderRadius: 1.5,
                  bgcolor: "rgba(241, 90, 41, 0.1)",
                  color: "primary.dark",
                  fontWeight: 800,
                  fontSize: "0.78rem",
                }}
              >
                {discountPct}% OFF
              </Box>
            )}

            <Typography
              sx={{
                fontWeight: 800,
                fontSize: { xs: "1.65rem", md: "2rem" },
                letterSpacing: "-0.04em",
                color: "primary.dark",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {offerPrice}
            </Typography>

            {product.originalPrice && product.originalPrice > product.price && (
              <Typography
                sx={{
                  color: "text.secondary",
                  textDecoration: "line-through",
                  fontSize: "0.95rem",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {originalPrice}
              </Typography>
            )}

            <AnimatedButton
              effect="magnetic"
              component={Link}
              href={`/products/${product.slug}`}
              variant="contained"
              size="large"
              disableElevation
              sx={{
                minHeight: 48,
                px: 3.5,
                borderRadius: 2.5,
                fontWeight: 800,
                textTransform: "none",
                boxShadow: "0 8px 20px rgba(241, 90, 41, 0.2)",
                transition: "transform 180ms ease, box-shadow 180ms ease",
                "&:hover": {
                  transform: "translateY(-2px)",
                  boxShadow: "0 10px 24px rgba(241, 90, 41, 0.28)",
                },
                "@media (prefers-reduced-motion: reduce)": {
                  transition: "none",
                  "&:hover": { transform: "none" },
                },
              }}
            >
              Shop now
            </AnimatedButton>
          </Stack>
        </Stack>

        <Box
          sx={{
            position: "relative",
            minWidth: 0,
            height: { xs: 220, sm: 280, md: 360 },
            borderRadius: 3,
            overflow: "hidden",
            border: "1px solid rgba(241, 90, 41, 0.10)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.8)",
            background:
              "radial-gradient(circle at 50% 45%, #ffffff 0%, #fff7ef 48%, #f3e7dc 100%)",
            "&::before": {
              content: '""',
              position: "absolute",
              width: { xs: 180, md: 260 },
              height: { xs: 180, md: 260 },
              borderRadius: "50%",
              border: "1px solid rgba(241, 90, 41, 0.14)",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
            },
            "&::after": {
              content: '""',
              position: "absolute",
              width: { xs: 140, md: 210 },
              height: { xs: 140, md: 210 },
              borderRadius: "50%",
              border: "1px solid rgba(241, 90, 41, 0.1)",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
            },
          }}
        >
          <Image
            src={resolvedImage}
            alt={title}
            fill
            priority
            sizes="(max-width: 900px) 100vw, 600px"
            style={{ objectFit: "contain", padding: "24px", zIndex: 1 }}
            onError={() => {
              if (image !== PRODUCT_PLACEHOLDER) setFailedImage(image);
            }}
          />
        </Box>
      </Box>
    </Box>
  );
}
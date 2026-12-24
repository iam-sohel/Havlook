"use client";

import { Box } from "@mui/material";
import ProductCard from "./ProductCard";
import type { Product } from "@/types/product";

interface Props {
  products: Product[];
}

export default function ProductCarousel({ products }: Props) {
  return (
    <Box
      component="ul"
      aria-label="Products"
      sx={{
        listStyle: "none",
        m: 0,
        p: 0,
        width: "100%",
        maxWidth: "100%",
        minWidth: 0,
        display: "flex",
        alignItems: "stretch",
        gap: { xs: 1.25, sm: 1.75, md: 2.25 },
        overflowX: "auto",
        overflowY: "hidden",
        pb: { xs: 1, sm: 1.5 },
        scrollSnapType: "x mandatory",
        scrollPaddingInline: { xs: 1, sm: 2 },
        overscrollBehaviorX: "contain",
        WebkitOverflowScrolling: "touch",
        scrollbarWidth: "thin",
        scrollbarColor: "rgba(120, 110, 100, 0.3) transparent",
        "&::-webkit-scrollbar": { height: 5 },
        "&::-webkit-scrollbar-track": { background: "transparent" },
        "&::-webkit-scrollbar-thumb": {
          backgroundColor: "rgba(120, 110, 100, 0.25)",
          borderRadius: 99,
        },
        "&:hover::-webkit-scrollbar-thumb": {
          backgroundColor: "rgba(120, 110, 100, 0.45)",
        },
      }}
    >
      {products.map((product) => (
        <Box
          component="li"
          key={product.id}
          sx={{
            flex: {
              xs: "0 0 min(178px, 72vw)",
              sm: "0 0 224px",
              md: "0 0 248px",
              lg: "0 0 260px",
            },
            width: {
              xs: "min(178px, 72vw)",
              sm: 224,
              md: 248,
              lg: 260,
            },
            minWidth: 0,
            maxWidth: "100%",
            display: "flex",
            scrollSnapAlign: "start",
          }}
        >
          <ProductCard
            id={product.id}
            slug={product.slug}
            image={product.image}
            title={product.title}
            price={product.price}
            originalPrice={product.originalPrice}
            offer={
              product.discount && product.discount > 0
                ? `${product.discount}% OFF`
                : "Best Price"
            }
            rating={product.rating}
            brand={product.brand}
            bestseller={product.bestseller}
            newArrival={product.newArrival}
            outOfStock={
              product.stockStatus === "OUT_OF_STOCK" ||
              (!!product.variants?.length &&
                product.variants.every(
                  (variant) =>
                    variant.available !== true ||
                    variant.stockStatus === "OUT_OF_STOCK",
                ))
            }
          />
        </Box>
      ))}
    </Box>
  );
}

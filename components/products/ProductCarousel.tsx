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
        gap: { xs: 1.5, sm: 2, md: 2.5 },
        overflowX: "auto",
        overflowY: "hidden",
        pb: { xs: 1.25, sm: 2 },
        scrollSnapType: "x proximity",
        overscrollBehaviorX: "contain",
        WebkitOverflowScrolling: "touch",
        "&::-webkit-scrollbar": { display: "none" },
        scrollbarWidth: "none",
      }}
    >
      {products.map((product) => (
        <Box
          component="li"
          key={product.id}
          sx={{
            flex: {
              xs: "0 0 205px",
              sm: "0 0 240px",
              md: "0 0 260px",
              lg: "0 0 272px",
            },
            width: {
              xs: 205,
              sm: 240,
              md: 260,
              lg: 272,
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
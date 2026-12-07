import Link from "next/link";
import { redirect } from "next/navigation";

import {
  Alert,
  Box,
  Button,
  Grid,
  Pagination,
  PaginationItem,
  Typography,
} from "@mui/material";

import ProductCard from "./ProductCard";
import { listProducts } from "@/services/productService";
import { getProductImage } from "@/utils/productImages";
import type { Product } from "@/types/product";

/**
 * HAVLOOK — ProductGrid (Server Component).
 *
 * Renders one bounded, server-paginated catalogue page. The grid deliberately
 * goes through the service layer so API details stay outside the UI.
 *
 * Data flow:
 *   1. `listProducts()` requests one Spring Boot catalogue page.
 *   2. The endpoint already returns detailed product DTOs, including
 *      images, variants, pricing and ratings. Re-fetching every product
 *      by ID would duplicate backend work without adding data.
 *   3. If the backend is unreachable, the grid renders a clean
 *      unavailable state with a retry action — there is no mock fallback.
 *
 * The product card visual design is preserved.
 */
type ProductGridProps = {
  /** Zero-based backend page index. */
  page?: number;
  pageSize?: number;
};

export default async function ProductGrid({
  page = 0,
  pageSize = 24,
}: ProductGridProps) {
  const list = await listProducts({ page, size: pageSize });

  if (list.source === "error") {
    return (
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Alert severity="warning" sx={{ mb: 2 }}>
          Products are temporarily unavailable. Please try again in a moment.
        </Alert>
        <Button
          href="/products"
          variant="outlined"
          sx={{ borderRadius: 2, fontWeight: 600 }}
        >
          Try again
        </Button>
      </Box>
    );
  }

  const products: Product[] = list.products;

  // Keep invalid deep links useful by redirecting to the final available page.
  if (list.page.totalPages > 0 && page >= list.page.totalPages) {
    redirect(
      list.page.totalPages === 1
        ? "/products"
        : `/products?page=${list.page.totalPages}`,
    );
  }

  const firstItem =
    products.length === 0
      ? 0
      : list.page.number * list.page.size + 1;
  const lastItem =
    list.page.number * list.page.size + products.length;
  const hasTotalElements = list.page.totalElements >= 0;

  return (
    <Box sx={{ p: { xs: 1.5, sm: 2, md: 3 } }}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 2.5,
          gap: 2,
          flexWrap: "wrap",
        }}
      >
        <Typography variant="body2" color="text.secondary" aria-live="polite">
          {products.length === 0
            ? "No products are currently available."
            : hasTotalElements
              ? `Showing ${firstItem}–${Math.min(lastItem, list.page.totalElements)} of ${list.page.totalElements} products`
              : `Showing ${firstItem}–${lastItem} products`}
        </Typography>
      </Box>

      <Grid container spacing={3}>
      {products.map((product) => {
        const image = getProductImage(product);
        const offer =
          product.discount && product.discount > 0
            ? `${product.discount}% OFF`
            : "Best Price";

        return (
          <Grid
            key={product.id}
            size={{
              xs: 6,
              sm: 6,
              md: 4,
              lg: 3,
            }}
          >
            <ProductCard
              id={product.id}
              slug={product.slug}
              image={image}
              title={product.title}
              price={product.price}
              originalPrice={product.originalPrice}
              offer={offer}
              rating={product.rating}
              brand={product.brand}
              bestseller={product.bestseller}
              newArrival={product.newArrival}
            />
          </Grid>
        );
      })}
      </Grid>

      {list.page.totalPages > 1 && (
        <Box
          component="nav"
          aria-label="Product catalogue pagination"
          sx={{ display: "flex", justifyContent: "center", pt: 4 }}
        >
          <Pagination
            count={list.page.totalPages}
            page={list.page.number + 1}
            color="primary"
            shape="rounded"
            showFirstButton
            showLastButton
            renderItem={(item) => {
              if (item.page == null) {
                return <PaginationItem {...item} />;
              }

              return (
                <PaginationItem
                  {...item}
                  component={Link}
                  href={
                    item.page === 1
                      ? "/products"
                      : `/products?page=${item.page}`
                  }
                />
              );
            }}
          />
        </Box>
      )}
    </Box>
  );
}

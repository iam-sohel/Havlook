import Link from "next/link";
import { redirect } from "next/navigation";

import {
  Alert,
  Box,
  Button,
  Grid,
  Pagination,
  PaginationItem,
  Stack,
  Typography,
} from "@mui/material";

import ProductCard from "./ProductCard";
import { listProducts } from "@/services/productService";
import { getProductImage } from "@/utils/productImages";

const PRODUCTS_PER_PAGE = 24;

type ProductGridProps = {
  page: number;
};

/**
 * Server-rendered, backend-paginated product catalogue.
 *
 * Only one bounded page is fetched per request. The backend returns the
 * authoritative page count and total product count; the storefront never
 * downloads the entire catalogue into a Worker or browser.
 */
export default async function ProductGrid({ page }: ProductGridProps) {
  const requestedPage =
    Number.isSafeInteger(page) && page > 0 ? page : 1;

  const list = await listProducts({
    page: requestedPage - 1,
    size: PRODUCTS_PER_PAGE,
  });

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

  const { products, page: pagination } = list;

  if (requestedPage > Math.max(pagination.totalPages, 1)) {
    redirect(
      pagination.totalPages > 1
        ? `/products?page=${pagination.totalPages}`
        : "/products",
    );
  }

  const firstResult =
    products.length > 0
      ? pagination.number * pagination.size + 1
      : 0;
  const lastResult =
    products.length > 0
      ? firstResult + products.length - 1
      : 0;

  return (
    <Box sx={{ px: { xs: 2, md: 3 }, pb: { xs: 2.5, md: 3 } }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 1,
          mb: 2,
        }}
      >
        <Typography
          variant="body2"
          color="text.secondary"
          aria-live="polite"
        >
          {pagination.totalElements > 0
            ? `Showing ${firstResult.toLocaleString("en-IN")}–${lastResult.toLocaleString("en-IN")} of ${pagination.totalElements.toLocaleString("en-IN")} products`
            : "No products are available right now."}
        </Typography>
      </Box>

      {products.length === 0 ? (
        <Alert severity="info">No products were found on this page.</Alert>
      ) : (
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
      )}

      {pagination.totalPages > 1 && (
        <Stack
          alignItems="center"
          sx={{ mt: { xs: 3, md: 4 } }}
        >
          <Pagination
            count={pagination.totalPages}
            page={requestedPage}
            color="primary"
            shape="rounded"
            siblingCount={1}
            boundaryCount={1}
            aria-label="Product catalogue pagination"
            renderItem={(item) => {
              const targetPage = item.page ?? 1;
              const href =
                targetPage === 1
                  ? "/products"
                  : `/products?page=${targetPage}`;

              return (
                <PaginationItem
                  {...item}
                  component={Link}
                  href={href}
                />
              );
            }}
          />
        </Stack>
      )}
    </Box>
  );
}

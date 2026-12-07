import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Box, Grid, Paper, Skeleton, Stack } from "@mui/material";

import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import ProductDetailsClient from "@/components/products/ProductDetailsClient";
import RelatedProducts from "@/components/products/RelatedProducts";

import {
  getProductBySlug,
  listProducts,
  getProductDetailsById,
  type Product,
} from "@/services/productService";

/**
 * HAVLOOK — Product details page (Server Component)
 *
 * Route: /products/[slug]
 *
 * Data flow:
 *   1. Resolve the slug against the live catalogue endpoint.
 *   2. If the backend returns 404, `notFound()` triggers the segment-level
 *      404 page. Non-404 failures throw to the error boundary so outages are
 *      never disguised as missing products.
 *   3. Related products stream inside an independent Suspense boundary so
 *      they never block the primary product details view.
 */
type PageProps = {
  params: Promise<{ slug: string }>;
};

function matchesSameCategory(candidate: Product, current: Product): boolean {
  if (String(candidate.id) === String(current.id)) return false;

  if (
    candidate.category &&
    current.category &&
    candidate.category.trim().toLowerCase() === current.category.trim().toLowerCase()
  ) {
    return true;
  }

  if (
    candidate.categoryId !== undefined &&
    current.categoryId !== undefined &&
    String(candidate.categoryId) === String(current.categoryId)
  ) {
    return true;
  }

  return false;
}

async function RelatedProductsSection({ product }: { product: Product }) {
  let related: Product[] = [];

  try {
    const catalogue = await listProducts({ size: 20 });
    const relatedSource =
      catalogue.source === "error" ? [] : catalogue.products;

    related = relatedSource
      .filter((candidate) => matchesSameCategory(candidate, product))
      .sort((a, b) => Number(b.rating ?? 0) - Number(a.rating ?? 0))
      .slice(0, 4);
  } catch {
    related = [];
  }

  return <RelatedProducts related={related} />;
}

function RelatedProductsSkeleton() {
  return (
    <Box sx={{ mt: { xs: 4, md: 6 } }} aria-label="Loading related products">
      <Stack direction="row" spacing={2} sx={{ alignItems: "center", mb: 3 }}>
        <Skeleton variant="text" width={200} height={32} />
        <Box sx={{ flex: 1, height: 1, bgcolor: "divider" }} />
      </Stack>
      <Grid container spacing={3}>
        {Array.from({ length: 4 }, (_, index) => (
          <Grid key={index} size={{ xs: 12, sm: 6, md: 3 }}>
            <Paper
              elevation={0}
              sx={{
                border: "1px solid",
                borderColor: "divider",
                borderRadius: 3,
                overflow: "hidden",
              }}
            >
              <Skeleton variant="rectangular" height={200} />
              <Box sx={{ p: 2 }}>
                <Skeleton variant="text" width="40%" height={16} />
                <Skeleton variant="text" width="90%" height={24} />
                <Skeleton variant="text" width="50%" height={20} />
              </Box>
            </Paper>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}

export default async function ProductDetailsPage(props: PageProps) {
  const { slug } = await props.params;

  const lookup = await getProductBySlug(slug);

  if (!lookup.ok) {
    if (lookup.status === 404) {
      notFound();
    }
    throw new Error("We couldn't load this product right now. Please try again.");
  }

  const product = lookup.data;

  return (
    <>
      <Header />

      <ProductDetailsClient
        product={product}
        relatedSection={
          <Suspense fallback={<RelatedProductsSkeleton />}>
            <RelatedProductsSection product={product} />
          </Suspense>
        }
      />

      <Footer />
    </>
  );
}

/**
 * `getProductDetailsById` is re-exported here so other server modules
 * (e.g. route segment config) can import it without a separate deep
 * import path. Not used by the page above, but kept available for
 * future server-rendered pre-rendering of the details payload.
 */
export { getProductDetailsById };

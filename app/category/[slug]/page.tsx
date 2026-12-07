import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";

import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import ClientProductGrid from "@/components/products/ClientProductGrid";

import {
  Alert,
  Box,
  Breadcrumbs,
  Button,
  Container,
  Grid,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";

import categories from "@/data/categories";

import { listCategories } from "@/services/catalogService";

import {
  getProductsByCategory,
  enrichProductListWithDetails,
  type Product,
} from "@/services/productService";

type PageProps = {
  params: Promise<{ slug: string }>;
};

/**
 * Maps storefront navigation categories to real backend category names.
 */
const BACKEND_CATEGORY_NAMES: Record<string, string[]> = {
  mobiles: ["electronics"],
  fashion: [
    "fashion",
    "men's clothing",
    "men's shoes",
    "women's clothing",
    "women's shoes",
    "kids' fashion",
  ],
  electronics: ["electronics", "tv, audio & cameras"],
  appliances: ["appliances"],
  "home-kitchen": ["home & kitchen", "home, kitchen, pets"],
  beauty: ["beauty & health", "beauty & personal care"],
  grocery: ["grocery & gourmet foods"],
  books: ["books"],
  sports: ["sports & fitness"],
  furniture: ["furniture"],
  toys: ["toys & baby products"],
  automotive: ["car & motorbike"],
};

function normalizeName(value: string): string {
  return value.trim().toLocaleLowerCase("en-IN");
}

function EmptyProducts() {
  return (
    <Box sx={{ textAlign: "center", py: 6 }}>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 2 }}>
        No Products Found
      </Typography>

      <Typography color="text.secondary">
        There are no products in this category at the moment.
      </Typography>
    </Box>
  );
}

function CategoryUnavailable({ title }: { title: string }) {
  return (
    <Box sx={{ py: 3 }}>
      <Alert severity="warning" sx={{ mb: 3 }}>
        {title} products are temporarily unavailable. Please try again in a moment.
      </Alert>
      <Button
        href="/products"
        variant="outlined"
        sx={{ borderRadius: 2, fontWeight: 600 }}
      >
        Browse all products
      </Button>
    </Box>
  );
}

function CategoryProductsSkeleton() {
  return (
    <Grid container spacing={3} aria-label="Loading category products">
      {Array.from({ length: 8 }, (_, index) => (
        <Grid key={index} size={{ xs: 6, sm: 6, md: 4, lg: 3 }}>
          <Stack
            spacing={1.5}
            sx={{
              border: "1px solid",
              borderColor: "divider",
              borderRadius: 3,
              overflow: "hidden",
            }}
          >
            <Skeleton variant="rectangular" height={200} animation="wave" />
            <Box sx={{ p: 2 }}>
              <Skeleton variant="text" width="40%" height={16} />
              <Skeleton variant="text" width="90%" height={24} />
              <Skeleton variant="text" width="60%" height={20} />
              <Skeleton variant="rounded" height={40} sx={{ mt: 1.5 }} />
            </Box>
          </Stack>
        </Grid>
      ))}
    </Grid>
  );
}

async function CategoryProductsContent({
  slug,
  title,
}: {
  slug: string;
  title: string;
}) {
  // Resolve the storefront category to actual backend category IDs.
  const categoryResult = await listCategories();

  if (!categoryResult.ok) {
    return <CategoryUnavailable title={title} />;
  }

  const allowedNames = new Set(
    (
      BACKEND_CATEGORY_NAMES[slug] ??
      [title]
    ).map(normalizeName),
  );

  const backendCategories = categoryResult.data.filter(
    (item) =>
      allowedNames.has(normalizeName(item.name)) &&
      item.status?.toUpperCase() !== "INACTIVE",
  );

  // Load up to 12 products per matching backend category (matching the 12-item page cap)
  // to keep Worker payload and CPU overhead bounded.
  const categoryResults = await Promise.all(
    backendCategories.map((item) =>
      getProductsByCategory(item.id, { page: 0, size: 12 }),
    ),
  );

  const productsById = new Map<string, Product>();
  let hadRequestError = false;

  for (const result of categoryResults) {
    if (!result.ok) {
      hadRequestError = true;
      continue;
    }

    for (const product of result.data) {
      productsById.set(String(product.id), product);
    }
  }

  const productSummaries = Array.from(productsById.values());

  if (
    backendCategories.length > 0 &&
    productSummaries.length === 0 &&
    hadRequestError
  ) {
    return <CategoryUnavailable title={title} />;
  }

  // Limit detail requests to avoid overwhelming the backend or Worker subrequest limits.
  const enrichedProducts = await enrichProductListWithDetails(
    productSummaries.slice(0, 12),
    { concurrency: 6 },
  );

  return enrichedProducts.length > 0 ? (
    <ClientProductGrid products={enrichedProducts} />
  ) : (
    <EmptyProducts />
  );
}

export default async function CategoryPage(props: PageProps) {
  const { slug } = await props.params;

  const storefrontCategory = categories.find(
    (item) => item.slug === slug,
  );

  if (!storefrontCategory) {
    notFound();
  }

  return (
    <>
      <Header />

      <Container maxWidth="xl" sx={{ py: 6 }}>
        <Breadcrumbs
          separator="/"
          aria-label="Breadcrumb"
          sx={{ mb: 2.5, display: "flex", alignItems: "center", flexWrap: "wrap", gap: 0.5 }}
        >
          <Link
            href="/"
            style={{
              fontSize: "0.8125rem",
              fontWeight: 500,
              color: "inherit",
              textDecoration: "none",
            }}
          >
            Home
          </Link>
          <Link
            href="/products"
            style={{
              fontSize: "0.8125rem",
              fontWeight: 500,
              color: "inherit",
              textDecoration: "none",
            }}
          >
            Products
          </Link>
          <Typography
            sx={{
              fontSize: "0.8125rem",
              fontWeight: 600,
              color: "text.primary",
            }}
          >
            {storefrontCategory.title}
          </Typography>
        </Breadcrumbs>

        <Box sx={{ mb: 4 }}>
          <Typography component="h1" variant="h4" sx={{ fontWeight: 700 }}>
            {storefrontCategory.title}
          </Typography>

          <Typography color="text.secondary" sx={{ mt: 1 }}>
            Browse all products in {storefrontCategory.title}.
          </Typography>
        </Box>

        <Suspense fallback={<CategoryProductsSkeleton />}>
          <CategoryProductsContent
            slug={slug}
            title={storefrontCategory.title}
          />
        </Suspense>
      </Container>

      <Footer />
    </>
  );
}
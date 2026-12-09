import { Suspense } from "react";
import { Box, Button, Typography, Container, Skeleton } from "@mui/material";

import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import CategoryBar from "@/components/home/CategoryBar";
import Hero from "@/components/home/Hero";
import DealsSection from "@/components/home/DealsSection";
import ElectronicsSection from "@/components/home/ElectronicsSection";
import FashionSection from "@/components/home/FashionSection";
import Newsletter from "@/components/home/Newsletter";

import { getHomepageData } from "@/services/homepageService";
import type { Product } from "@/types/product";

/**
 * Loads the curated homepage response below the streaming page shell.
 * The API owns homepage product selection; the frontend only maps the
 * returned groups into the existing presentation components.
 */
async function HomepageCatalogueSections() {
  const result = await getHomepageData();

  if (!result.ok) {
    return (
      <Container maxWidth="xl" sx={{ py: 6 }}>
        <Typography variant="h5" component="h1" sx={{ fontWeight: 700, mb: 2 }}>
          Products are temporarily unavailable
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          {result.message || "We could not load homepage products. Please try again in a moment."}
        </Typography>
        <Button
          href="/products"
          variant="outlined"
          sx={{ borderRadius: 2, fontWeight: 600 }}
        >
          Browse products
        </Button>
      </Container>
    );
  }

  const { hero, mobiles, laptops, fashion } = result.data;
  const electronicsProducts: Product[] = [...mobiles, ...laptops];

  // Deals are derived only from real API prices; no products or discounts
  // are invented. FeaturedProducts is omitted because this endpoint does not
  // expose a featured flag or a separate featured-products collection.
  const dealProducts = [...mobiles, ...laptops, ...fashion]
    .filter(
      (product) =>
        typeof product.originalPrice === "number" &&
        product.originalPrice > product.price &&
        product.discount !== undefined &&
        product.discount > 0 &&
        product.discount <= 100,
    )
    .slice(0, 8);

  return (
    <>
      <Hero product={hero} />
      <DealsSection products={dealProducts} />
      <ElectronicsSection products={electronicsProducts} />
      <FashionSection products={fashion} />
    </>
  );
}

function HomepageCatalogueFallback() {
  return (
    <Box
      role="status"
      aria-label="Loading homepage products"
      sx={{
        px: { xs: 2, sm: 3, md: 5 },
        pt: { xs: 2, md: 3 },
        minHeight: { xs: 760, md: 680 },
      }}
    >
      <Skeleton
        variant="rounded"
        height={260}
        sx={{ borderRadius: 3, mb: 3 }}
      />
      <Skeleton variant="text" width="36%" height={38} sx={{ mb: 1 }} />
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gap: 2,
        }}
      >
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton
            key={index}
            variant="rounded"
            sx={{
              borderRadius: 2,
              height: { xs: 190, sm: 220, md: 250 },
            }}
          />
        ))}
      </Box>
    </Box>
  );
}

/**
 * HAVLOOK — Home page (Server Component).
 *
 * The shell streams immediately; only homepage API data waits inside
 * the Suspense boundary.
 */
export default function HomePage() {
  return (
    <>
      <Header />
      <Box
        component="main"
        sx={{
          bgcolor: "background.default",
          pb: { xs: 2, sm: 3 },
          width: "100%",
          maxWidth: "100%",
          overflowX: "hidden",
        }}
      >
        <Box
          sx={{
            pt: { xs: 1, sm: 1.5 },
            width: "100%",
            maxWidth: "100%",
          }}
        >
          <CategoryBar />
        </Box>

        <Suspense fallback={<HomepageCatalogueFallback />}>
          <HomepageCatalogueSections />
        </Suspense>

        <Newsletter />
      </Box>
      <Footer />
    </>
  );
}

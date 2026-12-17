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
 * Keep the API as the source of homepage product selection. The frontend
 * only removes repeated IDs within presentation groups and avoids showing
 * the hero item a second time in the product rails.
 */
function withoutHeroProduct(products: Product[], heroId: Product["id"]): Product[] {
  const seen = new Set<string>([String(heroId)]);
  return products.filter((product) => {
    const id = String(product.id);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

function uniqueProducts(products: Product[]): Product[] {
  const seen = new Set<string>();
  return products.filter((product) => {
    const id = String(product.id);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/**
 * Loads the curated homepage response below the streaming page shell.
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
  const homepageMobiles = withoutHeroProduct(mobiles, hero.id);
  const homepageLaptops = withoutHeroProduct(laptops, hero.id);
  const homepageFashion = withoutHeroProduct(fashion, hero.id);
  // Build one unique API-sourced candidate list, then keep each product
  // in only one homepage rail so Top Deals and Electronics do not repeat.
  const allCandidates = uniqueProducts([
    ...homepageMobiles,
    ...homepageLaptops,
    ...homepageFashion,
  ]);

  const dealProducts = allCandidates
    .filter(
      (product) =>
        typeof product.originalPrice === "number" &&
        product.originalPrice > product.price &&
        product.discount !== undefined &&
        product.discount > 0 &&
        product.discount <= 100,
    )
    .slice(0, 8);

  const dealIds = new Set(dealProducts.map((product) => String(product.id)));
  const electronicsProducts = uniqueProducts([
    ...homepageMobiles,
    ...homepageLaptops,
  ]).filter((product) => !dealIds.has(String(product.id)));

  const electronicsIds = new Set(
    electronicsProducts.map((product) => String(product.id)),
  );
  const fashionProducts = uniqueProducts(homepageFashion).filter(
    (product) =>
      !dealIds.has(String(product.id)) &&
      !electronicsIds.has(String(product.id)),
  );

  return (
    <>
      <Hero product={hero} />
      <DealsSection products={dealProducts} />
      <ElectronicsSection products={electronicsProducts} />
      <FashionSection products={fashionProducts} />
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

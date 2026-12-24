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
        width: "calc(100% - 24px)",
        maxWidth: 1440,
        mx: "auto",
        pt: { xs: 2, md: 3 },
        pb: 2,
      }}
    >
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "1.05fr 0.95fr" },
          alignItems: "center",
          gap: { xs: 2, md: 4 },
          p: { xs: 2, sm: 3, md: 5 },
          mb: { xs: 2, md: 3 },
          border: "1px solid",
          borderColor: "divider",
          borderRadius: { xs: 2.5, sm: 3.5 },
          bgcolor: "background.paper",
        }}
      >
        <Box>
          <Skeleton variant="rounded" width={132} height={26} sx={{ mb: 2 }} />
          <Skeleton variant="text" width="92%" height={48} />
          <Skeleton variant="text" width="76%" height={48} sx={{ mb: 1 }} />
          <Skeleton variant="text" width="88%" height={24} />
          <Skeleton variant="text" width="68%" height={24} sx={{ mb: 2 }} />
          <Skeleton variant="rounded" width={132} height={46} />
        </Box>
        <Skeleton
          variant="rounded"
          sx={{
            width: "100%",
            height: { xs: 190, sm: 240, md: 300 },
            borderRadius: 3,
          }}
        />
      </Box>

      {["deals", "electronics", "fashion"].map((section) => (
        <Box
          key={section}
          component="section"
          aria-hidden="true"
          sx={{
            p: { xs: 1.5, sm: 2.25, md: 3 },
            mb: { xs: 2, md: 3 },
            border: "1px solid",
            borderColor: "divider",
            borderRadius: { xs: 2.5, sm: 3.5 },
            bgcolor: "background.paper",
          }}
        >
          <Skeleton variant="text" width={section === "electronics" ? 176 : 140} height={34} sx={{ mb: 1.5 }} />
          <Box
            sx={{
              display: "flex",
              gap: { xs: 1.25, sm: 1.75, md: 2.25 },
              overflow: "hidden",
            }}
          >
            {Array.from({ length: 5 }, (_, index) => (
              <Box
                key={index}
                sx={{
                  flex: {
                    xs: "0 0 178px",
                    sm: "0 0 224px",
                    md: "0 0 248px",
                  },
                  minWidth: 0,
                }}
              >
                <Skeleton variant="rounded" height={180} sx={{ borderRadius: 2.5, mb: 1.25 }} />
                <Skeleton variant="text" width="42%" />
                <Skeleton variant="text" width="88%" />
                <Skeleton variant="text" width="62%" />
                <Skeleton variant="rounded" height={38} sx={{ mt: 1 }} />
              </Box>
            ))}
          </Box>
        </Box>
      ))}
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

import { Suspense } from "react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import ProductGrid from "@/components/products/ProductGrid";

import {
  Box,
  Breadcrumbs,
  Container,
  Grid,
  Link as MuiLink,
  Paper,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import CategoryIcon from "@mui/icons-material/Category";

function ProductGridFallback() {
  return (
    <Grid container spacing={3} aria-label="Loading products">
      {Array.from({ length: 8 }, (_, index) => (
        <Grid
          key={index}
          size={{ xs: 6, sm: 6, md: 4, lg: 3 }}
        >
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

type ProductsPageProps = {
  searchParams: Promise<{ page?: string | string[] }>;
};

export default async function ProductsPage({
  searchParams,
}: ProductsPageProps) {
  const params = await searchParams;
  const rawPage = Array.isArray(params.page) ? params.page[0] : params.page;
  const parsedPage = Number(rawPage ?? "1");
  const currentPage =
    Number.isSafeInteger(parsedPage) && parsedPage > 0
      ? parsedPage
      : 1;

  return (
    <>
      <Header />

      {/* ============================================================
          PAGE CANVAS
          Warm cream page background consistent with the modernized
          HavLook homepage. ProductGrid itself is left untouched.
          ============================================================ */}
      <Box
        sx={{
          bgcolor: "background.default",
          minHeight: "100%",
          py: { xs: 4, md: 6 },
        }}
      >
        {/* ============================================================
            LAYOUT CONTAINER
            Slightly wider than the homepage content columns on desktop so
            the catalogue reads as a first-class page rather than a narrow
            sub-section, while still keeping comfortable mobile padding.
            ============================================================ */}
        <Container maxWidth="xl" sx={{ px: { xs: 2, sm: 2.5, md: 3 } }}>
          {/* ----------------------------------------
              BREADCRUMB
              Home / Products — subtle, responsive, semantic.
              ============================================================ */}
          <Breadcrumbs
            separator="/"
            sx={{
              mb: { xs: 2.5, md: 3 },
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 0.5,
            }}
            aria-label="Breadcrumb"
          >
            <MuiLink
              component="a"
              href="/"
              underline="hover"
              color="text.secondary"
              sx={{
                fontSize: "0.8125rem",
                fontWeight: 500,
                py: 0.25,
              }}
            >
              Home
            </MuiLink>

            <Typography
              sx={{
                fontSize: "0.8125rem",
                fontWeight: 600,
                color: "text.primary",
                py: 0.25,
              }}
            >
              Products
            </Typography>
          </Breadcrumbs>

          {/* ----------------------------------------
              CATALOGUE HEADER
              Products — matches the homepage section-heading weight without
              importing the non-navigating SectionTitle component.
              ============================================================ */}
          <Box sx={{ mb: { xs: 3, md: 4 }, maxWidth: 720 }}>
            <Typography
              variant="h3"
              component="h1"
              sx={{
                fontWeight: 800,
                letterSpacing: "-0.02em",
                color: "text.primary",
                fontSize: {
                  xs: "1.75rem",
                  sm: "2rem",
                  md: "2.375rem",
                },
                lineHeight: 1.15,
                mb: 1,
              }}
            >
              Products
            </Typography>

            <Typography
              variant="body1"
              sx={{
                color: "text.secondary",
                fontWeight: 400,
                fontSize: {
                  xs: "0.9375rem",
                  sm: "1rem",
                },
                lineHeight: 1.6,
              }}
            >
              Discover products you&apos;ll love.
            </Typography>
          </Box>

{/* ----------------------------------------
              PRODUCT GRID SURFACE WITH TOOLBAR
              Wraps ProductGrid in a white surface card with a polished
              toolbar: catalogue context on the left.
              ============================================================ */}
              <Paper
                elevation={0}
                sx={{
                  borderRadius: 3,
                  border: "1px solid",
                  borderColor: "divider",
                  bgcolor: "background.paper",
                  boxShadow: 1,
                }}
              >
                {/* Catalogue context */}
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    color: "text.secondary",
                    fontSize: "0.8125rem",
                    fontWeight: 500,
                  }}
                >
                  <CategoryIcon
                    sx={{
                      fontSize: 16,
                      color: "primary.main",
                      flexShrink: 0,
                    }}
                  />

                  <Typography
                    component="span"
                    sx={{
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    All Products
                  </Typography>
                </Box>
              <Suspense fallback={<ProductGridFallback />}>
                <ProductGrid page={currentPage - 1} pageSize={24} />
              </Suspense>
              </Paper>
        </Container>
      </Box>

      <Footer />
    </>
  );
}
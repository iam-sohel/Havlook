"use client";

import { Box, Container } from "@mui/material";
import SectionTitle from "./sectiontitle";
import ProductCarousel from "@/components/products/ProductCarousel";
import type { Product } from "@/types/product";

interface Props {
  products: Product[];
}

export default function ElectronicsSection({ products }: Props) {
  if (products.length === 0) return null;

  return (
    <Container maxWidth="xl" sx={{ mt: { xs: 2, sm: 2.5, md: 3 } }}>
      <Box
        component="section"
        aria-label="Electronics"
        sx={{
          bgcolor: "background.paper",
          border: "1px solid",
          borderColor: "divider",
          borderRadius: { xs: 2.5, sm: 3.5 },
          p: { xs: 1.5, sm: 2.25, md: 3 },
          boxShadow: { xs: 0, sm: "0 8px 28px rgba(32, 32, 32, 0.045)" },
          overflow: "hidden",
        }}
      >
        <SectionTitle title="💻 Electronics" href="/category/electronics" />
        <ProductCarousel products={products} />
      </Box>
    </Container>
  );
}

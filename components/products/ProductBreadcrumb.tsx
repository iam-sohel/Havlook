"use client";

import Link from "next/link";

import NavigateNextIcon from "@mui/icons-material/NavigateNext";
import { Breadcrumbs, Typography } from "@mui/material";

import type { Product } from "@/types/product";

interface ProductBreadcrumbProps {
  product: Product;
}

/**
 * HAVLOOK — ProductBreadcrumb
 *
 * Breadcrumb trail for the product details page.
 *
 * Trail:
 *   Home → Products → {Category} → {Product title}
 *
 * The category link goes to the search page filtered by category. We
 * don't link to a per-category route because HavLook does not expose
 * one — the search page is the canonical listing surface and the URL is
 * easier to share.
 */
export default function ProductBreadcrumb({ product }: ProductBreadcrumbProps) {
  const categoryName = product.category?.trim() ?? "";
  const categoryHref = `/search?category=${encodeURIComponent(categoryName)}`;

  return (
    <Breadcrumbs
      separator={<NavigateNextIcon fontSize="small" />}
      sx={{
        mb: 3,
        // Long product titles must wrap inside the crumbs rather than
        // push the page wider on small screens.
        minWidth: 0,
        "& .MuiBreadcrumbs-li": { minWidth: 0 },
        "& .MuiBreadcrumbs-separator": { mx: 0.5 },
      }}
      aria-label="Breadcrumb"
    >
      <Link
        href="/"
        style={{ textDecoration: "none", color: "inherit" }}
      >
        <Typography
          component="span"
          color="primary"
          sx={{ fontWeight: 600 }}
        >
          Home
        </Typography>
      </Link>

      <Link
        href="/products"
        style={{ textDecoration: "none", color: "inherit" }}
      >
        <Typography
          component="span"
          color="primary"
          sx={{ fontWeight: 600 }}
        >
          Products
        </Typography>
      </Link>

      {categoryName ? (
        <Link
          href={categoryHref}
          style={{ textDecoration: "none", color: "inherit" }}
        >
          <Typography
            component="span"
            color="primary"
            sx={{ fontWeight: 600, textTransform: "capitalize" }}
          >
            {categoryName}
          </Typography>
        </Link>
      ) : null}

      <Typography
        color="text.primary"
        sx={{
          fontWeight: 500,
          overflowWrap: "anywhere",
        }}
      >
        {product.title}
      </Typography>
    </Breadcrumbs>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

import {
  Alert,
  Box,
  Button,
  IconButton,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";

import ClearIcon from "@mui/icons-material/Clear";
import RefreshIcon from "@mui/icons-material/Refresh";
import SearchIcon from "@mui/icons-material/Search";

import AdminTableSkeletonRows from "@/components/admin/AdminTableSkeletonRows";
import PageHeader from "@/components/ops/PageHeader";

import AdminStatusChip, {
  type AdminStatusTone,
} from "@/components/admin/AdminStatusChip";

import { listAdminBrands } from "@/services/adminBrandService";

import {
  deactivateAdminProduct,
  listAdminProducts,
  restoreAdminProduct,
  type AdminProduct,
} from "@/services/adminProductService";

function formatDate(value: string) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function statusTone(status: string): AdminStatusTone {
  switch (status.toUpperCase()) {
    case "ACTIVE":
      return "success";

    case "INACTIVE":
      return "error";

    default:
      return "neutral";
  }
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [totalElements, setTotalElements] = useState(0);
  const [brandNames, setBrandNames] = useState<Record<number, string>>({});

  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [result, brandPage] = await Promise.all([
        listAdminProducts(page, rowsPerPage),
        listAdminBrands(0, 100),
      ]);

      setProducts(result.content);
      setTotalElements(result.totalElements);
      setBrandNames(Object.fromEntries(brandPage.content.map((brand) => [brand.id, brand.name])));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load products. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [page, rowsPerPage]);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (cancelled) return;
      await loadProducts();
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [loadProducts]);

  const handleToggleActive = async (product: AdminProduct) => {
    if (actionLoading !== null) return;

    const isActive = product.status.toUpperCase() === "ACTIVE";

    try {
      setActionLoading(product.id);
      setError("");

      if (isActive) {
        await deactivateAdminProduct(product.id);
      } else {
        await restoreAdminProduct(product.id);
      }

      await loadProducts();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update product status."
      );
    } finally {
      setActionLoading(null);
    }
  };

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return products;
    }

    return products.filter((product) => {
      return (
        product.name.toLowerCase().includes(query) ||
        product.slug.toLowerCase().includes(query) ||
        String(product.id).includes(query)
      );
    });
  }, [products, search]);

  return (
    <Box>
      <PageHeader
        title="Products"
        subtitle="Manage products available in the HavLook catalog."
        subtitleVariant="body2"
        rowBreakpoint="md"
        actions={
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={() => void loadProducts()}
            disabled={loading}
            aria-label="Refresh product list"
            sx={{ minHeight: 44, flexShrink: 0 }}
          >
            Refresh
          </Button>
        }
      />

      {error && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          onClose={() => setError("")}
        >
          {error}
        </Alert>
      )}

      <Paper
        elevation={0}
        sx={{
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 2,
          overflow: "hidden",
        }}
      >
        <Box sx={{ p: { xs: 1, sm: 2 } }}>
          <TextField
            fullWidth
            size="small"
            label="Search current page"
            placeholder="Search name, slug, or product ID"
            helperText="Search covers the currently loaded page only."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <SearchIcon sx={{ mr: 1, color: "text.secondary" }} />
                ),
                endAdornment: search ? (
                  <IconButton
                    size="small"
                    edge="end"
                    aria-label="Clear search"
                    onClick={() => setSearch("")}
                    sx={{ width: 36, height: 36 }}
                  >
                    <ClearIcon fontSize="small" />
                  </IconButton>
                ) : undefined,
              },
            }}
            sx={{
              "& .MuiOutlinedInput-root": {
                minHeight: 44,
              },
            }}
          />
        </Box>

        <TableContainer sx={{ overflowX: "auto" }}>
          <Table
            sx={{
              width: "100%",
              minWidth: 0,
              tableLayout: "fixed",
              "& th, & td": { px: 1, overflow: "hidden", textOverflow: "ellipsis" },
            }}
            aria-label="Catalog products"
          >
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>
                  Product
                </TableCell>

                <TableCell sx={{ fontWeight: 700 }}>
                  Product ID
                </TableCell>

                <TableCell sx={{ fontWeight: 700 }}>
                  Category
                </TableCell>

                <TableCell sx={{ fontWeight: 700 }}>
                  Subcategory
                </TableCell>

                <TableCell sx={{ fontWeight: 700 }}>
                  Brand
                </TableCell>

                <TableCell sx={{ fontWeight: 700 }}>
                  Status
                </TableCell>

                <TableCell sx={{ fontWeight: 700 }}>
                  Created
                </TableCell>

                <TableCell align="right" sx={{ fontWeight: 700 }}>
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {loading ? (
                <AdminTableSkeletonRows columns={8} />
              ) : filteredProducts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8}>
                    <Box sx={{ py: 7, textAlign: "center" }}>
                      <Typography sx={{ fontWeight: 600 }}>
                        {products.length === 0
                          ? "No products found"
                          : "No matching products on this page"}
                      </Typography>

                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ mt: 0.5 }}
                      >
                        {products.length === 0
                          ? "The backend returned no products for the current page."
                          : "Search covers the currently loaded page only. Try a different search."}
                      </Typography>
                    </Box>
                  </TableCell>
                </TableRow>
              ) : (
                filteredProducts.map((product) => {
                  const normalizedStatus = product.status.toUpperCase();
                  const isActive = normalizedStatus === "ACTIVE";
                  const isInactive = normalizedStatus === "INACTIVE";
                  const canToggleStatus = isActive || isInactive;
                  const isActionLoading =
                    actionLoading === product.id;
                  const productLabel =
                    product.name || `Product #${product.id}`;

                  return (
                    <TableRow key={product.id} hover>
                      <TableCell sx={{ maxWidth: 220, width: "20%" }}>
                        <Typography
                          sx={{
                            fontWeight: 700,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            display: "-webkit-box",
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: "vertical",
                            overflowWrap: "anywhere",
                          }}
                        >
                          {product.name || "—"}
                        </Typography>

                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{
                            display: "block",
                            maxWidth: 260,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {product.slug || "—"}
                        </Typography>
                      </TableCell>

                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        #{product.id}
                      </TableCell>

                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        {product.categoryName || `Category #${product.categoryId}`}
                      </TableCell>

                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        {product.subCategoryName || `Subcategory #${product.subCategoryId}`}
                      </TableCell>

                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        {product.brandId > 0 ? brandNames[product.brandId] || "Unassigned" : "Unassigned"}
                      </TableCell>

                      <TableCell>
                        <AdminStatusChip
                          status={product.status || "—"}
                          label={product.status || "—"}
                          tone={statusTone(product.status)}
                        />
                      </TableCell>

                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        {formatDate(product.createdAt)}
                      </TableCell>

                      <TableCell align="right" sx={{ whiteSpace: "normal", width: 176, minWidth: 176 }}>
                        <Box
                          sx={{
                            display: "flex",
                            gap: 1,
                            justifyContent: "flex-end",
                            flexWrap: "wrap",
                          }}
                        >
                          <Button
                            component={Link}
                            href={`/admin/products/${product.id}`}
                            size="small"
                            variant="outlined"
                            aria-label={`View product ${productLabel}`}
                            sx={{ minHeight: 44 }}
                          >
                            View
                          </Button>

                          <Button
                            size="small"
                            variant="outlined"
                            color={isActive ? "error" : "success"}
                            disabled={isActionLoading || !canToggleStatus}
                            aria-label={`${
                              isActive ? "Deactivate" : isInactive ? "Restore" : "Status unavailable"
                            } product ${productLabel}`}
                            onClick={() => void handleToggleActive(product)}
                            sx={{ minHeight: 44 }}
                          >
                            {isActionLoading
                              ? "Updating…"
                              : isActive
                                ? "Deactivate"
                                : isInactive
                                  ? "Restore"
                                  : "Status unavailable"}
                          </Button>
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>

        <TablePagination
          component="div"
          count={totalElements}
          page={page}
          onPageChange={(_, nextPage) => {
            setPage(nextPage);
          }}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(event) => {
            setRowsPerPage(Number(event.target.value));
            setPage(0);
          }}
          rowsPerPageOptions={[10, 20, 50]}
          sx={{
            "& .MuiTablePagination-toolbar": {
              flexWrap: "wrap",
              rowGap: 1,
            },
            "& .MuiTablePagination-actions .MuiIconButton-root": {
              width: 44,
              height: 44,
            },
          }}
        />
      </Paper>
    </Box>
  );
}

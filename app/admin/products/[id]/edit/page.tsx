"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import SaveIcon from "@mui/icons-material/Save";
import {
  getAdminProduct,
  updateAdminProduct,
  type AdminProduct,
} from "@/services/adminProductService";
import {
  listAdminCategories,
  type AdminCategory,
} from "@/services/adminCategoryService";
import {
  listAdminSubcategoriesByCategory,
  type AdminSubcategory,
} from "@/services/adminSubcategoryService";
import {
  listAdminBrands,
  type AdminBrand,
} from "@/services/adminBrandService";

export default function AdminProductEditPage() {
  const router = useRouter();
  const params = useParams();
  const productId = Number(params?.id);

  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [subcategories, setSubcategories] = useState<AdminSubcategory[]>([]);
  const [brands, setBrands] = useState<AdminBrand[]>([]);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState<number | "">("");
  const [subCategoryId, setSubCategoryId] = useState<number | "">("");
  const [brandId, setBrandId] = useState<number | "">("");
  const [status, setStatus] = useState("ACTIVE");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadProduct = useCallback(async () => {
    if (!Number.isInteger(productId) || productId <= 0) {
      setError("Invalid product ID.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");
      const [current, categoryPage, brandPage] = await Promise.all([
        getAdminProduct(productId),
        listAdminCategories(0, 100),
        listAdminBrands(0, 100),
      ]);
      const subcategoryList = current.categoryId
        ? await listAdminSubcategoriesByCategory(current.categoryId)
        : [];

      setProduct(current);
      setCategories(categoryPage.content);
      setBrands(brandPage.content);
      setSubcategories(subcategoryList);
      setName(current.name);
      setSlug(current.slug);
      setDescription(current.description);
      setCategoryId(current.categoryId || "");
      setSubCategoryId(current.subCategoryId || "");
      setBrandId(current.brandId || "");
      setStatus(current.status || "ACTIVE");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load product for editing.");
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void loadProduct();
    });
    return () => {
      cancelled = true;
    };
  }, [loadProduct]);

  const handleCategoryChange = async (value: string) => {
    const nextCategoryId = value === "" ? "" : Number(value);
    setCategoryId(nextCategoryId);
    setSubCategoryId("");
    setSubcategories([]);
    if (nextCategoryId === "") return;

    try {
      const result = await listAdminSubcategoriesByCategory(nextCategoryId);
      setSubcategories(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load subcategories.");
    }
  };

  const handleSave = async () => {
    if (!product || saving) return;
    const trimmedName = name.trim();
    const trimmedSlug = slug.trim();
    if (!trimmedName || !trimmedSlug || categoryId === "" || subCategoryId === "" || brandId === "") {
      setError("Name, slug, category, subcategory, and brand are required.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      await updateAdminProduct(product.id, {
        name: trimmedName,
        slug: trimmedSlug,
        description: description.trim(),
        categoryId,
        subCategoryId,
        brandId,
        status,
      });
      router.push(`/admin/products/${product.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update product.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, py: 4 }}>
        <CircularProgress size={22} />
        <Typography color="text.secondary">Loading product…</Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mb: 3, justifyContent: "space-between", alignItems: { xs: "stretch", sm: "center" } }}>
        <Box>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>Edit Product</Typography>
          <Typography variant="body2" color="text.secondary">Admin catalog · Product #{productId}</Typography>
        </Box>
        <Button startIcon={<ArrowBackIcon />} onClick={() => router.push(`/admin/products/${productId}`)} sx={{ minHeight: 44 }}>
          Back to Details
        </Button>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>{error}</Alert>}

      {!product ? (
        <Alert severity="warning">Product details are unavailable.</Alert>
      ) : (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, maxWidth: 900 }}>
          <Stack spacing={2}>
            <TextField label="Product name" value={name} onChange={(event) => setName(event.target.value)} required fullWidth />
            <TextField label="Slug" value={slug} onChange={(event) => setSlug(event.target.value)} required fullWidth />
            <TextField label="Description" value={description} onChange={(event) => setDescription(event.target.value)} multiline minRows={4} fullWidth />

            <TextField select label="Category" value={categoryId} onChange={(event) => void handleCategoryChange(event.target.value)} required fullWidth>
              {categories.map((category) => <MenuItem key={category.id} value={category.id}>{category.name}</MenuItem>)}
            </TextField>
            <TextField select label="Subcategory" value={subCategoryId} onChange={(event) => setSubCategoryId(Number(event.target.value))} required fullWidth disabled={categoryId === ""}>
              {subcategories.map((subcategory) => <MenuItem key={subcategory.id} value={subcategory.id}>{subcategory.name}</MenuItem>)}
            </TextField>
            <TextField select label="Brand" value={brandId} onChange={(event) => setBrandId(Number(event.target.value))} required fullWidth>
              {brands.map((brand) => <MenuItem key={brand.id} value={brand.id}>{brand.name}</MenuItem>)}
            </TextField>
            <TextField select label="Status" value={status} onChange={(event) => setStatus(event.target.value)} required fullWidth>
              <MenuItem value="ACTIVE">Active</MenuItem>
              <MenuItem value="INACTIVE">Inactive</MenuItem>
            </TextField>

            <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
              <Button onClick={() => router.push(`/admin/products/${productId}`)} disabled={saving} sx={{ minHeight: 44 }}>Cancel</Button>
              <Button variant="contained" startIcon={saving ? <CircularProgress size={18} color="inherit" /> : <SaveIcon />} onClick={() => void handleSave()} disabled={saving || !name.trim() || !slug.trim() || categoryId === "" || subCategoryId === "" || brandId === ""} sx={{ minHeight: 44 }}>
                {saving ? "Saving…" : "Save Changes"}
              </Button>
            </Stack>
          </Stack>
        </Paper>
      )}
    </Box>
  );
}

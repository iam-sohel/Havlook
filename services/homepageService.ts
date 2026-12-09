import { apiRequest, type ApiResult } from "@/lib/api";
import type { Product } from "@/types/product";
import { absolutizeImageUrl } from "@/utils/normalizeProduct";

interface HomepageProductDto {
  id: number | string;
  name: string;
  slug: string;
  sellingPrice: number;
  mrp: number;
  currency: string;
  imageUrl: string;
}

interface HomepageApiData {
  hero: HomepageProductDto;
  mobiles: HomepageProductDto[];
  laptops: HomepageProductDto[];
  fashion: HomepageProductDto[];
}

interface HomepageApiResponse {
  success?: boolean;
  message?: string;
  data?: HomepageApiData;
}

export interface HomepageData {
  hero: Product;
  mobiles: Product[];
  laptops: Product[];
  fashion: Product[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function mapHomepageProduct(
  dto: HomepageProductDto,
  category: string,
): Product | null {
  if (
    !isRecord(dto) ||
    (typeof dto.id !== "number" && typeof dto.id !== "string") ||
    typeof dto.name !== "string" ||
    !dto.name.trim() ||
    typeof dto.slug !== "string" ||
    !dto.slug.trim() ||
    typeof dto.currency !== "string" ||
    dto.currency.trim().toUpperCase() !== "INR"
  ) {
    return null;
  }

  const sellingPrice = toFiniteNumber(dto.sellingPrice);
  const mrp = toFiniteNumber(dto.mrp);

  if (
    sellingPrice === null ||
    mrp === null ||
    sellingPrice < 0 ||
    mrp < 0 ||
    typeof dto.imageUrl !== "string"
  ) {
    return null;
  }

  const image = absolutizeImageUrl(dto.imageUrl);
  const hasValidMrp = mrp > sellingPrice && mrp > 0;
  const discount = hasValidMrp
    ? Math.round(((mrp - sellingPrice) / mrp) * 100)
    : 0;

  return {
    id: dto.id,
    name: dto.name.trim(),
    title: dto.name.trim(),
    slug: dto.slug.trim(),
    description: "",
    brand: "",
    category,
    image,
    images: image
      ? [{ id: String(dto.id), url: image, isPrimary: true }]
      : [],
    price: sellingPrice,
    ...(hasValidMrp ? { originalPrice: mrp } : {}),
    discount,
    reviewsCount: 0,
  };
}

function invalidPayload(message: string): ApiResult<HomepageData> {
  return {
    ok: false,
    status: 500,
    message,
    errorCode: "HOMEPAGE_INVALID_PAYLOAD",
  };
}

/**
 * Fetches the curated homepage payload and maps its compact DTOs into the
 * canonical Product model used by the existing homepage components.
 */
export async function getHomepageData(
  signal?: AbortSignal,
): Promise<ApiResult<HomepageData>> {
  const result = await apiRequest<HomepageApiResponse>(
    "/api/v1/homepage",
    { method: "GET", signal },
  );

  if (!result.ok) return result;

  const payload = result.data?.data;

  if (
    !isRecord(payload) ||
    !isRecord(payload.hero) ||
    !Array.isArray(payload.mobiles) ||
    !Array.isArray(payload.laptops) ||
    !Array.isArray(payload.fashion)
  ) {
    return invalidPayload(
      "Homepage API returned an unexpected response. Please try again.",
    );
  }

  const hero = mapHomepageProduct(payload.hero as HomepageProductDto, "Featured");

  if (!hero) {
    return invalidPayload(
      "Homepage API returned an invalid hero product.",
    );
  }

  const mapList = (
    items: unknown[],
    category: string,
  ): Product[] =>
    items
      .map((item) =>
        isRecord(item)
          ? mapHomepageProduct(item as unknown as HomepageProductDto, category)
          : null,
      )
      .filter((product): product is Product => product !== null);

  return {
    ok: true,
    status: result.status,
    data: {
      hero,
      mobiles: mapList(payload.mobiles, "Mobiles"),
      laptops: mapList(payload.laptops, "Laptops"),
      fashion: mapList(payload.fashion, "Fashion"),
    },
  };
}

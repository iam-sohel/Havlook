import { create } from "zustand";

import {
  listProducts,
  searchProducts,
  enrichProductListWithDetails,
} from "@/services/productService";

import type { Product } from "@/types/product";

export interface SearchFilters {
  query: string;

  selectedCategory: string | null;

  selectedBrand: string | null;

  priceRange: {
    min: number;
    max: number;
  };

  sortBy:
    | "relevance"
    | "price-low"
    | "price-high"
    | "rating"
    | "newest";

  currentPage: number;
}

interface SearchStore extends SearchFilters {
  /**
   * Bounded result set returned by the backend.
   * Client-side filters operate only within this returned set.
   */
  catalog: Product[];

  /**
   * Filtered/sorted products displayed by the page.
   */
  results: Product[];

  totalResults: number;
  totalPages: number;

  itemsPerPage: number;

  loading: boolean;

  error: string | null;

  dataSource:
    | "backend"
    | null;

  search: (
    query: string,
    options?: {
      signal?: AbortSignal;
      initialCategory?: string | null;
      initialPage?: number;
    },
  ) => Promise<void>;

  cancelSearch: () => void;

  setCategory: (
    category: string | null,
  ) => void;

  setBrand: (
    brand: string | null,
  ) => void;

  setPriceRange: (
    min: number,
    max: number,
  ) => void;

  setSortBy: (
    sort: SearchFilters["sortBy"],
  ) => void;

  setPage: (page: number) => void;

  clearFilters: () => void;
}

const ITEMS_PER_PAGE = 12;
const DETAIL_CACHE_TTL_MS = 60_000;
const DETAIL_CACHE_MAX_ENTRIES = 200;

let activeSearchController: AbortController | null = null;
const detailCache = new Map<string, { product: Product; cachedAt: number }>();

function getCachedProductDetail(id: string | number): Product | null {
  const key = String(id);
  const entry = detailCache.get(key);
  if (!entry) return null;

  if (Date.now() - entry.cachedAt > DETAIL_CACHE_TTL_MS) {
    detailCache.delete(key);
    return null;
  }

  return entry.product;
}

function setCachedProductDetail(product: Product): void {
  const key = String(product.id);
  if (detailCache.size >= DETAIL_CACHE_MAX_ENTRIES && !detailCache.has(key)) {
    const oldestKey = detailCache.keys().next().value;
    if (oldestKey !== undefined) {
      detailCache.delete(oldestKey);
    }
  }
  detailCache.set(key, { product, cachedAt: Date.now() });
}

function deduplicateProducts(products: Product[]): Product[] {
  const seen = new Set<string>();
  const unique: Product[] = [];

  for (const product of products) {
    const key = String(product.id);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(product);
  }

  return unique;
}

/* -------------------------------------------------------------------------- */
/* Filtering                                                                  */
/* -------------------------------------------------------------------------- */

function filterProducts(
  products: Product[],
  state: SearchFilters,
): Product[] {
  const normalizedQuery =
    state.query.trim().toLowerCase();

  return products.filter((product) => {
    const keywords =
      product.keywords ?? [];

    const matchesQuery =
      normalizedQuery === "" ||
      product.title
        .toLowerCase()
        .includes(normalizedQuery) ||
      product.brand
        .toLowerCase()
        .includes(normalizedQuery) ||
      product.category
        .toLowerCase()
        .includes(normalizedQuery) ||
      product.description
        .toLowerCase()
        .includes(normalizedQuery) ||
      keywords.some((keyword) =>
        keyword
          .toLowerCase()
          .includes(normalizedQuery),
      );

    const normalizeFacet = (value: string) =>
      value.trim().toLocaleLowerCase("en-IN").replace(/[\\s_-]+/g, " ");

    const matchesCategory =
      !state.selectedCategory ||
      normalizeFacet(product.category) ===
        normalizeFacet(state.selectedCategory);

    const matchesBrand =
      !state.selectedBrand ||
      normalizeFacet(product.brand) ===
        normalizeFacet(state.selectedBrand);

    const matchesPrice =
      product.price >=
        state.priceRange.min &&
      product.price <=
        state.priceRange.max;

    return (
      matchesQuery &&
      matchesCategory &&
      matchesBrand &&
      matchesPrice
    );
  });
}

/* -------------------------------------------------------------------------- */
/* Sorting                                                                    */
/* -------------------------------------------------------------------------- */

function numericId(
  id: number | string,
): number {
  if (typeof id === "number") {
    return id;
  }

  const parsed = Number(id);

  return Number.isFinite(parsed)
    ? parsed
    : 0;
}

function sortProducts(
  products: Product[],
  sortBy: SearchFilters["sortBy"],
): Product[] {
  const sorted = [...products];

  switch (sortBy) {
    case "price-low":
      sorted.sort(
        (a, b) => a.price - b.price,
      );
      break;

    case "price-high":
      sorted.sort(
        (a, b) => b.price - a.price,
      );
      break;

    case "rating":
      sorted.sort(
        (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
      );
      break;

    case "newest":
      sorted.sort(
        (a, b) =>
          numericId(b.id) -
          numericId(a.id),
      );
      break;

    case "relevance":
    default:
      break;
  }

  return sorted;
}

/* -------------------------------------------------------------------------- */
/* Calculation                                                                */
/* -------------------------------------------------------------------------- */

function calculateResults(
  catalog: Product[],
  state: SearchFilters,
) {
  const filtered = filterProducts(
    catalog,
    state,
  );

  const sorted = sortProducts(
    filtered,
    state.sortBy,
  );

  const totalResults =
    sorted.length;

  const totalPages =
    Math.ceil(
      totalResults /
        ITEMS_PER_PAGE,
    );

  return {
    results: sorted,
    totalResults,
    totalPages,
  };
}

/* -------------------------------------------------------------------------- */
/* Store                                                                      */
/* -------------------------------------------------------------------------- */

const useSearchStore =
  create<SearchStore>((set, get) => ({
    query: "",

    catalog: [],

    results: [],

    totalResults: 0,

    totalPages: 0,

    itemsPerPage:
      ITEMS_PER_PAGE,

    selectedCategory: null,

    selectedBrand: null,

    priceRange: {
      min: 0,
      max: 100000,
    },

    sortBy: "relevance",

    currentPage: 1,

    loading: false,

    error: null,

    dataSource: null,

    /* ---------------------------------------------------------------------- */
    /* Search                                                                  */
    /* ---------------------------------------------------------------------- */

    cancelSearch: () => {
      activeSearchController?.abort();
      activeSearchController = null;
      set({ loading: false });
    },

    search: async (query, options = {}) => {
      activeSearchController?.abort();
      const controller = new AbortController();
      activeSearchController = controller;

      const externalSignal = options.signal;
      const onExternalAbort = () => controller.abort();
      if (externalSignal) {
        if (externalSignal.aborted) {
          controller.abort();
        } else {
          externalSignal.addEventListener("abort", onExternalAbort, {
            once: true,
          });
        }
      }

      const initialCategory =
        options.initialCategory !== undefined
          ? options.initialCategory
          : get().selectedCategory;

      set({
        loading: true,
        error: null,
        query,
        selectedCategory: initialCategory,
        currentPage: 1,
      });

      try {
        let products: Product[] = [];
        let alreadyDetailed = false;

        /*
         * Real backend search when a keyword exists.
         */
        if (query.trim()) {
          const response =
            await searchProducts(
              query,
              controller.signal,
            );

          if (controller.signal.aborted) {
            return;
          }

          if (!response.ok) {
            set({
              loading: false,
              error:
                response.message,
              dataSource: null,
              catalog: [],
              results: [],
              totalResults: 0,
              totalPages: 0,
            });

            return;
          }

          products = deduplicateProducts(response.data);
          // Search DTOs are intentionally lightweight. Normalize and enrich
          // them through the existing bounded /details loader so cards receive
          // real backend prices, images, brands, categories and stock data.
          alreadyDetailed = false;
        } else {
          /*
           * Empty query with a category filter uses one bounded catalogue page.
           * It is intentionally not described as the complete catalogue.
           */
          const response =
            await listProducts({
              size: 50,
              signal: controller.signal,
            });

          if (controller.signal.aborted) {
            return;
          }

          if (
            response.source ===
            "error"
          ) {
            set({
              loading: false,
              error:
                response.message,
              dataSource: null,
              catalog: [],
              results: [],
              totalResults: 0,
              totalPages: 0,
            });

            return;
          }

          products = deduplicateProducts(response.products);
          alreadyDetailed = true;
          for (const product of products) {
            setCachedProductDetail(product);
          }
        }

        /*
         * IMPORTANT:
         *
         * Save the bounded backend result as catalog.
         * All subsequent UI filters operate against this returned set,
         * never against the already-paginated results.
         */

        // Publish the real search response immediately. Product detail enrichment
        // is an enhancement for cards, not a prerequisite for showing search hits.
        // This keeps the first result paint independent of slower per-product
        // /details requests while retaining the existing real-data enrichment flow.
        const summaryState = get();
        const summaryCalculated = calculateResults(products, {
          ...summaryState,
          query,
          selectedCategory: initialCategory,
        });
        const initialRequestedPage = options.initialPage ?? 1;
        const initialResolvedPage =
          summaryCalculated.totalPages > 0
            ? Math.max(1, Math.min(initialRequestedPage, summaryCalculated.totalPages))
            : 1;

        set({
          // Keep the result skeleton visible while lightweight search DTOs
          // are enriched. This avoids flashing "Price unavailable" cards.
          loading: !alreadyDetailed,
          error: null,
          dataSource: "backend",
          catalog: products,
          results: summaryCalculated.results,
          totalResults: summaryCalculated.totalResults,
          totalPages: summaryCalculated.totalPages,
          currentPage: initialResolvedPage,
          query,
        });

        let enrichedProducts: Product[];
        if (alreadyDetailed) {
          enrichedProducts = products;
        } else {
          const cachedById = new Map<string, Product>();
          const uncached: Product[] = [];

          for (const product of products) {
            const cached = getCachedProductDetail(product.id);
            if (cached) {
              cachedById.set(String(product.id), cached);
            } else {
              uncached.push(product);
            }
          }

          let freshlyEnriched: Product[] = [];
          if (uncached.length > 0) {
            try {
              freshlyEnriched = await enrichProductListWithDetails(uncached, {
                signal: controller.signal,
                concurrency: 6,
              });
            } catch {
              // Search summaries are already visible; an enrichment failure
              // must not replace valid search results with an error state.
              freshlyEnriched = uncached;
            }
          }

          if (controller.signal.aborted) {
            return;
          }

          for (const product of freshlyEnriched) {
            setCachedProductDetail(product);
            cachedById.set(String(product.id), product);
          }

          enrichedProducts = products.map(
            (product) => cachedById.get(String(product.id)) ?? product,
          );
        }

        const nextState = get();

        const calculated = calculateResults(enrichedProducts, nextState);

        // Preserve filter/page interactions made while detail enrichment ran.
        const resolvedPage =
          calculated.totalPages > 0
            ? Math.max(1, Math.min(nextState.currentPage, calculated.totalPages))
            : 1;

        set({
          loading: false,

          error: null,

          dataSource:
            "backend",

          catalog:
            enrichedProducts,

          results:
            calculated.results,

          totalResults:
            calculated.totalResults,

          totalPages:
            calculated.totalPages,

          currentPage: resolvedPage,

          query,
        });
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }

        set({
          loading: false,

          error:
            error instanceof Error
              ? error.message
              : "Failed to load products.",

          catalog: [],

          results: [],

          totalResults: 0,

          totalPages: 0,

          dataSource: null,
        });
      } finally {
        externalSignal?.removeEventListener("abort", onExternalAbort);
        if (activeSearchController === controller) {
          activeSearchController = null;
          if (controller.signal.aborted) {
            set({ loading: false });
          }
        }
      }
    },

    /* ---------------------------------------------------------------------- */
    /* Category                                                                */
    /* ---------------------------------------------------------------------- */

    setCategory: (
      category,
    ) => {
      const state = get();

      const nextState = {
        ...state,
        selectedCategory:
          category,
      };

      const calculated =
        calculateResults(
          state.catalog,
          nextState,
        );

      set({
        selectedCategory:
          category,

        results:
          calculated.results,

        totalResults:
          calculated.totalResults,

        totalPages:
          calculated.totalPages,

        currentPage: 1,
      });
    },

    /* ---------------------------------------------------------------------- */
    /* Brand                                                                   */
    /* ---------------------------------------------------------------------- */

    setBrand: (brand) => {
      const state = get();

      const nextState = {
        ...state,
        selectedBrand:
          brand,
      };

      const calculated =
        calculateResults(
          state.catalog,
          nextState,
        );

      set({
        selectedBrand:
          brand,

        results:
          calculated.results,

        totalResults:
          calculated.totalResults,

        totalPages:
          calculated.totalPages,

        currentPage: 1,
      });
    },

    /* ---------------------------------------------------------------------- */
    /* Price                                                                   */
    /* ---------------------------------------------------------------------- */

    setPriceRange: (
      min,
      max,
    ) => {
      const state = get();

      const nextState = {
        ...state,

        priceRange: {
          min,
          max,
        },
      };

      const calculated =
        calculateResults(
          state.catalog,
          nextState,
        );

      set({
        priceRange: {
          min,
          max,
        },

        results:
          calculated.results,

        totalResults:
          calculated.totalResults,

        totalPages:
          calculated.totalPages,

        currentPage: 1,
      });
    },

    /* ---------------------------------------------------------------------- */
    /* Sorting                                                                 */
    /* ---------------------------------------------------------------------- */

    setSortBy: (
      sortBy,
    ) => {
      const state = get();

      const nextState = {
        ...state,
        sortBy,
      };

      const calculated =
        calculateResults(
          state.catalog,
          nextState,
        );

      set({
        sortBy,

        results:
          calculated.results,

        totalResults:
          calculated.totalResults,

        totalPages:
          calculated.totalPages,

        currentPage: 1,
      });
    },

    /* ---------------------------------------------------------------------- */
    /* Pagination                                                              */
    /* ---------------------------------------------------------------------- */

    setPage: (page) => {
      const totalPages =
        get().totalPages;

      set({
        currentPage:
          totalPages > 0
            ? Math.max(
                1,
                Math.min(
                  page,
                  totalPages,
                ),
              )
            : 1,
      });
    },

    /* ---------------------------------------------------------------------- */
    /* Clear filters                                                           */
    /* ---------------------------------------------------------------------- */

    clearFilters: () => {
      const state = get();

      const resetState: SearchFilters =
        {
          query: state.query,

          selectedCategory:
            null,

          selectedBrand:
            null,

          priceRange: {
            min: 0,
            max: 100000,
          },

          sortBy:
            "relevance",

          currentPage: 1,
        };

      const calculated =
        calculateResults(
          state.catalog,
          resetState,
        );

      set({
        selectedCategory:
          null,

        selectedBrand:
          null,

        priceRange: {
          min: 0,
          max: 100000,
        },

        sortBy:
          "relevance",

        currentPage: 1,

        results:
          calculated.results,

        totalResults:
          calculated.totalResults,

        totalPages:
          calculated.totalPages,

        error: null,
      });
    },
  }));

export default useSearchStore;
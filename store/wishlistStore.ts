/**
 * HAVLOOK — Wishlist store (Zustand)
 *
 * Single source of truth for saved-for-later items. The store mirrors
 * the backend wishlist DTO while retaining product slug and variant ID
 * so the wishlist can navigate to the canonical PDP and add the exact
 * saved variant to the cart.
 */

"use client";

import { create } from "zustand";

import {
  addToWishlist as apiAdd,
  clearWishlist as apiClear,
  listWishlist as apiList,
  removeFromWishlist as apiRemove,
  type WishlistResponseDTO,
} from "@/services/wishlistService";

export interface WishlistItem {
  wishlistId: number;
  productId: number;
  title: string;
  image: string;
  price: number;
  slug?: string;
  brand?: string;
  originalPrice?: number;
  variantId?: string | number;
  variantLabel?: string;
  addedAt: string;
}

function toView(dto: WishlistResponseDTO): WishlistItem {
  return {
    wishlistId: dto.wishlistId,
    productId: dto.productId,
    title: dto.productName,
    image: dto.imageUrl ?? "",
    price: typeof dto.price === "number" && Number.isFinite(dto.price) ? dto.price : 0,
    slug: dto.slug || undefined,
    variantId: dto.variantId ?? undefined,
    addedAt: dto.addedAt,
  };
}

type Result<T> =
  | { ok: true; data: T }
  | { ok: false; message: string };

interface WishlistStore {
  items: WishlistItem[];
  loading: boolean;
  error: string | null;
  fetchAll: () => Promise<Result<WishlistItem[]>>;
  add: (productId: number | string) => Promise<Result<WishlistItem>>;
  remove: (productId: number | string) => Promise<Result<null>>;
  clear: () => Promise<Result<null>>;
  has: (productId: number | string) => boolean;
  clearError: () => void;
  reset: () => void;
  addToWishlist: (item: Partial<WishlistItem> & { id: number | string }) => void;
  removeFromWishlist: (id: number | string) => void;
  removeFromWishlistLine: (id: number | string, options?: { variantId?: string | number }) => void;
  isInWishlist: (id: number | string, options?: { variantId?: string | number }) => boolean;
}

function upsertByProductId(items: WishlistItem[], next: WishlistItem): WishlistItem[] {
  const idx = items.findIndex((item) => item.productId === next.productId);
  if (idx === -1) return [...items, next];
  const copy = items.slice();
  copy[idx] = next;
  return copy;
}

function removeByProductId(items: WishlistItem[], productId: number | string): WishlistItem[] {
  return items.filter((item) => item.productId !== Number(productId));
}

const useWishlistStore = create<WishlistStore>((set, get) => ({
  items: [],
  loading: false,
  error: null,

  async fetchAll() {
    set({ loading: true, error: null });
    const res = await apiList();
    if (!res.ok) {
      set({ loading: false, error: res.message });
      return { ok: false, message: res.message };
    }
    const items = res.data.map(toView);
    set({ items, loading: false, error: null });
    return { ok: true, data: items };
  },

  async add(productId) {
    const numericId = Number(productId);
    const previous = get().items;
    const placeholder: WishlistItem = {
      wishlistId: -Date.now(),
      productId: numericId,
      title: "",
      image: "",
      price: 0,
      addedAt: new Date().toISOString(),
    };
    if (!previous.some((item) => item.productId === numericId)) {
      set({ items: [...previous, placeholder], error: null });
    }

    const res = await apiAdd(numericId);
    if (!res.ok) {
      set({ items: previous, error: res.message });
      return { ok: false, message: res.message };
    }
    const view = toView(res.data);
    set((state) => ({ items: upsertByProductId(state.items, view), error: null }));
    return { ok: true, data: view };
  },

  async remove(productId) {
    const numericId = Number(productId);
    const previous = get().items;
    set({ items: removeByProductId(previous, numericId), error: null });
    const res = await apiRemove(numericId);
    if (!res.ok) {
      set({ items: previous, error: res.message });
      return { ok: false, message: res.message };
    }
    return { ok: true, data: null };
  },

  async clear() {
    const previous = get().items;
    set({ items: [], error: null });
    const res = await apiClear();
    if (!res.ok) {
      set({ items: previous, error: res.message });
      return { ok: false, message: res.message };
    }
    return { ok: true, data: null };
  },

  has(productId) {
    const numericId = Number(productId);
    return get().items.some((item) => item.productId === numericId);
  },

  clearError() { set({ error: null }); },
  reset() { set({ items: [], loading: false, error: null }); },

  addToWishlist(item) {
    const productId = typeof item.productId === "number" ? item.productId : Number(item.id);
    void get().add(productId);
  },
  removeFromWishlist(id) { void get().remove(id); },
  removeFromWishlistLine(id) { void get().remove(id); },
  isInWishlist(id) { return get().has(id); },
}));

export default useWishlistStore;

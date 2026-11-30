import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { Product } from "@/components/product/Types";

export interface CartItem {
  product: Product;
  creatorName?: string;
}

interface CartState {
  items: CartItem[];
}

function readSavedCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    if (window.localStorage.getItem("sellora-cart-persistence") === "false") return [];
    const saved = window.localStorage.getItem("sellora-cart");
    const parsed: unknown = saved ? JSON.parse(saved) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is CartItem =>
      Boolean(item && typeof item === "object" && "product" in item && item.product?.slug)
    );
  } catch {
    return [];
  }
}

const cartSlice = createSlice({
  name: "cart",
  initialState: { items: readSavedCart() } satisfies CartState,
  reducers: {
    addCartItem: (state, action: PayloadAction<CartItem>) => {
      const slug = action.payload.product.slug;
      const existingIndex = state.items.findIndex((item) => item.product.slug === slug);
      if (existingIndex >= 0) state.items[existingIndex] = action.payload;
      else state.items.push(action.payload);
    },
    removeCartItem: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter((item) => item.product.slug !== action.payload);
    },
    clearCart: (state) => {
      state.items = [];
    },
  },
});

export const { addCartItem, removeCartItem, clearCart } = cartSlice.actions;
export default cartSlice.reducer;

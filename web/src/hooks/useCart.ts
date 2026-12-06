import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CartItem, Product } from '../types/models';
import {
  DEFAULT_RESTAURANT_ID,
  getScopedStorageKeys,
  normalizeRestaurantId
} from '../utils/multiRestaurant';
import { normalizeStock } from '../utils/productStock';

function readScopedCart(restaurantId: string): CartItem[] {
  try {
    const key = getScopedStorageKeys(restaurantId).cart;
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
}

export function useCart(restaurantId: string = DEFAULT_RESTAURANT_ID) {
  const normalizedId = normalizeRestaurantId(restaurantId);
  const [cartState, setCartState] = useState<{ tenantId: string; items: CartItem[] }>(() => ({
    tenantId: normalizedId,
    items: readScopedCart(normalizedId)
  }));

  useEffect(() => {
    setCartState((prev) => {
      if (prev.tenantId === normalizedId) return prev;
      return {
        tenantId: normalizedId,
        items: readScopedCart(normalizedId)
      };
    });
  }, [normalizedId]);

  useEffect(() => {
    if (cartState.tenantId !== normalizedId) return;
    try {
      const key = getScopedStorageKeys(normalizedId).cart;
      localStorage.setItem(key, JSON.stringify(cartState.items));
    } catch {
      // Ignore storage errors
    }
  }, [cartState, normalizedId]);

  const items = cartState.tenantId === normalizedId ? cartState.items : [];

  const addToCart = useCallback(
    (product: Product, quantity = 1) => {
      const stockLimit = normalizeStock(product.stock);
      if (!product.active || quantity <= 0 || (stockLimit !== null && stockLimit <= 0)) {
        return;
      }
      setCartState((prev) => {
        const baseItems = prev.tenantId === normalizedId ? prev.items : readScopedCart(normalizedId);
        const idx = baseItems.findIndex((i) => i.product.id === product.id);
        let nextItems: CartItem[];
        if (idx >= 0) {
          nextItems = baseItems.map((item, i) => {
            if (i !== idx) return item;
            const nextQty = item.quantity + quantity;
            return {
              ...item,
              product,
              quantity: stockLimit !== null ? Math.min(stockLimit, nextQty) : nextQty
            };
          });
        } else {
          const initialQty = stockLimit !== null ? Math.min(stockLimit, quantity) : quantity;
          nextItems = [...baseItems, { product, quantity: initialQty }];
        }
        return { tenantId: normalizedId, items: nextItems };
      });
    },
    [normalizedId]
  );

  const updateQuantity = useCallback(
    (productId: string, delta: number) => {
      setCartState((prev) => {
        const baseItems = prev.tenantId === normalizedId ? prev.items : readScopedCart(normalizedId);
        const nextItems = baseItems
          .map((item) => {
            if (item.product.id !== productId) return item;
            const stockLimit = normalizeStock(item.product.stock);
            const nextQty = item.quantity + delta;
            return {
              ...item,
              quantity: stockLimit !== null ? Math.min(stockLimit, nextQty) : nextQty
            };
          })
          .filter((item) => item.quantity > 0);
        return { tenantId: normalizedId, items: nextItems };
      });
    },
    [normalizedId]
  );

  const removeFromCart = useCallback(
    (productId: string) => {
      setCartState((prev) => {
        const baseItems = prev.tenantId === normalizedId ? prev.items : readScopedCart(normalizedId);
        return {
          tenantId: normalizedId,
          items: baseItems.filter((item) => item.product.id !== productId)
        };
      });
    },
    [normalizedId]
  );

  const clearCart = useCallback(() => {
    setCartState({ tenantId: normalizedId, items: [] });
  }, [normalizedId]);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const totalAmount = useMemo(
    () => items.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [items]
  );

  return {
    items,
    itemCount,
    totalAmount,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart
  };
}

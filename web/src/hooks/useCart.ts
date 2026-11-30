import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CartItem, Product } from '../types/models';
import { normalizeStock } from '../utils/productStock';

const CART_STORAGE_KEY = 'ro_web_cart';

export function useCart() {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage errors
    }
  }, [items]);

  const addToCart = useCallback((product: Product, quantity = 1) => {
    const stockLimit = normalizeStock(product.stock);
    if (!product.active || quantity <= 0 || (stockLimit !== null && stockLimit <= 0)) {
      return;
    }
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) {
        return prev.map((item, i) => {
          if (i !== idx) return item;
          const nextQty = item.quantity + quantity;
          return {
            ...item,
            product,
            quantity: stockLimit !== null ? Math.min(stockLimit, nextQty) : nextQty
          };
        });
      }
      const initialQty = stockLimit !== null ? Math.min(stockLimit, quantity) : quantity;
      return [...prev, { product, quantity: initialQty }];
    });
  }, []);

  const updateQuantity = useCallback((productId: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const stockLimit = normalizeStock(item.product.stock);
          const nextQty = item.quantity + delta;
          return {
            ...item,
            quantity: stockLimit !== null ? Math.min(stockLimit, nextQty) : nextQty
          };
        })
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setItems((prev) => prev.filter((item) => item.product.id !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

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

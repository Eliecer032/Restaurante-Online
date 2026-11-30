import type { Product } from '../types/models';

export const DEFAULT_LOW_STOCK_THRESHOLD = 5;

export type ProductStockStatus = 'unlimited' | 'ok' | 'low' | 'out';

export function normalizeStock(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.max(0, Math.floor(num));
}

export function normalizeLowStockThreshold(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 1) return DEFAULT_LOW_STOCK_THRESHOLD;
  return Math.floor(num);
}

export function getProductStockStatus(
  product: Pick<Product, 'active' | 'stock' | 'lowStockThreshold'>
): ProductStockStatus {
  const stock = normalizeStock(product.stock);
  if (!product.active || (stock !== null && stock <= 0)) {
    return 'out';
  }
  if (stock === null) {
    return 'unlimited';
  }
  const threshold = normalizeLowStockThreshold(product.lowStockThreshold);
  return stock <= threshold ? 'low' : 'ok';
}

export function isLowStockProduct(
  product: Pick<Product, 'active' | 'stock' | 'lowStockThreshold'>
): boolean {
  return getProductStockStatus(product) === 'low';
}

export function isOutOfStockProduct(
  product: Pick<Product, 'active' | 'stock'>
): boolean {
  const stock = normalizeStock(product.stock);
  return !product.active || (stock !== null && stock <= 0);
}

import type { Product } from '../types/models';

export function prioritizeCarouselDishes(products: Product[]): Product[] {
  const active = products.filter((p) => p.active);
  const featured = active.filter((p) => p.featured);
  const regular = active.filter((p) => !p.featured);
  return [...featured, ...regular];
}

export function wrapCarouselIndex(index: number, total: number): number {
  if (total <= 0) return 0;
  return ((index % total) + total) % total;
}

export function getRelativeCarouselOffset(
  index: number,
  activeIndex: number,
  total: number
): number {
  if (total <= 0) return 0;
  let diff = index - activeIndex;
  const half = total / 2;
  if (diff > half) diff -= total;
  if (diff < -half) diff += total;
  return diff;
}

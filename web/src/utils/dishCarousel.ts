import type { Product } from '../types/models';

export interface CarouselCard3DTransform {
  translateXPercent: number;
  translateZPx: number;
  scale: number;
  rotateYDeg: number;
  opacity: number;
  zIndex: number;
  isVisible: boolean;
}

export function prioritizeCarouselDishes(products: Product[]): Product[] {
  const active = products.filter((p) => p.active);
  const featuredWithImage = active.filter((p) => p.featured && p.image.trim().length > 0);
  const featuredWithoutImage = active.filter((p) => p.featured && p.image.trim().length === 0);
  const regularWithImage = active.filter((p) => !p.featured && p.image.trim().length > 0);
  const regularWithoutImage = active.filter((p) => !p.featured && p.image.trim().length === 0);
  return [
    ...featuredWithImage,
    ...featuredWithoutImage,
    ...regularWithImage,
    ...regularWithoutImage
  ];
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

export function computeCarouselCard3DTransform(
  offset: number,
  total: number
): CarouselCard3DTransform {
  const absOffset = Math.abs(offset);
  const isVisible = absOffset <= 2 || total <= 3;
  const translateXPercent = offset * 62;
  const translateZPx = offset === 0 ? 40 : absOffset === 1 ? -65 : -150;
  const scale = offset === 0 ? 1 : absOffset === 1 ? 0.86 : 0.72;
  const rotateYDeg = offset === 0 ? 0 : offset > 0 ? -18 : 18;
  const opacity = offset === 0 ? 1 : absOffset === 1 ? 0.82 : 0.46;
  const zIndex = 10 - absOffset;

  return {
    translateXPercent,
    translateZPx,
    scale,
    rotateYDeg,
    opacity,
    zIndex,
    isVisible
  };
}

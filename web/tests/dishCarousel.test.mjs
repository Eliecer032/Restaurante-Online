import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeCarouselCard3DTransform,
  getRelativeCarouselOffset,
  prioritizeCarouselDishes,
  wrapCarouselIndex
} from '../src/utils/dishCarousel.ts';

test('prioritizeCarouselDishes filters inactive items and puts featured dishes first', () => {
  const products = [
    { id: '1', name: 'A', categoryId: 'c1', price: 10, description: '', ingredients: '', image: '', active: true, featured: false },
    { id: '2', name: 'B', categoryId: 'c1', price: 20, description: '', ingredients: '', image: '', active: false, featured: true },
    { id: '3', name: 'C', categoryId: 'c1', price: 30, description: '', ingredients: '', image: '', active: true, featured: true },
    { id: '4', name: 'D', categoryId: 'c1', price: 40, description: '', ingredients: '', image: '', active: true, featured: false }
  ];

  const ordered = prioritizeCarouselDishes(products);
  assert.deepEqual(
    ordered.map((p) => p.id),
    ['3', '1', '4']
  );
});

test('prioritizeCarouselDishes favors dishes with Firestore images inside featured and regular tiers', () => {
  const products = [
    { id: 'f_no_img', name: 'A', categoryId: 'c1', price: 10, description: '', ingredients: '', image: '', active: true, featured: true },
    { id: 'f_img', name: 'B', categoryId: 'c1', price: 20, description: '', ingredients: '', image: 'https://img/b.jpg', active: true, featured: true },
    { id: 'r_no_img', name: 'C', categoryId: 'c1', price: 30, description: '', ingredients: '', image: '', active: true, featured: false },
    { id: 'r_img', name: 'D', categoryId: 'c1', price: 40, description: '', ingredients: '', image: 'https://img/d.jpg', active: true, featured: false }
  ];

  const ordered = prioritizeCarouselDishes(products);
  assert.deepEqual(
    ordered.map((p) => p.id),
    ['f_img', 'f_no_img', 'r_img', 'r_no_img']
  );
});

test('wrapCarouselIndex and getRelativeCarouselOffset wrap circularly', () => {
  assert.equal(wrapCarouselIndex(-1, 5), 4);
  assert.equal(wrapCarouselIndex(5, 5), 0);
  assert.equal(wrapCarouselIndex(7, 5), 2);

  assert.equal(getRelativeCarouselOffset(0, 4, 5), 1);
  assert.equal(getRelativeCarouselOffset(4, 0, 5), -1);
  assert.equal(getRelativeCarouselOffset(2, 2, 5), 0);
});

test('computeCarouselCard3DTransform computes smooth 3D depth, tilt, scale, and visibility', () => {
  const center = computeCarouselCard3DTransform(0, 5);
  assert.equal(center.scale, 1);
  assert.equal(center.rotateYDeg, 0);
  assert.equal(center.translateZPx, 40);
  assert.equal(center.opacity, 1);
  assert.equal(center.isVisible, true);

  const right = computeCarouselCard3DTransform(1, 5);
  assert.ok(right.scale < center.scale);
  assert.ok(right.rotateYDeg < 0);
  assert.ok(right.translateZPx < 0);
  assert.ok(right.zIndex < center.zIndex);
  assert.equal(right.isVisible, true);

  const left = computeCarouselCard3DTransform(-1, 5);
  assert.ok(left.rotateYDeg > 0);

  const far = computeCarouselCard3DTransform(3, 7);
  assert.equal(far.isVisible, false);
});


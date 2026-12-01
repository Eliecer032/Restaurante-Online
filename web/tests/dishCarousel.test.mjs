import assert from 'node:assert/strict';
import test from 'node:test';
import {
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

test('wrapCarouselIndex and getRelativeCarouselOffset wrap circularly', () => {
  assert.equal(wrapCarouselIndex(-1, 5), 4);
  assert.equal(wrapCarouselIndex(5, 5), 0);
  assert.equal(wrapCarouselIndex(7, 5), 2);

  assert.equal(getRelativeCarouselOffset(0, 4, 5), 1);
  assert.equal(getRelativeCarouselOffset(4, 0, 5), -1);
  assert.equal(getRelativeCarouselOffset(2, 2, 5), 0);
});

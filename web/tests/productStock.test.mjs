import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_LOW_STOCK_THRESHOLD,
  getProductStockStatus,
  isLowStockProduct,
  isOutOfStockProduct,
  normalizeLowStockThreshold,
  normalizeStock
} from '../src/utils/productStock.ts';

test('normalizeStock treats null/undefined/NaN as null and floors negatives to 0', () => {
  assert.equal(normalizeStock(undefined), null);
  assert.equal(normalizeStock(null), null);
  assert.equal(normalizeStock(Number.NaN), null);
  assert.equal(normalizeStock(-3), 0);
  assert.equal(normalizeStock(4.8), 4);
});

test('normalizeLowStockThreshold defaults to 5 for invalid/non-positive values and floors positives', () => {
  assert.equal(normalizeLowStockThreshold(undefined), DEFAULT_LOW_STOCK_THRESHOLD);
  assert.equal(normalizeLowStockThreshold(0), DEFAULT_LOW_STOCK_THRESHOLD);
  assert.equal(normalizeLowStockThreshold(-2), DEFAULT_LOW_STOCK_THRESHOLD);
  assert.equal(normalizeLowStockThreshold(3.9), 3);
});

test('getProductStockStatus distinguishes unlimited, ok, low, and out states', () => {
  assert.equal(getProductStockStatus({ active: true, stock: null }), 'unlimited');
  assert.equal(
    getProductStockStatus({ active: true, stock: 12, lowStockThreshold: 5 }),
    'ok'
  );
  assert.equal(
    getProductStockStatus({ active: true, stock: 5, lowStockThreshold: 5 }),
    'low'
  );
  assert.equal(
    getProductStockStatus({ active: true, stock: 1, lowStockThreshold: 3 }),
    'low'
  );
  assert.equal(
    getProductStockStatus({ active: true, stock: 0, lowStockThreshold: 5 }),
    'out'
  );
  assert.equal(
    getProductStockStatus({ active: false, stock: 10, lowStockThreshold: 5 }),
    'out'
  );
});

test('isLowStockProduct and isOutOfStockProduct reflect stock alert boundaries', () => {
  assert.equal(isLowStockProduct({ active: true, stock: 2, lowStockThreshold: 4 }), true);
  assert.equal(isLowStockProduct({ active: true, stock: 6, lowStockThreshold: 4 }), false);
  assert.equal(isLowStockProduct({ active: true, stock: 0, lowStockThreshold: 4 }), false);
  assert.equal(isOutOfStockProduct({ active: true, stock: 0 }), true);
  assert.equal(isOutOfStockProduct({ active: true, stock: null }), false);
});

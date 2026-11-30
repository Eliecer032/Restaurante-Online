import assert from 'node:assert/strict';
import test from 'node:test';
import {
  aggregateDailySalesLastMonth,
  aggregatePopularProductsLastMonth,
  summarizeLastMonth
} from '../src/utils/salesAnalytics.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const REF_NOW = new Date(2026, 10, 28, 15, 30, 0, 0).getTime();

const sampleOrders = [
  {
    id: 'o1',
    code: '0001',
    customer: 'Ana',
    phone: '3001112233',
    deliveryType: 'mesa',
    tableNumber: 2,
    address: 'Mesa #2',
    paymentMethod: 'Efectivo',
    notes: '',
    items: [
      { id: 'p3', name: 'Lomo al trapo', price: 42000, quantity: 2 },
      { id: 'p10', name: 'Limonada de hierbabuena', price: 9000, quantity: 2 }
    ],
    subtotal: 102000,
    deliveryCost: 0,
    total: 102000,
    status: 'ENTREGADO',
    createdAt: REF_NOW - 1 * DAY_MS
  },
  {
    id: 'o2',
    code: '0002',
    customer: 'Luis',
    phone: '3002223344',
    deliveryType: 'domicilio',
    address: 'Calle 10',
    paymentMethod: 'Nequi',
    notes: '',
    items: [
      { id: 'p10', name: 'Limonada de hierbabuena', price: 9000, quantity: 3 },
      { id: 'p5', name: 'Salmón a las finas hierbas', price: 46000, quantity: 1 }
    ],
    subtotal: 73000,
    deliveryCost: 6000,
    total: 79000,
    status: 'CONFIRMADO',
    createdAt: REF_NOW
  },
  {
    id: 'o3_cancelled',
    code: '0003',
    customer: 'Pedro',
    phone: '3003334455',
    deliveryType: 'recoger',
    address: 'Recoger',
    paymentMethod: 'Efectivo',
    notes: '',
    items: [{ id: 'p3', name: 'Lomo al trapo', price: 42000, quantity: 10 }],
    subtotal: 420000,
    deliveryCost: 0,
    total: 420000,
    status: 'CANCELADO',
    createdAt: REF_NOW
  },
  {
    id: 'o4_old',
    code: '0004',
    customer: 'Marta',
    phone: '3004445566',
    deliveryType: 'domicilio',
    address: 'Calle 50',
    paymentMethod: 'Efectivo',
    notes: '',
    items: [{ id: 'p5', name: 'Salmón a las finas hierbas', price: 46000, quantity: 8 }],
    subtotal: 368000,
    deliveryCost: 6000,
    total: 374000,
    status: 'ENTREGADO',
    createdAt: REF_NOW - 45 * DAY_MS
  }
];

test('aggregateDailySalesLastMonth generates 30 continuous days and excludes cancelled or older orders', () => {
  const series = aggregateDailySalesLastMonth(sampleOrders, 30, REF_NOW);
  assert.equal(series.length, 30);
  const yesterday = series[series.length - 2];
  const today = series[series.length - 1];
  assert.equal(yesterday.total, 102000);
  assert.equal(yesterday.orderCount, 1);
  assert.equal(today.total, 79000);
  assert.equal(today.orderCount, 1);
  const sum = series.reduce((acc, point) => acc + point.total, 0);
  assert.equal(sum, 181000);
});

test('aggregatePopularProductsLastMonth ranks dishes by units or revenue within last 30 days', () => {
  const byQty = aggregatePopularProductsLastMonth(sampleOrders, 7, 30, REF_NOW, 'quantity');
  assert.equal(byQty.length, 3);
  assert.equal(byQty[0].name, 'Limonada de hierbabuena');
  assert.equal(byQty[0].quantity, 5);
  assert.equal(byQty[1].name, 'Lomo al trapo');
  assert.equal(byQty[1].quantity, 2);

  const byRevenue = aggregatePopularProductsLastMonth(sampleOrders, 7, 30, REF_NOW, 'revenue');
  assert.equal(byRevenue[0].name, 'Lomo al trapo');
  assert.equal(byRevenue[0].revenue, 84000);
});

test('summarizeLastMonth calculates KPIs for valid orders in the last 30 days', () => {
  const summary = summarizeLastMonth(sampleOrders, 30, REF_NOW);
  assert.equal(summary.totalRevenue, 181000);
  assert.equal(summary.totalOrders, 2);
  assert.equal(summary.totalUnitsSold, 8);
  assert.equal(summary.averageOrder, 90500);
  assert.equal(summary.activeDays, 2);
  assert.equal(summary.bestDay?.total, 102000);
  assert.equal(summary.topProduct?.name, 'Limonada de hierbabuena');
});

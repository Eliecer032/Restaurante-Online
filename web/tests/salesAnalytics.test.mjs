import assert from 'node:assert/strict';
import test from 'node:test';
import {
  aggregateDailySalesInRange,
  aggregateDailySalesLastMonth,
  aggregateDailySalesLastWeek,
  aggregatePopularProductsInRange,
  aggregatePopularProductsLastMonth,
  buildSalesCsvContent,
  buildSalesCsvFilename,
  resolveAnalyticsDateRange,
  summarizeAnalyticsInRange,
  summarizeLastMonth,
  summarizeLastWeek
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

test('aggregateDailySalesLastWeek generates 7 continuous days with weekday labels and excludes cancelled or older orders', () => {
  const extendedOrders = [
    ...sampleOrders,
    {
      ...sampleOrders[0],
      id: 'o5_prev_week',
      code: '0005',
      total: 90500,
      status: 'ENTREGADO',
      createdAt: REF_NOW - 8 * DAY_MS
    }
  ];

  const series = aggregateDailySalesLastWeek(extendedOrders, REF_NOW);
  assert.equal(series.length, 7);
  assert.match(series[6].label, /^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+ 28$/);
  assert.equal(series[5].total, 102000);
  assert.equal(series[5].orderCount, 1);
  assert.equal(series[6].total, 79000);
  assert.equal(series[6].orderCount, 1);
  const sum = series.reduce((acc, point) => acc + point.total, 0);
  assert.equal(sum, 181000);
});

test('summarizeLastWeek computes 7-day totals, daily average, best day, and week-over-week change', () => {
  const extendedOrders = [
    ...sampleOrders,
    {
      ...sampleOrders[0],
      id: 'o5_prev_week',
      code: '0005',
      total: 90500,
      status: 'ENTREGADO',
      createdAt: REF_NOW - 9 * DAY_MS
    }
  ];

  const summary = summarizeLastWeek(extendedOrders, REF_NOW);
  assert.equal(summary.totalRevenue, 181000);
  assert.equal(summary.previousWeekRevenue, 90500);
  assert.equal(summary.changePct, 100);
  assert.equal(summary.totalOrders, 2);
  assert.equal(summary.activeDays, 2);
  assert.equal(Math.round(summary.averageDailyRevenue), Math.round(181000 / 7));
  assert.equal(summary.bestDay?.total, 102000);
});

test('resolveAnalyticsDateRange handles custom start/end dates and swaps inverted bounds cleanly', () => {
  const normal = resolveAnalyticsDateRange(sampleOrders, '2026-11-26', '2026-11-28', 30, REF_NOW);
  assert.equal(normal.isCustomRange, true);
  assert.equal(normal.dayCount, 3);
  assert.equal(normal.startDateStr, '2026-11-26');
  assert.equal(normal.endDateStr, '2026-11-28');

  const inverted = resolveAnalyticsDateRange(sampleOrders, '2026-11-28', '2026-11-26', 30, REF_NOW);
  assert.equal(inverted.startDateStr, '2026-11-26');
  assert.equal(inverted.endDateStr, '2026-11-28');
  assert.equal(inverted.dayCount, 3);
});

test('aggregateDailySalesInRange, aggregatePopularProductsInRange, and summarizeAnalyticsInRange scope metrics to custom dates', () => {
  // Include o4_old (~Oct 14, 2026) and exclude November orders by scoping to October
  const octSeries = aggregateDailySalesInRange(
    sampleOrders,
    '2026-10-01',
    '2026-10-31',
    30,
    REF_NOW
  );
  assert.equal(octSeries.length, 31);
  assert.equal(
    octSeries.reduce((acc, day) => acc + day.total, 0),
    374000
  );

  const octSummary = summarizeAnalyticsInRange(
    sampleOrders,
    '2026-10-01',
    '2026-10-31',
    30,
    REF_NOW
  );
  assert.equal(octSummary.isCustomRange, true);
  assert.equal(octSummary.totalRevenue, 374000);
  assert.equal(octSummary.totalOrders, 1);
  assert.equal(octSummary.dayCount, 31);
  assert.equal(octSummary.topProduct?.name, 'Salmón a las finas hierbas');

  const octProducts = aggregatePopularProductsInRange(
    sampleOrders,
    '2026-10-01',
    '2026-10-31',
    7,
    30,
    REF_NOW,
    'quantity'
  );
  assert.equal(octProducts.length, 1);
  assert.equal(octProducts[0].quantity, 8);
});

test('buildSalesCsvContent generates UTF-8 BOM Excel/Sheets-compatible CSV excluding cancelled orders and escaping formulas', () => {
  const customOrders = [
    {
      ...sampleOrders[0],
      notes: '=SUM(A1:A2), sin cebolla "extra"'
    },
    sampleOrders[1],
    sampleOrders[2] // CANCELADO -> excluded
  ];

  const csv = buildSalesCsvContent(customOrders, '$');
  assert.equal(csv.startsWith('\uFEFFFecha,Hora,Codigo,Estado,Servicio,'), true);
  const lines = csv.slice(1).split('\r\n');
  assert.equal(lines.length, 3); // header + 2 valid orders
  assert.match(lines[1], /#0001/);
  assert.match(lines[1], /'=SUM\(A1:A2\)/);
  assert.match(lines[1], /""extra""/);
  assert.match(lines[2], /#0002/);
  assert.equal(lines.some((line) => line.includes('#0003')), false);

  const filename = buildSalesCsvFilename('Cocina & Sazón', '2026-11-01', '2026-11-28');
  assert.equal(filename, 'ventas-cocina-sazon-2026-11-01_a_2026-11-28.csv');
});



import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectStatusUpdatedOrders,
  filterOrderHistory,
  filterOrdersByDateRange,
  getOrderCardStatusPulseClass,
  getOrderResolutionTimestamp,
  getOrderStatusPulseVariant,
  isHistoricalOrder,
  summarizeOrderHistory,
  summarizePendingAttentionOrders
} from '../src/utils/orderFilters.ts';

function localDayMs(year, month, day, hour = 12, minute = 0) {
  return new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
}

const sampleOrders = [
  {
    id: 'ord_pending',
    code: '1001',
    customer: 'Pedro activo',
    phone: '3001112222',
    deliveryType: 'domicilio',
    address: 'Calle 1',
    paymentMethod: 'Efectivo',
    notes: '',
    items: [{ id: 'p1', name: 'Ajiaco', price: 30000, quantity: 1 }],
    subtotal: 30000,
    deliveryCost: 5000,
    total: 35000,
    status: 'PENDIENTE',
    createdAt: localDayMs(2026, 12, 5, 13, 0)
  },
  {
    id: 'ord_delivered_early',
    code: '1002',
    customer: 'Laura Gómez',
    phone: '3112223344',
    deliveryType: 'mesa',
    tableNumber: 3,
    address: 'Mesa #3',
    paymentMethod: 'Nequi',
    notes: '',
    items: [{ id: 'p2', name: 'Salmón', price: 40000, quantity: 1 }],
    subtotal: 40000,
    deliveryCost: 0,
    total: 40000,
    status: 'ENTREGADO',
    createdAt: localDayMs(2026, 12, 1, 12, 30),
    statusHistory: [
      { status: 'PENDIENTE', changedAt: localDayMs(2026, 12, 1, 12, 30) },
      { status: 'ENTREGADO', changedAt: localDayMs(2026, 12, 1, 13, 15) }
    ]
  },
  {
    id: 'ord_cancelled_mid',
    code: '1003',
    customer: 'Andrés Díaz',
    phone: '3209998877',
    deliveryType: 'recoger',
    address: '',
    paymentMethod: 'Efectivo',
    notes: 'Cliente canceló por demora',
    items: [{ id: 'p3', name: 'Lomo', price: 45000, quantity: 1 }],
    subtotal: 45000,
    deliveryCost: 0,
    total: 45000,
    status: 'CANCELADO',
    createdAt: localDayMs(2026, 12, 3, 19, 0),
    statusHistory: [
      { status: 'PENDIENTE', changedAt: localDayMs(2026, 12, 3, 19, 0) },
      { status: 'CANCELADO', changedAt: localDayMs(2026, 12, 3, 19, 10) }
    ]
  },
  {
    id: 'ord_delivered_latest',
    code: '1004',
    customer: 'Sofía Martínez',
    phone: '3157776655',
    deliveryType: 'domicilio',
    address: 'Av 9 #45-10',
    paymentMethod: 'Tarjeta',
    notes: '',
    items: [{ id: 'p4', name: 'Cazuela', price: 52000, quantity: 1 }],
    subtotal: 52000,
    deliveryCost: 6000,
    total: 58000,
    status: 'ENTREGADO',
    createdAt: localDayMs(2026, 12, 6, 14, 0),
    statusHistory: [
      { status: 'PENDIENTE', changedAt: localDayMs(2026, 12, 6, 14, 0) },
      { status: 'ENTREGADO', changedAt: localDayMs(2026, 12, 6, 14, 45) }
    ]
  }
];

test('isHistoricalOrder returns true only for ENTREGADO and CANCELADO orders', () => {
  assert.equal(isHistoricalOrder({ status: 'ENTREGADO' }), true);
  assert.equal(isHistoricalOrder({ status: 'CANCELADO' }), true);
  assert.equal(isHistoricalOrder({ status: 'PENDIENTE' }), false);
  assert.equal(isHistoricalOrder({ status: 'CONFIRMADO' }), false);
  assert.equal(isHistoricalOrder({ status: 'PREPARACION' }), false);
  assert.equal(isHistoricalOrder({ status: 'CAMINO' }), false);
});

test('getOrderResolutionTimestamp uses matching statusHistory entry or falls back to createdAt', () => {
  assert.equal(
    getOrderResolutionTimestamp(sampleOrders[1]),
    localDayMs(2026, 12, 1, 13, 15)
  );
  assert.equal(
    getOrderResolutionTimestamp({
      ...sampleOrders[1],
      statusHistory: undefined
    }),
    localDayMs(2026, 12, 1, 12, 30)
  );
});

test('filterOrderHistory excludes active orders, applies date range and sorts newest resolution first', () => {
  const allHistorical = filterOrderHistory(sampleOrders);
  assert.deepEqual(
    allHistorical.map((o) => o.id),
    ['ord_delivered_latest', 'ord_cancelled_mid', 'ord_delivered_early']
  );

  const ranged = filterOrderHistory(sampleOrders, {
    startDate: '2026-12-02',
    endDate: '2026-12-06'
  });
  assert.deepEqual(
    ranged.map((o) => o.id),
    ['ord_delivered_latest', 'ord_cancelled_mid']
  );

  // Inverted range should still resolve inclusively
  const swapped = filterOrdersByDateRange(sampleOrders, '2026-12-06', '2026-12-02');
  assert.equal(swapped.some((o) => o.id === 'ord_delivered_early'), false);
  assert.equal(swapped.some((o) => o.id === 'ord_cancelled_mid'), true);
});

test('filterOrderHistory supports status and customer/code search filters', () => {
  const onlyCancelled = filterOrderHistory(sampleOrders, { statusFilter: 'CANCELADO' });
  assert.deepEqual(
    onlyCancelled.map((o) => o.id),
    ['ord_cancelled_mid']
  );

  const onlyCompleted = filterOrderHistory(sampleOrders, { statusFilter: 'ENTREGADO' });
  assert.deepEqual(
    onlyCompleted.map((o) => o.id),
    ['ord_delivered_latest', 'ord_delivered_early']
  );

  const searchByCode = filterOrderHistory(sampleOrders, { searchQuery: '#1004' });
  assert.deepEqual(
    searchByCode.map((o) => o.id),
    ['ord_delivered_latest']
  );

  const searchByCustomer = filterOrderHistory(sampleOrders, { searchQuery: 'laura' });
  assert.deepEqual(
    searchByCustomer.map((o) => o.id),
    ['ord_delivered_early']
  );
});

test('summarizeOrderHistory totals completed revenue and cancelled orders separately', () => {
  const historical = filterOrderHistory(sampleOrders);
  const summary = summarizeOrderHistory(historical);
  assert.equal(summary.totalCount, 3);
  assert.equal(summary.completedCount, 2);
  assert.equal(summary.cancelledCount, 1);
  assert.equal(summary.completedRevenue, 98000);
  assert.equal(summary.cancelledTotal, 45000);
});

test('detectStatusUpdatedOrders identifies only existing orders whose status changed', () => {
  const prev = new Map([
    ['ord_pending', 'PENDIENTE'],
    ['ord_delivered_early', 'ENTREGADO']
  ]);
  const next = [
    { id: 'ord_pending', status: 'CONFIRMADO' },
    { id: 'ord_delivered_early', status: 'ENTREGADO' },
    { id: 'ord_brand_new', status: 'PENDIENTE' }
  ];

  assert.deepEqual(detectStatusUpdatedOrders(prev, next), [
    { id: 'ord_pending', status: 'CONFIRMADO' }
  ]);
});

test('getOrderStatusPulseVariant and getOrderCardStatusPulseClass alternate waves for repeat updates', () => {
  assert.equal(getOrderStatusPulseVariant('PREPARACION'), 'active');
  assert.equal(getOrderStatusPulseVariant('ENTREGADO'), 'delivered');
  assert.equal(getOrderStatusPulseVariant('CANCELADO'), 'cancelled');
  assert.equal(getOrderCardStatusPulseClass(undefined), '');

  const wave1 = getOrderCardStatusPulseClass({ status: 'CONFIRMADO', pulseSeq: 1 });
  const wave2 = getOrderCardStatusPulseClass({ status: 'ENTREGADO', pulseSeq: 2 });
  assert.equal(wave1, 'is-status-updated-pulse is-status-pulse-active is-status-pulse-b');
  assert.equal(wave2, 'is-status-updated-pulse is-status-pulse-delivered is-status-pulse-a');
});

test('summarizePendingAttentionOrders counts pending vs in-progress orders and finds latest pending', () => {
  const mixed = [
    ...sampleOrders,
    {
      ...sampleOrders[0],
      id: 'ord_pending_newer',
      code: '1009',
      customer: 'Mateo Rojas',
      status: 'PENDIENTE',
      createdAt: localDayMs(2026, 12, 7, 18, 15)
    },
    {
      ...sampleOrders[0],
      id: 'ord_preparing',
      code: '1010',
      customer: 'Elena Castro',
      status: 'PREPARACION',
      createdAt: localDayMs(2026, 12, 7, 17, 50)
    }
  ];

  const summary = summarizePendingAttentionOrders(mixed);
  assert.equal(summary.pendingCount, 2);
  assert.equal(summary.inProgressCount, 1);
  assert.equal(summary.totalActiveCount, 3);
  assert.equal(summary.latestPendingOrder?.id, 'ord_pending_newer');

  const emptySummary = summarizePendingAttentionOrders([]);
  assert.equal(emptySummary.pendingCount, 0);
  assert.equal(emptySummary.latestPendingOrder, null);
});



import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeTableHeatmap,
  estimateOrderOccupancyMinutes,
  formatDurationMinutes
} from '../src/utils/tableAnalytics.ts';

const NOW = 1_700_000_000_000;
const MIN = 60_000;

const sampleOrders = [
  {
    id: 'o1',
    code: '0001',
    customer: 'Mesa 1 - Turno 1',
    phone: '3001112233',
    deliveryType: 'mesa',
    tableNumber: 1,
    address: 'Mesa #1',
    paymentMethod: 'Efectivo',
    notes: '',
    items: [],
    subtotal: 30000,
    deliveryCost: 0,
    total: 30000,
    status: 'ENTREGADO',
    createdAt: NOW - 120 * MIN,
    statusHistory: [
      { status: 'PENDIENTE', changedAt: NOW - 120 * MIN },
      { status: 'ENTREGADO', changedAt: NOW - 90 * MIN }
    ]
  },
  {
    id: 'o2',
    code: '0002',
    customer: 'Mesa 1 - Turno 2',
    phone: '3001112244',
    deliveryType: 'mesa',
    tableNumber: 1,
    address: 'Mesa #1',
    paymentMethod: 'Nequi',
    notes: '',
    items: [],
    subtotal: 45000,
    deliveryCost: 0,
    total: 45000,
    status: 'ENTREGADO',
    createdAt: NOW - 80 * MIN,
    statusHistory: [
      { status: 'PENDIENTE', changedAt: NOW - 80 * MIN },
      { status: 'ENTREGADO', changedAt: NOW - 30 * MIN }
    ]
  },
  {
    id: 'o3',
    code: '0003',
    customer: 'Mesa 2 - Largo',
    phone: '3001112255',
    deliveryType: 'mesa',
    tableNumber: 2,
    address: 'Mesa #2',
    paymentMethod: 'Efectivo',
    notes: '',
    items: [],
    subtotal: 60000,
    deliveryCost: 0,
    total: 60000,
    status: 'PREPARACION',
    createdAt: NOW - 75 * MIN,
    statusHistory: [{ status: 'PENDIENTE', changedAt: NOW - 75 * MIN }]
  },
  {
    id: 'o4',
    code: '0004',
    customer: 'Mesa 3 - Cancelado',
    phone: '3001112266',
    deliveryType: 'mesa',
    tableNumber: 3,
    address: 'Mesa #3',
    paymentMethod: 'Efectivo',
    notes: '',
    items: [],
    subtotal: 20000,
    deliveryCost: 0,
    total: 20000,
    status: 'CANCELADO',
    createdAt: NOW - 40 * MIN,
    statusHistory: [{ status: 'PENDIENTE', changedAt: NOW - 40 * MIN }]
  }
];

test('estimateOrderOccupancyMinutes computes delivered and active durations while excluding cancelled', () => {
  assert.equal(estimateOrderOccupancyMinutes(sampleOrders[0], NOW), 30);
  assert.equal(estimateOrderOccupancyMinutes(sampleOrders[1], NOW), 50);
  assert.equal(estimateOrderOccupancyMinutes(sampleOrders[2], NOW), 75);
  assert.equal(estimateOrderOccupancyMinutes(sampleOrders[3], NOW), null);
});

test('computeTableHeatmap scores rotation and occupancy across tables', () => {
  const rotationSummary = computeTableHeatmap(sampleOrders, 4, 'rotation', '30d', NOW);
  assert.equal(rotationSummary.tableCount, 4);
  assert.equal(rotationSummary.occupiedCount, 1);
  assert.equal(rotationSummary.freeCount, 3);
  assert.equal(rotationSummary.totalRotations, 3);
  assert.equal(rotationSummary.busiestTableNumber, 1);
  assert.equal(rotationSummary.longestStayTableNumber, 2);

  const mesa1 = rotationSummary.tables[0];
  assert.equal(mesa1.totalOrders, 2);
  assert.equal(mesa1.avgOccupancyMinutes, 40);
  assert.equal(mesa1.heatLevel, 'peak');
  assert.equal(mesa1.isOccupied, false);

  const mesa2 = rotationSummary.tables[1];
  assert.equal(mesa2.isOccupied, true);
  assert.equal(mesa2.activeOrder?.code, '0003');
  assert.equal(mesa2.avgOccupancyMinutes, 75);
  assert.equal(mesa2.heatLevel, 'medium');

  const mesa3 = rotationSummary.tables[2];
  assert.equal(mesa3.totalOrders, 0);
  assert.equal(mesa3.heatLevel, 'idle');

  const occupancySummary = computeTableHeatmap(sampleOrders, 4, 'occupancy', '30d', NOW);
  assert.equal(occupancySummary.tables[1].heatLevel, 'peak');
  assert.equal(occupancySummary.tables[0].heatLevel, 'medium');
});

test('formatDurationMinutes formats minutes and hours cleanly', () => {
  assert.equal(formatDurationMinutes(null), '—');
  assert.equal(formatDurationMinutes(42), '42 min');
  assert.equal(formatDurationMinutes(75), '1h 15m');
  assert.equal(formatDurationMinutes(120), '2h');
});

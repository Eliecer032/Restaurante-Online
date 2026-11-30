import assert from 'node:assert/strict';
import test from 'node:test';
import {
  findOrdersForClient,
  getClientOrderStatusCopy,
  isActiveOrderStatus,
  normalizeOrderLookupQuery
} from '../src/utils/orderLookup.ts';

const sampleOrders = [
  {
    id: 'ord_1',
    code: '0001',
    customer: 'Carlos Pérez',
    phone: '+57 300 111 2233',
    deliveryType: 'domicilio',
    address: 'Calle 10 #20-30',
    paymentMethod: 'Efectivo',
    notes: '',
    items: [{ id: 'p1', name: 'Ajiaco', price: 32000, quantity: 1 }],
    subtotal: 32000,
    deliveryCost: 6000,
    total: 38000,
    status: 'PREPARACION',
    createdAt: 1000
  },
  {
    id: 'ord_2',
    code: '0002',
    customer: 'Laura Gómez',
    phone: '3119998877',
    deliveryType: 'mesa',
    tableNumber: 4,
    address: 'Mesa #4',
    paymentMethod: 'Nequi',
    notes: '',
    items: [{ id: 'p2', name: 'Lomo', price: 42000, quantity: 1 }],
    subtotal: 42000,
    deliveryCost: 0,
    total: 42000,
    status: 'CAMINO',
    createdAt: 2000
  },
  {
    id: 'ord_3',
    code: '0003',
    customer: 'Mario Ruiz',
    phone: '3205556677',
    deliveryType: 'recoger',
    address: '',
    paymentMethod: 'Efectivo',
    notes: '',
    items: [{ id: 'p3', name: 'Salmón', price: 38000, quantity: 1 }],
    subtotal: 38000,
    deliveryCost: 0,
    total: 38000,
    status: 'ENTREGADO',
    createdAt: 3000
  }
];

test('normalizeOrderLookupQuery strips leading hash and trims spaces', () => {
  assert.equal(normalizeOrderLookupQuery('  #0001 '), '0001');
  assert.equal(normalizeOrderLookupQuery('3001112233'), '3001112233');
});

test('findOrdersForClient prioritizes active tracked orders and matches by code or phone', () => {
  const initial = findOrdersForClient(sampleOrders, ['ord_3', 'ord_1'], '');
  assert.equal(initial.trackedOrders.length, 2);
  assert.equal(initial.activeOrder?.id, 'ord_1');

  const byCode = findOrdersForClient(sampleOrders, [], '#0002');
  assert.equal(byCode.searchMatches.length, 1);
  assert.equal(byCode.activeOrder?.id, 'ord_2');

  const byPhone = findOrdersForClient(sampleOrders, [], '9998877');
  assert.equal(byPhone.searchMatches.length, 1);
  assert.equal(byPhone.activeOrder?.id, 'ord_2');
});

test('getClientOrderStatusCopy tailors CAMINO copy for mesa, recoger, and domicilio', () => {
  const mesaCopy = getClientOrderStatusCopy(sampleOrders[1]);
  assert.match(mesaCopy.headline, /Mesa #4/);
  assert.equal(mesaCopy.progressPercent, 85);

  const pickupCopy = getClientOrderStatusCopy({
    ...sampleOrders[2],
    status: 'CAMINO'
  });
  assert.match(pickupCopy.headline, /Listo para recoger/i);

  assert.equal(isActiveOrderStatus('PREPARACION'), true);
  assert.equal(isActiveOrderStatus('ENTREGADO'), false);
  assert.equal(isActiveOrderStatus('CANCELADO'), false);
});

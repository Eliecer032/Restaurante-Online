import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildOrderNotificationPayload,
  buildPendingReminderNotificationPayload,
  canReceiveBackgroundPush,
  describePushConfigurationSummary,
  formatAdminTabTitle,
  formatPushPermissionLabel,
  formatServiceWorkerStateLabel,
  urlBase64ToUint8Array
} from '../src/utils/webPushNotifications.ts';

const baseOrder = {
  id: 'ord_101',
  code: '0101',
  customer: 'Ana Torres',
  phone: '+573001112233',
  deliveryType: 'mesa',
  tableNumber: 7,
  address: 'Mesa #7',
  paymentMethod: 'Efectivo',
  notes: '',
  items: [
    { id: 'p1', name: 'Bandeja Paisa', price: 36000, quantity: 2 },
    { id: 'p2', name: 'Limonada', price: 8000, quantity: 1 }
  ],
  subtotal: 80000,
  deliveryCost: 0,
  total: 80000,
  status: 'PENDIENTE',
  createdAt: 1700000000000
};

test('buildOrderNotificationPayload formats single mesa and batch order payloads cleanly', () => {
  const single = buildOrderNotificationPayload([baseOrder], '$');
  assert.equal(single.title, '¡Nuevo pedido #0101!');
  assert.match(single.body, /Ana Torres/);
  assert.match(single.body, /Mesa #7/);
  assert.match(single.body, /2x Bandeja Paisa/);
  assert.equal(single.tag, 'ro-order-ord_101');
  assert.equal(single.orderId, 'ord_101');

  const secondOrder = {
    ...baseOrder,
    id: 'ord_102',
    code: '0102',
    customer: 'Luis Díaz',
    deliveryType: 'domicilio',
    tableNumber: null
  };
  const batch = buildOrderNotificationPayload([baseOrder, secondOrder], '$');
  assert.equal(batch.title, '¡2 nuevos pedidos recibidos!');
  assert.match(batch.body, /#0101/);
  assert.match(batch.body, /1 más/);
});

test('formatAdminTabTitle adds unread count badge and restores clean title when zero', () => {
  assert.equal(formatAdminTabTitle('Restaurante', 0, '0101'), 'Restaurante');
  assert.equal(
    formatAdminTabTitle('Restaurante', 3, '0105'),
    '(3) ¡Nuevo pedido #0105! · Restaurante'
  );
});

test('formatPushPermissionLabel reflects permission and toggle state', () => {
  assert.equal(formatPushPermissionLabel('unsupported', true), 'No compatible');
  assert.equal(formatPushPermissionLabel('denied', true), 'Bloqueadas en navegador');
  assert.equal(formatPushPermissionLabel('default', true), 'Permiso pendiente');
  assert.equal(formatPushPermissionLabel('granted', true), 'Activas (2.º plano)');
  assert.equal(formatPushPermissionLabel('granted', false), 'Pausadas');
});

test('urlBase64ToUint8Array decodes URL-safe base64 VAPID keys into bytes', () => {
  const bytes = urlBase64ToUint8Array('SGVsbG8td29ybGRfIQ');
  assert.ok(bytes instanceof Uint8Array);
  assert.equal(bytes.length, 13);
  assert.equal(Buffer.from(bytes).toString('utf8'), 'Hello-world_!');
});

test('canReceiveBackgroundPush requires granted permission, enabled flag, and active SW registration', () => {
  assert.equal(canReceiveBackgroundPush('granted', true, true), true);
  assert.equal(canReceiveBackgroundPush('granted', false, true), false);
  assert.equal(canReceiveBackgroundPush('granted', true, false), false);
  assert.equal(canReceiveBackgroundPush('default', true, true), false);
  assert.equal(canReceiveBackgroundPush('denied', true, true), false);
});

test('formatServiceWorkerStateLabel maps all Service Worker lifecycle states', () => {
  assert.equal(formatServiceWorkerStateLabel('active'), 'Activo en segundo plano');
  assert.equal(formatServiceWorkerStateLabel('waiting'), 'Pendiente de activación');
  assert.equal(formatServiceWorkerStateLabel('installing'), 'Instalando...');
  assert.equal(formatServiceWorkerStateLabel('unregistered'), 'Sin registrar');
  assert.equal(formatServiceWorkerStateLabel('unsupported'), 'No compatible');
});

test('describePushConfigurationSummary summarizes supported, denied, pending, paused, and active states', () => {
  const activeSnapshot = {
    supported: true,
    registered: true,
    state: 'active',
    scope: 'https://example.com/',
    hasPushSubscription: false,
    scriptUrl: 'https://example.com/sw.js'
  };

  const active = describePushConfigurationSummary(activeSnapshot, 'granted', true);
  assert.equal(active.ready, true);
  assert.equal(active.badgeTone, 'active');

  const paused = describePushConfigurationSummary(activeSnapshot, 'granted', false);
  assert.equal(paused.ready, false);
  assert.equal(paused.badgeTone, 'paused');

  const blocked = describePushConfigurationSummary(activeSnapshot, 'denied', true);
  assert.equal(blocked.ready, false);
  assert.equal(blocked.badgeTone, 'blocked');

  const pending = describePushConfigurationSummary(
    { ...activeSnapshot, registered: false, state: 'unregistered' },
    'default',
    true
  );
  assert.equal(pending.ready, false);
  assert.equal(pending.badgeTone, 'pending');

  const missingSw = describePushConfigurationSummary(
    { ...activeSnapshot, registered: false, state: 'unregistered' },
    'granted',
    true
  );
  assert.equal(missingSw.ready, false);
  assert.equal(missingSw.badgeTone, 'pending');

  const unsupported = describePushConfigurationSummary(
    { ...activeSnapshot, supported: false, registered: false, state: 'unsupported' },
    'unsupported',
    true
  );
  assert.equal(unsupported.ready, false);
  assert.equal(unsupported.badgeTone, 'unsupported');
});

test('buildPendingReminderNotificationPayload formats single and multiple unconfirmed orders', () => {
  const single = buildPendingReminderNotificationPayload([baseOrder], '$');
  assert.equal(single.title, '¡Falta 1 pedido por confirmar!');
  assert.match(single.body, /#0101/);
  assert.match(single.body, /Ana Torres/);
  assert.equal(single.tag, 'ro-pending-unconfirmed-reminder');

  const multi = buildPendingReminderNotificationPayload(
    [baseOrder, { ...baseOrder, id: 'ord_102', code: '0102' }],
    '$'
  );
  assert.equal(multi.title, '¡Faltan 2 pedidos por confirmar!');
  assert.match(multi.body, /Más antiguo: #0101/);
});



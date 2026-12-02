/* Service Worker for Admin Web Push & Background Order Alerts */

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

function buildNotificationOptions(payload) {
  const title = payload && payload.title ? String(payload.title) : '¡Nuevo pedido recibido!';
  const body =
    payload && payload.body
      ? String(payload.body)
      : 'Tienes un nuevo pedido pendiente en el panel administrativo.';
  const orderId = payload && payload.orderId ? String(payload.orderId) : '';
  const orderCode = payload && payload.orderCode ? String(payload.orderCode) : '';
  const tag =
    payload && payload.tag
      ? String(payload.tag)
      : orderId
      ? `ro-order-${orderId}`
      : 'ro-admin-new-order';
  const url = payload && payload.url ? String(payload.url) : './';

  return {
    title,
    options: {
      body,
      icon: './push-icon.svg',
      badge: './push-icon.svg',
      tag,
      renotify: true,
      requireInteraction: true,
      silent: false,
      vibrate: [220, 100, 220, 100, 280],
      timestamp: Date.now(),
      data: {
        orderId,
        orderCode,
        url
      },
      actions: [
        {
          action: 'open-order',
          title: 'Ver pedido'
        }
      ]
    }
  };
}

function parsePushPayload(event) {
  if (!event.data) {
    return {};
  }

  try {
    return event.data.json();
  } catch {
    try {
      const text = event.data.text();
      return { body: text };
    } catch {
      return {};
    }
  }
}

async function broadcastToClients(message) {
  const clientsList = await self.clients.matchAll({
    type: 'window',
    includeUncontrolled: true
  });
  for (const client of clientsList) {
    client.postMessage(message);
  }
}

self.addEventListener('push', (event) => {
  const payload = parsePushPayload(event);
  const { title, options } = buildNotificationOptions(payload);

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, options),
      broadcastToClients({
        type: 'RO_PUSH_RECEIVED',
        payload
      })
    ])
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'RO_SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'RO_SHOW_ORDER_NOTIFICATION') {
    const { title, options } = buildNotificationOptions(data.payload || {});
    event.waitUntil(self.registration.showNotification(title, options));
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = (event.notification && event.notification.data) || {};
  const targetUrl = data.url || './';

  event.waitUntil(
    self.clients
      .matchAll({
        type: 'window',
        includeUncontrolled: true
      })
      .then((clientsList) => {
        for (const client of clientsList) {
          if ('focus' in client) {
            return client.focus().then((focused) => {
              const target = focused || client;
              target.postMessage({
                type: 'RO_FOCUS_ORDER',
                orderId: data.orderId || '',
                orderCode: data.orderCode || ''
              });
              return target;
            });
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});

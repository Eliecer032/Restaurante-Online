import type { Order, OrderStatus } from '../types/models';
import { DEFAULT_RESTAURANT_ID, getScopedStorageKeys } from './multiRestaurant.ts';

const MAX_TRACKED_ORDERS = 12;

export function normalizeOrderLookupQuery(raw: string): string {
  return raw.trim().replace(/^#/, '').toLowerCase();
}

function digitsOnly(raw: string): string {
  return raw.replace(/[^0-9]/g, '');
}

export function loadTrackedOrderIds(restaurantId: string = DEFAULT_RESTAURANT_ID): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const key = getScopedStorageKeys(restaurantId).trackedOrderIds;
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

export function saveTrackedOrderId(
  orderId: string,
  existing?: string[],
  restaurantId: string = DEFAULT_RESTAURANT_ID
): string[] {
  const cleanId = orderId.trim();
  const base = existing ?? loadTrackedOrderIds(restaurantId);
  if (!cleanId) return base;
  const next = [cleanId, ...base.filter((id) => id !== cleanId)].slice(0, MAX_TRACKED_ORDERS);
  if (typeof window !== 'undefined') {
    try {
      const key = getScopedStorageKeys(restaurantId).trackedOrderIds;
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

export function isActiveOrderStatus(status: OrderStatus): boolean {
  return status !== 'ENTREGADO' && status !== 'CANCELADO';
}

export function findOrdersForClient(
  orders: Order[],
  trackedOrderIds: string[],
  query: string
): {
  trackedOrders: Order[];
  searchMatches: Order[];
  activeOrder: Order | null;
} {
  const sorted = [...orders].sort((a, b) => b.createdAt - a.createdAt);
  const trackedSet = new Set(trackedOrderIds);
  const trackedOrders = sorted.filter((order) => trackedSet.has(order.id));

  const cleanQuery = normalizeOrderLookupQuery(query);
  const queryDigits = digitsOnly(query);

  const searchMatches = !cleanQuery
    ? []
    : sorted.filter((order) => {
        const cleanCode = order.code.trim().toLowerCase();
        if (cleanCode === cleanQuery || cleanCode.includes(cleanQuery)) {
          return true;
        }
        if (order.id.toLowerCase() === cleanQuery) {
          return true;
        }
        if (queryDigits.length >= 4) {
          const orderPhoneDigits = digitsOnly(order.phone);
          if (orderPhoneDigits.includes(queryDigits)) {
            return true;
          }
        }
        return false;
      });

  const activeOrder =
    searchMatches[0] ??
    trackedOrders.find((o) => isActiveOrderStatus(o.status)) ??
    trackedOrders[0] ??
    null;

  return {
    trackedOrders,
    searchMatches,
    activeOrder
  };
}

export interface ClientOrderStatusCopy {
  headline: string;
  description: string;
  progressPercent: number;
}

export function getClientOrderStatusCopy(order: Order): ClientOrderStatusCopy {
  const tableLabel =
    order.deliveryType === 'mesa' && order.tableNumber
      ? ` en tu Mesa #${order.tableNumber}`
      : '';

  switch (order.status) {
    case 'PENDIENTE':
      return {
        headline: 'Pedido recibido',
        description:
          'Tu pedido fue enviado al restaurante y está esperando confirmación de cocina.',
        progressPercent: 20
      };
    case 'CONFIRMADO':
      return {
        headline: 'Pedido confirmado',
        description: 'El restaurante aceptó tu pedido y pronto iniciará su preparación.',
        progressPercent: 40
      };
    case 'PREPARACION':
      return {
        headline: 'En preparación',
        description: 'Nuestros cocineros están preparando tus platos al momento.',
        progressPercent: 65
      };
    case 'CAMINO':
      if (order.deliveryType === 'recoger') {
        return {
          headline: '¡Listo para recoger!',
          description: 'Tu pedido ya está empacado y esperando por ti en el restaurante.',
          progressPercent: 85
        };
      }
      if (order.deliveryType === 'mesa') {
        return {
          headline: `¡Listo para servir${tableLabel}!`,
          description: 'Tu pedido va rumbo a tu mesa en este momento.',
          progressPercent: 85
        };
      }
      return {
        headline: 'En camino',
        description: 'El domiciliario ya salió con tu pedido hacia la dirección indicada.',
        progressPercent: 85
      };
    case 'ENTREGADO':
      return {
        headline: 'Pedido entregado',
        description: '¡Buen provecho! Esperamos que disfrutes tu pedido.',
        progressPercent: 100
      };
    case 'CANCELADO':
      return {
        headline: 'Pedido cancelado',
        description:
          'Este pedido fue cancelado. Si tienes dudas, contáctanos por WhatsApp o teléfono.',
        progressPercent: 0
      };
  }
}

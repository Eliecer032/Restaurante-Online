import type { Order } from '../types/models';

export type SalesPeriod = 'daily' | 'monthly';
export type PopularMetric = 'quantity' | 'revenue';

export interface DailySalesPoint {
  key: string;
  label: string;
  fullDate: string;
  total: number;
  orderCount: number;
}

export interface MonthlySalesPoint {
  key: string;
  label: string;
  fullDate: string;
  total: number;
  orderCount: number;
}

export interface PopularProductPoint {
  id: string;
  name: string;
  shortName: string;
  quantity: number;
  revenue: number;
  orderCount: number;
  sharePct: number;
}

export interface LastMonthSummary {
  totalRevenue: number;
  totalOrders: number;
  totalUnitsSold: number;
  averageOrder: number;
  activeDays: number;
  bestDay: DailySalesPoint | null;
  topProduct: PopularProductPoint | null;
}

export const LAST_MONTH_DAYS = 30;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function getDayKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getLastMonthBounds(
  days = LAST_MONTH_DAYS,
  referenceNow = Date.now()
): { startMs: number; endMs: number } {
  const safeDays = Math.max(1, Math.floor(days));
  const refDate = new Date(referenceNow);
  const startDate = new Date(
    refDate.getFullYear(),
    refDate.getMonth(),
    refDate.getDate() - (safeDays - 1),
    0,
    0,
    0,
    0
  );
  const endDate = new Date(
    refDate.getFullYear(),
    refDate.getMonth(),
    refDate.getDate(),
    23,
    59,
    59,
    999
  );
  return {
    startMs: startDate.getTime(),
    endMs: endDate.getTime()
  };
}

export function filterValidOrdersInRange(
  orders: Order[],
  startMs: number,
  endMs: number
): Order[] {
  return orders.filter((order) => {
    if (order.status === 'CANCELADO') return false;
    if (!Number.isFinite(order.createdAt)) return false;
    return order.createdAt >= startMs && order.createdAt <= endMs;
  });
}

export function aggregateDailySalesLastMonth(
  orders: Order[],
  days = LAST_MONTH_DAYS,
  referenceNow = Date.now()
): DailySalesPoint[] {
  const safeDays = Math.max(1, Math.floor(days));
  const { startMs, endMs } = getLastMonthBounds(safeDays, referenceNow);
  const validOrders = filterValidOrdersInRange(orders, startMs, endMs);

  const shortFormatter = new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short'
  });
  const fullFormatter = new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  const buckets = new Map<string, DailySalesPoint>();
  const refDate = new Date(referenceNow);

  for (let offset = safeDays - 1; offset >= 0; offset -= 1) {
    const dayDate = new Date(
      refDate.getFullYear(),
      refDate.getMonth(),
      refDate.getDate() - offset,
      12,
      0,
      0,
      0
    );
    const key = getDayKey(dayDate);
    buckets.set(key, {
      key,
      label: shortFormatter.format(dayDate),
      fullDate: fullFormatter.format(dayDate),
      total: 0,
      orderCount: 0
    });
  }

  for (const order of validOrders) {
    const key = getDayKey(new Date(order.createdAt));
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.total += order.total;
      bucket.orderCount += 1;
    }
  }

  return Array.from(buckets.values());
}

export function aggregateMonthlySales(orders: Order[]): MonthlySalesPoint[] {
  const validOrders = orders.filter((order) => order.status !== 'CANCELADO');
  const buckets = new Map<string, MonthlySalesPoint>();
  const shortFormatter = new Intl.DateTimeFormat('es-CO', {
    month: 'short',
    year: '2-digit'
  });
  const fullFormatter = new Intl.DateTimeFormat('es-CO', {
    month: 'long',
    year: 'numeric'
  });

  for (const order of validOrders) {
    const date = new Date(order.createdAt);
    if (Number.isNaN(date.getTime())) continue;
    const key = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.total += order.total;
      existing.orderCount += 1;
    } else {
      buckets.set(key, {
        key,
        label: shortFormatter.format(date),
        fullDate: fullFormatter.format(date),
        total: order.total,
        orderCount: 1
      });
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.key.localeCompare(b.key));
}

function truncateLabel(text: string, maxLength = 20): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, maxLength - 1).trimEnd()}…`;
}

export function aggregatePopularProductsLastMonth(
  orders: Order[],
  limit = 7,
  days = LAST_MONTH_DAYS,
  referenceNow = Date.now(),
  metric: PopularMetric = 'quantity'
): PopularProductPoint[] {
  const { startMs, endMs } = getLastMonthBounds(days, referenceNow);
  const validOrders = filterValidOrdersInRange(orders, startMs, endMs);

  const productsMap = new Map<
    string,
    {
      id: string;
      name: string;
      quantity: number;
      revenue: number;
      orderIds: Set<string>;
    }
  >();

  let totalUnitsAll = 0;

  for (const order of validOrders) {
    for (const item of order.items) {
      const qty = Number.isFinite(item.quantity) ? Math.max(0, item.quantity) : 0;
      if (qty <= 0) continue;
      const itemPrice = Number.isFinite(item.price) ? Math.max(0, item.price) : 0;
      const normalizedName = item.name.trim() || 'Producto sin nombre';
      const key = (item.id || normalizedName).trim().toLowerCase();

      totalUnitsAll += qty;

      const existing = productsMap.get(key);
      if (existing) {
        existing.quantity += qty;
        existing.revenue += itemPrice * qty;
        existing.orderIds.add(order.id);
      } else {
        productsMap.set(key, {
          id: item.id || key,
          name: normalizedName,
          quantity: qty,
          revenue: itemPrice * qty,
          orderIds: new Set([order.id])
        });
      }
    }
  }

  const points: PopularProductPoint[] = Array.from(productsMap.values()).map((entry) => ({
    id: entry.id,
    name: entry.name,
    shortName: truncateLabel(entry.name),
    quantity: entry.quantity,
    revenue: entry.revenue,
    orderCount: entry.orderIds.size,
    sharePct: totalUnitsAll > 0 ? Math.round((entry.quantity / totalUnitsAll) * 100) : 0
  }));

  points.sort((a, b) => {
    if (metric === 'revenue') {
      if (b.revenue !== a.revenue) return b.revenue - a.revenue;
      return b.quantity - a.quantity;
    }
    if (b.quantity !== a.quantity) return b.quantity - a.quantity;
    return b.revenue - a.revenue;
  });

  return points.slice(0, Math.max(1, limit));
}

export function summarizeLastMonth(
  orders: Order[],
  days = LAST_MONTH_DAYS,
  referenceNow = Date.now()
): LastMonthSummary {
  const { startMs, endMs } = getLastMonthBounds(days, referenceNow);
  const validOrders = filterValidOrdersInRange(orders, startMs, endMs);
  const dailySeries = aggregateDailySalesLastMonth(validOrders, days, referenceNow);
  const popularProducts = aggregatePopularProductsLastMonth(
    validOrders,
    1,
    days,
    referenceNow,
    'quantity'
  );

  const totalRevenue = validOrders.reduce((sum, order) => sum + order.total, 0);
  const totalOrders = validOrders.length;
  const totalUnitsSold = validOrders.reduce(
    (sum, order) =>
      sum + order.items.reduce((itemSum, item) => itemSum + Math.max(0, item.quantity), 0),
    0
  );
  const averageOrder = totalOrders > 0 ? totalRevenue / totalOrders : 0;
  const activeDays = dailySeries.filter((day) => day.orderCount > 0).length;

  const bestDay = dailySeries.reduce<DailySalesPoint | null>((best, curr) => {
    if (curr.total <= 0) return best;
    if (!best || curr.total > best.total) return curr;
    return best;
  }, null);

  return {
    totalRevenue,
    totalOrders,
    totalUnitsSold,
    averageOrder,
    activeDays,
    bestDay,
    topProduct: popularProducts[0] ?? null
  };
}

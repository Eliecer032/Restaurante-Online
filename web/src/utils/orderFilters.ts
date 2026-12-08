import type { Order, OrderStatus } from '../types/models';

export type OrderHistoryStatusFilter = 'all' | 'ENTREGADO' | 'CANCELADO';

export const HISTORICAL_ORDER_STATUSES: readonly OrderStatus[] = [
  'ENTREGADO',
  'CANCELADO'
];

export interface OrderHistoryFilterOptions {
  startDate?: string;
  endDate?: string;
  statusFilter?: OrderHistoryStatusFilter;
  searchQuery?: string;
}

export interface OrderHistorySummary {
  totalCount: number;
  completedCount: number;
  cancelledCount: number;
  completedRevenue: number;
  cancelledTotal: number;
}

export function formatLocalDateInput(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDateBoundary(dateStr: string, endOfDay: boolean): number | null {
  const trimmed = dateStr.trim();
  if (!trimmed) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = endOfDay
    ? new Date(year, month - 1, day, 23, 59, 59, 999)
    : new Date(year, month - 1, day, 0, 0, 0, 0);

  const time = date.getTime();
  return Number.isNaN(time) ? null : time;
}

export function filterOrdersByDateRange(
  orders: Order[],
  startDate: string,
  endDate: string
): Order[] {
  let startMs = parseLocalDateBoundary(startDate, false);
  let endMs = parseLocalDateBoundary(endDate, true);

  if (startMs !== null && endMs !== null && startMs > endMs) {
    const swappedStart = parseLocalDateBoundary(endDate, false);
    const swappedEnd = parseLocalDateBoundary(startDate, true);
    startMs = swappedStart;
    endMs = swappedEnd;
  }

  if (startMs === null && endMs === null) {
    return orders;
  }

  return orders.filter((order) => {
    if (startMs !== null && order.createdAt < startMs) return false;
    if (endMs !== null && order.createdAt > endMs) return false;
    return true;
  });
}

export function isHistoricalOrder(order: Pick<Order, 'status'>): boolean {
  return order.status === 'ENTREGADO' || order.status === 'CANCELADO';
}

export function getOrderResolutionTimestamp(order: Order): number {
  const history = order.statusHistory ?? [];
  for (let idx = history.length - 1; idx >= 0; idx -= 1) {
    const entry = history[idx];
    if (entry.status === order.status && Number.isFinite(entry.changedAt)) {
      return entry.changedAt;
    }
  }
  return order.createdAt;
}

export function filterOrderHistory(
  orders: Order[],
  options: OrderHistoryFilterOptions = {}
): Order[] {
  const {
    startDate = '',
    endDate = '',
    statusFilter = 'all',
    searchQuery = ''
  } = options;

  const historical = orders.filter(isHistoricalOrder);
  const byDate = filterOrdersByDateRange(historical, startDate, endDate);
  const byStatus =
    statusFilter === 'all'
      ? byDate
      : byDate.filter((order) => order.status === statusFilter);

  const normalizedQuery = searchQuery.trim().replace(/^#/, '').toLowerCase();
  const bySearch = normalizedQuery
    ? byStatus.filter((order) => {
        const codeMatch = order.code.toLowerCase().includes(normalizedQuery);
        const customerMatch = order.customer.toLowerCase().includes(normalizedQuery);
        const phoneMatch = order.phone.toLowerCase().includes(normalizedQuery);
        return codeMatch || customerMatch || phoneMatch;
      })
    : byStatus;

  return [...bySearch].sort((a, b) => {
    const diff = getOrderResolutionTimestamp(b) - getOrderResolutionTimestamp(a);
    return diff !== 0 ? diff : b.createdAt - a.createdAt;
  });
}

export function summarizeOrderHistory(orders: Order[]): OrderHistorySummary {
  let completedCount = 0;
  let cancelledCount = 0;
  let completedRevenue = 0;
  let cancelledTotal = 0;

  for (const order of orders) {
    if (order.status === 'ENTREGADO') {
      completedCount += 1;
      completedRevenue += order.total;
    } else if (order.status === 'CANCELADO') {
      cancelledCount += 1;
      cancelledTotal += order.total;
    }
  }

  return {
    totalCount: completedCount + cancelledCount,
    completedCount,
    cancelledCount,
    completedRevenue,
    cancelledTotal
  };
}

export interface OrderStatusPulseEntry {
  status: OrderStatus;
  pulseSeq: number;
}

export function detectStatusUpdatedOrders(
  previousStatuses: ReadonlyMap<string, OrderStatus>,
  nextOrders: readonly Pick<Order, 'id' | 'status'>[]
): Array<{ id: string; status: OrderStatus }> {
  const changed: Array<{ id: string; status: OrderStatus }> = [];
  for (const order of nextOrders) {
    const prevStatus = previousStatuses.get(order.id);
    if (prevStatus !== undefined && prevStatus !== order.status) {
      changed.push({ id: order.id, status: order.status });
    }
  }
  return changed;
}

export type OrderStatusPulseVariant = 'active' | 'delivered' | 'cancelled';

export function getOrderStatusPulseVariant(status: OrderStatus): OrderStatusPulseVariant {
  if (status === 'ENTREGADO') return 'delivered';
  if (status === 'CANCELADO') return 'cancelled';
  return 'active';
}

export function getOrderCardStatusPulseClass(pulseEntry?: OrderStatusPulseEntry): string {
  if (!pulseEntry) return '';
  const variant = getOrderStatusPulseVariant(pulseEntry.status);
  const waveClass = pulseEntry.pulseSeq % 2 === 0 ? 'is-status-pulse-a' : 'is-status-pulse-b';
  return `is-status-updated-pulse is-status-pulse-${variant} ${waveClass}`;
}

export interface PendingAttentionSummary {
  pendingCount: number;
  inProgressCount: number;
  totalActiveCount: number;
  latestPendingOrder: Order | null;
}

export function summarizePendingAttentionOrders(
  orders: readonly Order[]
): PendingAttentionSummary {
  let pendingCount = 0;
  let inProgressCount = 0;
  let latestPendingOrder: Order | null = null;

  for (const order of orders) {
    if (order.status === 'PENDIENTE') {
      pendingCount += 1;
      if (!latestPendingOrder || order.createdAt > latestPendingOrder.createdAt) {
        latestPendingOrder = order;
      }
    } else if (
      order.status === 'CONFIRMADO' ||
      order.status === 'PREPARACION' ||
      order.status === 'CAMINO'
    ) {
      inProgressCount += 1;
    }
  }

  return {
    pendingCount,
    inProgressCount,
    totalActiveCount: pendingCount + inProgressCount,
    latestPendingOrder
  };
}





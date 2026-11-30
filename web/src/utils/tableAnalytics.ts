import type { Order } from '../types/models';

export type TableHeatmapMetric = 'rotation' | 'occupancy';
export type TableHeatmapPeriod = 'today' | '7d' | '30d' | 'all';
export type TableHeatLevel = 'idle' | 'low' | 'medium' | 'high' | 'peak';

export interface TableMetrics {
  tableNumber: number;
  totalOrders: number;
  completedOrders: number;
  activeOrder: Order | null;
  isOccupied: boolean;
  currentElapsedMinutes: number | null;
  avgOccupancyMinutes: number | null;
  totalRevenue: number;
  heatIntensity: number;
  heatLevel: TableHeatLevel;
}

export interface TableHeatmapSummary {
  tableCount: number;
  occupiedCount: number;
  freeCount: number;
  totalRotations: number;
  avgRotationPerTable: number;
  overallAvgOccupancyMinutes: number | null;
  busiestTableNumber: number | null;
  longestStayTableNumber: number | null;
  tables: TableMetrics[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function isActiveTableOrder(order: Pick<Order, 'status'>): boolean {
  return order.status !== 'ENTREGADO' && order.status !== 'CANCELADO';
}

export function getPeriodStartTimestamp(
  period: TableHeatmapPeriod,
  now = Date.now()
): number | null {
  if (period === 'all') return null;

  const current = new Date(now);
  if (period === 'today') {
    return new Date(
      current.getFullYear(),
      current.getMonth(),
      current.getDate(),
      0,
      0,
      0,
      0
    ).getTime();
  }

  const days = period === '7d' ? 7 : 30;
  const start = new Date(
    current.getFullYear(),
    current.getMonth(),
    current.getDate() - (days - 1),
    0,
    0,
    0,
    0
  );
  return start.getTime();
}

export function estimateOrderOccupancyMinutes(
  order: Pick<Order, 'status' | 'createdAt' | 'statusHistory'>,
  now = Date.now()
): number | null {
  if (order.status === 'CANCELADO') {
    return null;
  }

  const history = Array.isArray(order.statusHistory)
    ? [...order.statusHistory]
        .filter((entry) => typeof entry?.changedAt === 'number' && entry.changedAt > 0)
        .sort((a, b) => a.changedAt - b.changedAt)
    : [];

  const startAt =
    history.length > 0 ? Math.min(order.createdAt, history[0].changedAt) : order.createdAt;

  if (order.status === 'ENTREGADO') {
    const deliveredEntry = [...history]
      .reverse()
      .find((entry) => entry.status === 'ENTREGADO');
    const latestEntry = history.length > 0 ? history[history.length - 1] : null;
    const endAt = deliveredEntry?.changedAt ?? latestEntry?.changedAt ?? null;

    if (!endAt || endAt <= startAt) {
      return null;
    }

    return Math.max(1, Math.round((endAt - startAt) / 60000));
  }

  if (now <= startAt) {
    return 1;
  }

  return Math.max(1, Math.round((now - startAt) / 60000));
}

export function resolveHeatLevel(intensity: number, hasValue: boolean): TableHeatLevel {
  if (!hasValue || intensity <= 0) return 'idle';
  if (intensity <= 0.25) return 'low';
  if (intensity <= 0.55) return 'medium';
  if (intensity <= 0.8) return 'high';
  return 'peak';
}

export function formatDurationMinutes(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes) || minutes < 0) {
    return '—';
  }
  const rounded = Math.round(minutes);
  if (rounded < 60) {
    return `${rounded} min`;
  }
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

export function computeTableHeatmap(
  orders: Order[],
  tableCount: number,
  metric: TableHeatmapMetric = 'rotation',
  period: TableHeatmapPeriod = '30d',
  now = Date.now()
): TableHeatmapSummary {
  const safeTableCount = Math.max(0, Math.min(200, Math.floor(tableCount || 0)));
  const periodStart = getPeriodStartTimestamp(period, now);

  const validMesaOrders = orders.filter(
    (order) =>
      order.deliveryType === 'mesa' &&
      typeof order.tableNumber === 'number' &&
      order.tableNumber >= 1 &&
      order.tableNumber <= safeTableCount &&
      order.status !== 'CANCELADO'
  );

  // Track latest active order per table across all live orders regardless of period filter
  const activeOrderByTable = new Map<number, Order>();
  const sortedByRecent = [...validMesaOrders].sort((a, b) => b.createdAt - a.createdAt);
  for (const order of sortedByRecent) {
    const tNum = order.tableNumber!;
    if (isActiveTableOrder(order) && !activeOrderByTable.has(tNum)) {
      activeOrderByTable.set(tNum, order);
    }
  }

  const periodOrders = validMesaOrders.filter((order) => {
    if (periodStart === null) return true;
    return order.createdAt >= periodStart || isActiveTableOrder(order);
  });

  const ordersByTable = new Map<number, Order[]>();
  for (const order of periodOrders) {
    const tNum = order.tableNumber!;
    const list = ordersByTable.get(tNum) ?? [];
    list.push(order);
    ordersByTable.set(tNum, list);
  }

  const rawTables: Array<Omit<TableMetrics, 'heatIntensity' | 'heatLevel'>> = [];
  let maxMetricValue = 0;
  let totalRotations = 0;
  let allDurationsSum = 0;
  let allDurationsCount = 0;

  for (let tableNum = 1; tableNum <= safeTableCount; tableNum += 1) {
    const tableOrders = ordersByTable.get(tableNum) ?? [];
    const activeOrder = activeOrderByTable.get(tableNum) ?? null;
    const completedOrders = tableOrders.filter((o) => o.status === 'ENTREGADO').length;
    const totalRevenue = tableOrders.reduce((sum, o) => sum + (o.total || 0), 0);

    const durations: number[] = [];
    for (const order of tableOrders) {
      const mins = estimateOrderOccupancyMinutes(order, now);
      if (mins !== null) {
        durations.push(mins);
        allDurationsSum += mins;
        allDurationsCount += 1;
      }
    }

    const avgOccupancyMinutes =
      durations.length > 0
        ? Math.round(durations.reduce((acc, m) => acc + m, 0) / durations.length)
        : null;

    const currentElapsedMinutes = activeOrder
      ? estimateOrderOccupancyMinutes(activeOrder, now)
      : null;

    const totalOrders = tableOrders.length;
    totalRotations += totalOrders;

    const candidateValue = metric === 'rotation' ? totalOrders : avgOccupancyMinutes ?? 0;
    if (candidateValue > maxMetricValue) {
      maxMetricValue = candidateValue;
    }

    rawTables.push({
      tableNumber: tableNum,
      totalOrders,
      completedOrders,
      activeOrder,
      isOccupied: activeOrder !== null,
      currentElapsedMinutes,
      avgOccupancyMinutes,
      totalRevenue
    });
  }

  const tables: TableMetrics[] = rawTables.map((entry) => {
    const rawValue =
      metric === 'rotation' ? entry.totalOrders : entry.avgOccupancyMinutes ?? 0;
    const hasValue = rawValue > 0 && maxMetricValue > 0;
    const heatIntensity = hasValue ? Math.min(1, rawValue / maxMetricValue) : 0;
    const heatLevel = resolveHeatLevel(heatIntensity, hasValue);
    return {
      ...entry,
      heatIntensity,
      heatLevel
    };
  });

  const occupiedCount = tables.filter((t) => t.isOccupied).length;
  const freeCount = Math.max(0, safeTableCount - occupiedCount);
  const avgRotationPerTable =
    safeTableCount > 0 ? Math.round((totalRotations / safeTableCount) * 10) / 10 : 0;
  const overallAvgOccupancyMinutes =
    allDurationsCount > 0 ? Math.round(allDurationsSum / allDurationsCount) : null;

  const busiest = [...tables]
    .filter((t) => t.totalOrders > 0)
    .sort((a, b) => b.totalOrders - a.totalOrders || b.totalRevenue - a.totalRevenue)[0];

  const longestStay = [...tables]
    .filter((t) => (t.avgOccupancyMinutes ?? 0) > 0)
    .sort((a, b) => (b.avgOccupancyMinutes ?? 0) - (a.avgOccupancyMinutes ?? 0))[0];

  return {
    tableCount: safeTableCount,
    occupiedCount,
    freeCount,
    totalRotations,
    avgRotationPerTable,
    overallAvgOccupancyMinutes,
    busiestTableNumber: busiest?.tableNumber ?? null,
    longestStayTableNumber: longestStay?.tableNumber ?? null,
    tables
  };
}

export function getPeriodLabel(period: TableHeatmapPeriod): string {
  switch (period) {
    case 'today':
      return 'Hoy';
    case '7d':
      return 'Últimos 7 días';
    case '30d':
      return 'Últimos 30 días';
    case 'all':
      return 'Todo el historial';
  }
}

export { DAY_MS };

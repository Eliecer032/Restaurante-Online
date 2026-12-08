import type { Order } from '../types/models';

export type SalesPeriod = 'weekly' | 'daily' | 'monthly';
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

export interface LastWeekSummary {
  totalRevenue: number;
  previousWeekRevenue: number;
  changePct: number | null;
  totalOrders: number;
  averageDailyRevenue: number;
  activeDays: number;
  bestDay: DailySalesPoint | null;
}

export interface DateRangeAnalyticsSummary extends LastMonthSummary {
  cancelledOrders: number;
  dayCount: number;
  startDateStr: string;
  endDateStr: string;
  isCustomRange: boolean;
}

export interface ResolvedAnalyticsRange {
  startMs: number;
  endMs: number;
  startDateStr: string;
  endDateStr: string;
  dayCount: number;
  isCustomRange: boolean;
}

export const LAST_WEEK_DAYS = 7;
export const LAST_MONTH_DAYS = 30;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function formatLocalDateInput(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function parseLocalDateBoundary(dateStr: string, endOfDay: boolean): number | null {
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

function formatWeekDayLabel(date: Date): string {
  const weekday = new Intl.DateTimeFormat('es-CO', { weekday: 'short' })
    .format(date)
    .replace(/[.,]/g, '')
    .trim();
  const capitalized =
    weekday.length > 0 ? weekday.charAt(0).toUpperCase() + weekday.slice(1) : weekday;
  return `${capitalized} ${pad2(date.getDate())}`;
}

export function aggregateDailySalesLastWeek(
  orders: Order[],
  referenceNow = Date.now()
): DailySalesPoint[] {
  const { startMs, endMs } = getLastMonthBounds(LAST_WEEK_DAYS, referenceNow);
  const validOrders = filterValidOrdersInRange(orders, startMs, endMs);

  const fullFormatter = new Intl.DateTimeFormat('es-CO', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  const buckets = new Map<string, DailySalesPoint>();
  const refDate = new Date(referenceNow);

  for (let offset = LAST_WEEK_DAYS - 1; offset >= 0; offset -= 1) {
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
      label: formatWeekDayLabel(dayDate),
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

export function summarizeLastWeek(
  orders: Order[],
  referenceNow = Date.now()
): LastWeekSummary {
  const { startMs, endMs } = getLastMonthBounds(LAST_WEEK_DAYS, referenceNow);
  const validOrders = filterValidOrdersInRange(orders, startMs, endMs);
  const dailySeries = aggregateDailySalesLastWeek(validOrders, referenceNow);

  const refDate = new Date(referenceNow);
  const prevRefMs = new Date(
    refDate.getFullYear(),
    refDate.getMonth(),
    refDate.getDate() - LAST_WEEK_DAYS,
    12,
    0,
    0,
    0
  ).getTime();
  const prevBounds = getLastMonthBounds(LAST_WEEK_DAYS, prevRefMs);
  const prevOrders = filterValidOrdersInRange(orders, prevBounds.startMs, prevBounds.endMs);
  const previousWeekRevenue = prevOrders.reduce((sum, order) => sum + order.total, 0);

  const totalRevenue = validOrders.reduce((sum, order) => sum + order.total, 0);
  const totalOrders = validOrders.length;
  const averageDailyRevenue = totalRevenue / LAST_WEEK_DAYS;
  const activeDays = dailySeries.filter((day) => day.orderCount > 0).length;

  const bestDay = dailySeries.reduce<DailySalesPoint | null>((best, curr) => {
    if (curr.total <= 0) return best;
    if (!best || curr.total > best.total) return curr;
    return best;
  }, null);

  const changePct =
    previousWeekRevenue > 0
      ? Math.round(((totalRevenue - previousWeekRevenue) / previousWeekRevenue) * 100)
      : null;

  return {
    totalRevenue,
    previousWeekRevenue,
    changePct,
    totalOrders,
    averageDailyRevenue,
    activeDays,
    bestDay
  };
}

const DAY_IN_MS = 24 * 60 * 60 * 1000;
const MAX_CONTINUOUS_DAILY_BUCKETS = 366;

export function resolveAnalyticsDateRange(
  orders: Order[],
  startDate = '',
  endDate = '',
  defaultDays = LAST_MONTH_DAYS,
  referenceNow = Date.now()
): ResolvedAnalyticsRange {
  const trimmedStart = startDate.trim();
  const trimmedEnd = endDate.trim();

  if (!trimmedStart && !trimmedEnd) {
    const { startMs, endMs } = getLastMonthBounds(defaultDays, referenceNow);
    return {
      startMs,
      endMs,
      startDateStr: formatLocalDateInput(new Date(startMs)),
      endDateStr: formatLocalDateInput(new Date(endMs)),
      dayCount: Math.max(1, Math.floor(defaultDays)),
      isCustomRange: false
    };
  }

  let parsedStart = parseLocalDateBoundary(trimmedStart, false);
  let parsedEnd = parseLocalDateBoundary(trimmedEnd, true);

  if (parsedStart === null && parsedEnd === null) {
    const { startMs, endMs } = getLastMonthBounds(defaultDays, referenceNow);
    return {
      startMs,
      endMs,
      startDateStr: formatLocalDateInput(new Date(startMs)),
      endDateStr: formatLocalDateInput(new Date(endMs)),
      dayCount: Math.max(1, Math.floor(defaultDays)),
      isCustomRange: false
    };
  }

  if (parsedStart !== null && parsedEnd === null) {
    const todayEnd = parseLocalDateBoundary(formatLocalDateInput(new Date(referenceNow)), true)!;
    parsedEnd = todayEnd >= parsedStart
      ? todayEnd
      : parseLocalDateBoundary(trimmedStart, true)!;
  } else if (parsedStart === null && parsedEnd !== null) {
    const endDay = new Date(parsedEnd);
    const derivedStart = new Date(
      endDay.getFullYear(),
      endDay.getMonth(),
      endDay.getDate() - (Math.max(1, defaultDays) - 1),
      0,
      0,
      0,
      0
    );
    parsedStart = derivedStart.getTime();
  }

  let startMs = parsedStart!;
  let endMs = parsedEnd!;

  if (startMs > endMs) {
    const startDayStr = formatLocalDateInput(new Date(endMs));
    const endDayStr = formatLocalDateInput(new Date(startMs));
    startMs = parseLocalDateBoundary(startDayStr, false) ?? endMs;
    endMs = parseLocalDateBoundary(endDayStr, true) ?? startMs;
  }

  // Handle open-ended "all historical" when explicitly requested via empty strings elsewhere,
  // while keeping custom bounds exact.
  const startDateObj = new Date(startMs);
  const endDateObj = new Date(endMs);
  const startNoon = new Date(
    startDateObj.getFullYear(),
    startDateObj.getMonth(),
    startDateObj.getDate(),
    12,
    0,
    0,
    0
  ).getTime();
  const endNoon = new Date(
    endDateObj.getFullYear(),
    endDateObj.getMonth(),
    endDateObj.getDate(),
    12,
    0,
    0,
    0
  ).getTime();

  const dayCount = Math.max(1, Math.round((endNoon - startNoon) / DAY_IN_MS) + 1);

  void orders;
  return {
    startMs,
    endMs,
    startDateStr: formatLocalDateInput(startDateObj),
    endDateStr: formatLocalDateInput(endDateObj),
    dayCount,
    isCustomRange: true
  };
}

export function getValidOrdersInCustomRange(
  orders: Order[],
  startDate = '',
  endDate = '',
  defaultDays = LAST_MONTH_DAYS,
  referenceNow = Date.now()
): { range: ResolvedAnalyticsRange; validOrders: Order[]; cancelledCount: number } {
  const range = resolveAnalyticsDateRange(
    orders,
    startDate,
    endDate,
    defaultDays,
    referenceNow
  );
  const validOrders = filterValidOrdersInRange(orders, range.startMs, range.endMs).sort(
    (a, b) => a.createdAt - b.createdAt
  );
  const cancelledCount = orders.filter(
    (order) =>
      order.status === 'CANCELADO' &&
      Number.isFinite(order.createdAt) &&
      order.createdAt >= range.startMs &&
      order.createdAt <= range.endMs
  ).length;

  return { range, validOrders, cancelledCount };
}

export function aggregateDailySalesInRange(
  orders: Order[],
  startDate = '',
  endDate = '',
  defaultDays = LAST_MONTH_DAYS,
  referenceNow = Date.now()
): DailySalesPoint[] {
  const { range, validOrders } = getValidOrdersInCustomRange(
    orders,
    startDate,
    endDate,
    defaultDays,
    referenceNow
  );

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

  if (range.dayCount <= MAX_CONTINUOUS_DAILY_BUCKETS) {
    const startObj = new Date(range.startMs);
    for (let offset = 0; offset < range.dayCount; offset += 1) {
      const dayDate = new Date(
        startObj.getFullYear(),
        startObj.getMonth(),
        startObj.getDate() + offset,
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
  }

  for (const order of validOrders) {
    const date = new Date(order.createdAt);
    const key = getDayKey(date);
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

export function aggregatePopularProductsInRange(
  orders: Order[],
  startDate = '',
  endDate = '',
  limit = 7,
  defaultDays = LAST_MONTH_DAYS,
  referenceNow = Date.now(),
  metric: PopularMetric = 'quantity'
): PopularProductPoint[] {
  const { validOrders } = getValidOrdersInCustomRange(
    orders,
    startDate,
    endDate,
    defaultDays,
    referenceNow
  );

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

export function summarizeAnalyticsInRange(
  orders: Order[],
  startDate = '',
  endDate = '',
  defaultDays = LAST_MONTH_DAYS,
  referenceNow = Date.now()
): DateRangeAnalyticsSummary {
  const { range, validOrders, cancelledCount } = getValidOrdersInCustomRange(
    orders,
    startDate,
    endDate,
    defaultDays,
    referenceNow
  );
  const dailySeries = aggregateDailySalesInRange(
    validOrders,
    range.startDateStr,
    range.endDateStr,
    defaultDays,
    referenceNow
  );
  const popularProducts = aggregatePopularProductsInRange(
    validOrders,
    range.startDateStr,
    range.endDateStr,
    1,
    defaultDays,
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
    cancelledOrders: cancelledCount,
    totalUnitsSold,
    averageOrder,
    activeDays,
    dayCount: range.dayCount,
    startDateStr: range.startDateStr,
    endDateStr: range.endDateStr,
    isCustomRange: range.isCustomRange,
    bestDay,
    topProduct: popularProducts[0] ?? null
  };
}

function escapeCsvCell(value: string | number): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '0';
  }
  const normalized = String(value ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  // Neutralize spreadsheet formula injection on string cells
  const safeText = /^[=+\-@\t]/.test(normalized) ? `'${normalized}` : normalized;
  if (/[",\n;]/.test(safeText)) {
    return `"${safeText.replace(/"/g, '""')}"`;
  }
  return safeText;
}

function formatServiceLabel(order: Order): string {
  if (order.deliveryType === 'mesa') {
    return order.tableNumber ? `Mesa #${order.tableNumber}` : 'Mesa';
  }
  if (order.deliveryType === 'recoger') {
    return 'Recoger en local';
  }
  return 'Domicilio';
}

export function buildSalesCsvContent(
  orders: Order[],
  currency = '$'
): string {
  const headers = [
    'Fecha',
    'Hora',
    'Codigo',
    'Estado',
    'Servicio',
    'Cliente',
    'Telefono',
    'Metodo_Pago',
    'Productos',
    'Unidades',
    'Subtotal',
    'Costo_Domicilio',
    'Total',
    'Moneda',
    'Notas'
  ];

  const sortedOrders = [...orders]
    .filter((order) => order.status !== 'CANCELADO' && Number.isFinite(order.createdAt))
    .sort((a, b) => a.createdAt - b.createdAt);

  const rows = sortedOrders.map((order) => {
    const date = new Date(order.createdAt);
    const fecha = formatLocalDateInput(date);
    const hora = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
    const productos = order.items
      .map((item) => `${Math.max(0, item.quantity)}x ${item.name.trim()}`)
      .join(' | ');
    const unidades = order.items.reduce(
      (sum, item) => sum + (Number.isFinite(item.quantity) ? Math.max(0, item.quantity) : 0),
      0
    );

    return [
      fecha,
      hora,
      `#${order.code}`,
      order.status,
      formatServiceLabel(order),
      order.customer,
      order.phone,
      order.paymentMethod,
      productos,
      unidades,
      Number.isFinite(order.subtotal) ? order.subtotal : 0,
      Number.isFinite(order.deliveryCost) ? order.deliveryCost : 0,
      Number.isFinite(order.total) ? order.total : 0,
      currency,
      order.notes || ''
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  // Prepend UTF-8 BOM for seamless Spanish character rendering in Excel & Google Sheets
  return `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\r\n')}`;
}

export function buildSalesCsvFilename(
  restaurantName: string,
  startDateStr: string,
  endDateStr: string
): string {
  const safeSlug = restaurantName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const prefix = safeSlug ? `ventas-${safeSlug}` : 'ventas-restaurante';
  return `${prefix}-${startDateStr}_a_${endDateStr}.csv`;
}



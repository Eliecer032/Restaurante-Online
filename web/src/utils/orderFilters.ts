import type { Order } from '../types/models';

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

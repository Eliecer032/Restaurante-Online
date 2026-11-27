import type { Order, OrderStatus, OrderStatusChange } from '../types/models';

export const ORDER_PIPELINE_STEPS: OrderStatus[] = [
  'PENDIENTE',
  'CONFIRMADO',
  'PREPARACION',
  'CAMINO',
  'ENTREGADO'
];

export function getEffectiveStatusHistory(order: Order): OrderStatusChange[] {
  const raw = Array.isArray(order.statusHistory) ? order.statusHistory : [];
  const valid = raw
    .filter(
      (entry): entry is OrderStatusChange =>
        Boolean(entry && entry.status && Number.isFinite(entry.changedAt))
    )
    .slice()
    .sort((a, b) => a.changedAt - b.changedAt);

  if (valid.length > 0) {
    const last = valid[valid.length - 1];
    if (last.status !== order.status) {
      return [...valid, { status: order.status, changedAt: Date.now() }];
    }
    return valid;
  }

  const fallback: OrderStatusChange[] = [{ status: 'PENDIENTE', changedAt: order.createdAt }];
  if (order.status !== 'PENDIENTE') {
    fallback.push({ status: order.status, changedAt: order.createdAt });
  }
  return fallback;
}

export function appendStatusHistory(
  order: Pick<Order, 'status' | 'createdAt' | 'statusHistory'>,
  nextStatus: OrderStatus,
  changedAt: number = Date.now()
): OrderStatusChange[] {
  const base = getEffectiveStatusHistory(order as Order);
  const last = base[base.length - 1];
  if (last && last.status === nextStatus) {
    return base;
  }
  return [...base, { status: nextStatus, changedAt }];
}

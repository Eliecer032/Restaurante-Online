import type { Order, RestaurantSettings } from '../types/models';
import { ORDER_STATUS_META } from '../types/models';
import { formatMoney } from './whatsapp';

export function formatTicketDateTime(timestamp: number): string {
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(new Date(timestamp));
}

export function buildPlainTextTicket(
  order: Order,
  settings: RestaurantSettings
): string {
  const restaurantName = settings.name.trim() || 'Restaurante';
  const line = '----------------------------------------';
  const rows: string[] = [
    restaurantName.toUpperCase(),
    ...(settings.address.trim() ? [settings.address.trim()] : []),
    ...(settings.phone.trim() ? [`Tel: ${settings.phone.trim()}`] : []),
    line,
    `TICKET PEDIDO #${order.code}`,
    `Fecha: ${formatTicketDateTime(order.createdAt)}`,
    `Estado: ${ORDER_STATUS_META[order.status].label}`,
    line,
    `Cliente: ${order.customer}`,
    `Teléfono: ${order.phone}`,
    `Entrega: ${
      order.deliveryType === 'domicilio'
        ? 'Domicilio'
        : order.deliveryType === 'mesa'
        ? `En mesa${order.tableNumber ? ` (Mesa #${order.tableNumber})` : ''}`
        : 'Recoger en restaurante'
    }`,
    ...(order.deliveryType === 'mesa' && order.tableNumber
      ? [`Mesa: #${order.tableNumber}`]
      : []),
    ...(order.deliveryType === 'domicilio' && order.address.trim()
      ? [`Dirección: ${order.address.trim()}`]
      : []),
    `Pago: ${order.paymentMethod}`,
    ...(order.notes.trim() ? [`Notas: ${order.notes.trim()}`] : []),
    line,
    'RESUMEN DE ARTÍCULOS'
  ];

  for (const item of order.items) {
    const lineTotal = formatMoney(item.price * item.quantity, settings.currency);
    const unitPrice = formatMoney(item.price, settings.currency);
    rows.push(`${item.quantity}x ${item.name}`);
    rows.push(`   ${item.quantity} x ${unitPrice} = ${lineTotal}`);
  }

  rows.push(line);
  rows.push(`Subtotal: ${formatMoney(order.subtotal, settings.currency)}`);
  if (order.deliveryCost > 0) {
    rows.push(`Domicilio: ${formatMoney(order.deliveryCost, settings.currency)}`);
  }
  rows.push(`TOTAL: ${formatMoney(order.total, settings.currency)}`);
  rows.push(line);
  rows.push('¡Gracias por su preferencia!');

  return rows.join('\n');
}

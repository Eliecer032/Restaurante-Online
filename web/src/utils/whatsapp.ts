import type { DailyMenu, Order, RestaurantSettings } from '../types/models';

export function formatMoney(amount: number, currency = '$'): string {
  const formatted = new Intl.NumberFormat('es-CO', {
    maximumFractionDigits: 0
  }).format(Math.round(amount));
  return `${currency} ${formatted}`;
}

export function cleanPhone(phone: string): string {
  return phone.replace(/[^0-9]/g, '');
}

export function cleanDialPhone(phone: string): string {
  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/[^0-9]/g, '');
  if (!digits) return '';
  return hasPlus ? `+${digits}` : digits;
}

export function buildTelHref(phone: string): string | null {
  const dialNumber = cleanDialPhone(phone);
  return dialNumber ? `tel:${dialNumber}` : null;
}

export function buildOrderMessage(order: Order, currency = '$'): string {
  const deliveryLabel =
    order.deliveryType === 'domicilio'
      ? 'Domicilio'
      : order.deliveryType === 'mesa'
      ? `En mesa${order.tableNumber ? ` (Mesa #${order.tableNumber})` : ''}`
      : 'Recoger en el restaurante';

  const lines: string[] = [
    `*NUEVO PEDIDO #${order.code}*`,
    `👤 Cliente: ${order.customer}`,
    `📞 Teléfono: ${order.phone}`,
    `🛵 Entrega: ${deliveryLabel}`
  ];

  if (order.deliveryType === 'domicilio') {
    lines.push(`📍 Dirección: ${order.address}`);
  } else if (order.deliveryType === 'mesa' && order.tableNumber) {
    lines.push(`🍽️ Mesa: #${order.tableNumber}`);
  }

  lines.push(`💳 Pago: ${order.paymentMethod}`, '', '*Productos*');

  for (const item of order.items) {
    lines.push(
      `• ${item.quantity} x ${item.name} — ${formatMoney(item.price * item.quantity, currency)}`
    );
  }

  lines.push('', `Subtotal: ${formatMoney(order.subtotal, currency)}`);
  if (order.deliveryCost > 0) {
    lines.push(`Domicilio: ${formatMoney(order.deliveryCost, currency)}`);
  }
  lines.push(`*TOTAL: ${formatMoney(order.total, currency)}*`);

  if (order.notes.trim()) {
    lines.push('', `📝 Observaciones: ${order.notes.trim()}`);
  }

  return lines.join('\n');
}

export function buildDailyMenuMessage(menu: DailyMenu, currency = '$'): string {
  const lines: string[] = [
    'Hola, quiero pedir el menú del día:',
    '',
    `*${menu.name}* (${menu.date})`
  ];
  if (menu.sopa) lines.push(`Sopa: ${menu.sopa}`);
  if (menu.principio) lines.push(`Principio: ${menu.principio}`);
  if (menu.proteina) lines.push(`Proteína: ${menu.proteina}`);
  if (menu.acompanamientos) lines.push(`Acompañamientos: ${menu.acompanamientos}`);
  if (menu.ensalada) lines.push(`Ensalada: ${menu.ensalada}`);
  if (menu.bebida) lines.push(`Bebida: ${menu.bebida}`);
  lines.push('', `Precio: ${formatMoney(menu.price, currency)}`, '', '¿Está disponible?');
  return lines.join('\n');
}

export function openWhatsApp(phone: string, message: string): void {
  const cleaned = cleanPhone(phone);
  const encoded = encodeURIComponent(message);
  const url = cleaned
    ? `https://api.whatsapp.com/send?phone=${cleaned}&text=${encoded}`
    : `https://api.whatsapp.com/send?text=${encoded}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function openGeneralWhatsApp(settings: RestaurantSettings): void {
  openWhatsApp(settings.whatsapp, 'Hola, me gustaría hacer una consulta o pedido 🍽️');
}

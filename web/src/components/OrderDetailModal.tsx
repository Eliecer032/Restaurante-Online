import { Printer, Receipt, Trash2, X } from 'lucide-react';
import {
  ORDER_STATUS_META,
  type Order,
  type OrderStatus,
  type RestaurantSettings
} from '../types/models';
import { formatTicketDateTime } from '../utils/orderTicket';
import { formatMoney } from '../utils/whatsapp';
import { OrderStatusTimeline } from './OrderStatusTimeline';

interface OrderDetailModalProps {
  order: Order | null;
  settings: RestaurantSettings;
  onClose: () => void;
  onStatusChange: (orderId: string, nextStatus: OrderStatus) => Promise<void>;
  onPrintTicket: (orderId: string) => void;
  onDeleteOrder: (orderId: string) => Promise<void>;
}

export function OrderDetailModal({
  order,
  settings,
  onClose,
  onStatusChange,
  onPrintTicket,
  onDeleteOrder
}: OrderDetailModalProps) {
  if (!order) return null;

  const statusMeta = ORDER_STATUS_META[order.status];

  return (
    <div className="backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: '580px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <Receipt size={18} color="#ea580c" />
            <h3>Detalle del pedido #{order.code}</h3>
            <span className={`status-badge ${statusMeta.badgeClass}`}>{statusMeta.label}</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        <div style={{ display: 'grid', gap: '14px' }}>
          {/* Customer summary */}
          <div className="order-detail-box">
            <div className="order-detail-row">
              <span>Fecha</span>
              <strong>{formatTicketDateTime(order.createdAt)}</strong>
            </div>
            <div className="order-detail-row">
              <span>Cliente</span>
              <strong>{order.customer}</strong>
            </div>
            <div className="order-detail-row">
              <span>Teléfono</span>
              <strong>{order.phone}</strong>
            </div>
            <div className="order-detail-row">
              <span>Entrega</span>
              <strong>
                {order.deliveryType === 'domicilio'
                  ? 'Domicilio'
                  : order.deliveryType === 'mesa'
                  ? `En mesa${order.tableNumber ? ` (Mesa #${order.tableNumber})` : ''}`
                  : 'Recoger en local'}
              </strong>
            </div>
            {order.deliveryType === 'mesa' && order.tableNumber && (
              <div className="order-detail-row">
                <span>Mesa</span>
                <strong>Mesa #{order.tableNumber}</strong>
              </div>
            )}
            {order.deliveryType === 'domicilio' && order.address && (
              <div className="order-detail-row">
                <span>Dirección</span>
                <strong style={{ textAlign: 'right' }}>{order.address}</strong>
              </div>
            )}
            <div className="order-detail-row">
              <span>Método de pago</span>
              <strong>{order.paymentMethod}</strong>
            </div>
            {order.notes && (
              <div className="order-detail-notes">
                <strong>Notas:</strong> {order.notes}
              </div>
            )}
          </div>

          {/* Visual Status Timeline */}
          <OrderStatusTimeline order={order} />

          {/* Status update selector */}
          <div className="field">
            <label htmlFor="detail-order-status">Actualizar estado del pedido</label>
            <select
              id="detail-order-status"
              value={order.status}
              onChange={(e) => void onStatusChange(order.id, e.target.value as OrderStatus)}
            >
              {Object.entries(ORDER_STATUS_META).map(([statusKey, meta]) => (
                <option key={statusKey} value={statusKey}>
                  {meta.label}
                </option>
              ))}
            </select>
          </div>

          {/* Order Items & Totals */}
          <div className="order-detail-box">
            <strong style={{ fontSize: '0.82rem', color: '#ea580c' }}>Productos</strong>
            {order.items.map((item, idx) => (
              <div key={`${item.id}-${idx}`} className="order-detail-row">
                <span>
                  {item.quantity}x {item.name}
                </span>
                <strong>{formatMoney(item.price * item.quantity, settings.currency)}</strong>
              </div>
            ))}
            <div className="ticket-divider" style={{ margin: '6px 0' }} />
            <div className="order-detail-row">
              <span>Subtotal</span>
              <span>{formatMoney(order.subtotal, settings.currency)}</span>
            </div>
            {order.deliveryCost > 0 && (
              <div className="order-detail-row">
                <span>Domicilio</span>
                <span>{formatMoney(order.deliveryCost, settings.currency)}</span>
              </div>
            )}
            <div className="order-detail-row" style={{ fontSize: '1rem', color: '#ea580c' }}>
              <strong>Total</strong>
              <strong className="font-serif">
                {formatMoney(order.total, settings.currency)}
              </strong>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
              flexWrap: 'wrap'
            }}
          >
            <button
              type="button"
              className="btn btn-danger-soft btn-sm"
              onClick={async () => {
                await onDeleteOrder(order.id);
                onClose();
              }}
            >
              <Trash2 size={14} />
              Eliminar
            </button>

            <button
              type="button"
              className="btn btn-emerald"
              onClick={() => onPrintTicket(order.id)}
            >
              <Printer size={15} />
              Imprimir ticket
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

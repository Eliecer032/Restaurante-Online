import { Copy, Printer, X } from 'lucide-react';
import { useEffect } from 'react';
import { ORDER_STATUS_META, type Order, type RestaurantSettings } from '../types/models';
import { buildPlainTextTicket, formatTicketDateTime } from '../utils/orderTicket';
import { formatMoney } from '../utils/whatsapp';

interface OrderTicketModalProps {
  open: boolean;
  orders: Order[];
  selectedOrderId: string | null;
  settings: RestaurantSettings;
  onSelectOrder: (orderId: string) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function OrderTicketModal({
  open,
  orders,
  selectedOrderId,
  settings,
  onSelectOrder,
  onClose,
  onNotify
}: OrderTicketModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || orders.length === 0) return null;

  const order = orders.find((o) => o.id === selectedOrderId) ?? orders[0];
  const statusMeta = ORDER_STATUS_META[order.status];
  const restaurantName = settings.name.trim() || 'Restaurante';

  const handleCopy = async () => {
    const text = buildPlainTextTicket(order, settings);
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Ticket copiado al portapapeles');
    } catch {
      onNotify('No se pudo copiar al portapapeles');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="backdrop ticket-backdrop" onClick={onClose}>
      <div
        className="modal-card ticket-modal-card"
        style={{ maxWidth: '500px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Printer size={18} color="#ea580c" />
            <h3>Ticket de pedido</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        <div className="field no-print" style={{ marginBottom: '14px' }}>
          <label htmlFor="ticket-order-selector">Seleccionar pedido</label>
          <select
            id="ticket-order-selector"
            value={order.id}
            onChange={(e) => onSelectOrder(e.target.value)}
          >
            {orders.map((item) => (
              <option key={item.id} value={item.id}>
                #{item.code} · {item.customer} · {formatMoney(item.total, settings.currency)} (
                {ORDER_STATUS_META[item.status].label})
              </option>
            ))}
          </select>
        </div>

        <div className="printable-ticket ticket-paper" aria-label={`Ticket del pedido ${order.code}`}>
          <div className="ticket-header">
            {settings.logo && (
              <div className="ticket-logo-wrap">
                <img src={settings.logo} alt={`Logo ${restaurantName}`} />
              </div>
            )}
            <h4 className="ticket-restaurant-name">{restaurantName}</h4>
            {settings.tagline.trim() && (
              <p className="ticket-meta">{settings.tagline}</p>
            )}
            {settings.address.trim() && (
              <p className="ticket-meta">{settings.address}</p>
            )}
            {settings.phone.trim() && (
              <p className="ticket-meta">Tel: {settings.phone}</p>
            )}
          </div>

          <div className="ticket-divider" />

          <div className="ticket-meta-block">
            <div className="ticket-row">
              <strong>PEDIDO #{order.code}</strong>
              <span>{statusMeta.label}</span>
            </div>
            <div className="ticket-row">
              <span>Fecha:</span>
              <span>{formatTicketDateTime(order.createdAt)}</span>
            </div>
            <div className="ticket-row">
              <span>Cliente:</span>
              <span>{order.customer}</span>
            </div>
            <div className="ticket-row">
              <span>Teléfono:</span>
              <span>{order.phone}</span>
            </div>
            <div className="ticket-row">
              <span>Entrega:</span>
              <span>
                {order.deliveryType === 'domicilio'
                  ? 'Domicilio'
                  : order.deliveryType === 'mesa'
                  ? `En mesa${order.tableNumber ? ` (Mesa #${order.tableNumber})` : ''}`
                  : 'Recoger en local'}
              </span>
            </div>
            {order.deliveryType === 'mesa' && order.tableNumber && (
              <div className="ticket-row">
                <span>Mesa:</span>
                <strong>Mesa #{order.tableNumber}</strong>
              </div>
            )}
            {order.deliveryType === 'domicilio' && order.address.trim() && (
              <div className="ticket-row">
                <span>Dirección:</span>
                <span style={{ textAlign: 'right' }}>{order.address}</span>
              </div>
            )}
            <div className="ticket-row">
              <span>Pago:</span>
              <span>{order.paymentMethod}</span>
            </div>
            {order.notes.trim() && (
              <div className="ticket-notes">
                <strong>Notas:</strong> {order.notes}
              </div>
            )}
          </div>

          <div className="ticket-divider" />

          <table className="ticket-items-table">
            <thead>
              <tr>
                <th>Cant.</th>
                <th>Artículo</th>
                <th style={{ textAlign: 'right' }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item, index) => (
                <tr key={`${item.id}-${index}`}>
                  <td>{item.quantity}x</td>
                  <td>
                    <div>{item.name}</div>
                    <div className="ticket-unit-price">
                      {formatMoney(item.price, settings.currency)} c/u
                    </div>
                  </td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>
                    {formatMoney(item.price * item.quantity, settings.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="ticket-divider" />

          <div className="ticket-totals">
            <div className="ticket-row">
              <span>Subtotal</span>
              <span>{formatMoney(order.subtotal, settings.currency)}</span>
            </div>
            {order.deliveryCost > 0 && (
              <div className="ticket-row">
                <span>Domicilio</span>
                <span>{formatMoney(order.deliveryCost, settings.currency)}</span>
              </div>
            )}
            <div className="ticket-row ticket-grand-total">
              <span>TOTAL</span>
              <span>{formatMoney(order.total, settings.currency)}</span>
            </div>
          </div>

          <div className="ticket-divider" />
          <p className="ticket-footer">¡Gracias por su pedido!</p>
        </div>

        <div
          className="no-print"
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '8px',
            marginTop: '16px',
            flexWrap: 'wrap'
          }}
        >
          <button type="button" className="btn btn-ghost" onClick={handleCopy}>
            <Copy size={15} />
            Copiar texto
          </button>
          <button type="button" className="btn btn-emerald" onClick={handlePrint}>
            <Printer size={15} />
            Imprimir ticket
          </button>
        </div>
      </div>
    </div>
  );
}

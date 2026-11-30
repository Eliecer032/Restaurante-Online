import {
  ClipboardList,
  Clock,
  MessageCircle,
  RefreshCw,
  Search,
  Sparkles,
  X
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  ORDER_STATUS_META,
  type Order,
  type RestaurantSettings
} from '../types/models';
import {
  findOrdersForClient,
  getClientOrderStatusCopy,
  isActiveOrderStatus
} from '../utils/orderLookup';
import { formatTicketDateTime } from '../utils/orderTicket';
import { formatMoney, openWhatsApp } from '../utils/whatsapp';
import { OrderStatusTimeline } from './OrderStatusTimeline';

interface ClientOrderTrackingPanelProps {
  orders: Order[];
  trackedOrderIds: string[];
  selectedOrderId: string | null;
  settings: RestaurantSettings;
  onSelectOrder: (orderId: string) => void;
  onRefreshOrders?: () => Promise<unknown>;
  compact?: boolean;
}

export function ClientOrderTrackingPanel({
  orders,
  trackedOrderIds,
  selectedOrderId,
  settings,
  onSelectOrder,
  onRefreshOrders,
  compact = false
}: ClientOrderTrackingPanelProps) {
  const [lookupQuery, setLookupQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const { trackedOrders, searchMatches, activeOrder } = useMemo(
    () => findOrdersForClient(orders, trackedOrderIds, lookupQuery),
    [orders, trackedOrderIds, lookupQuery]
  );

  const displayedOrder = useMemo(() => {
    if (lookupQuery.trim()) {
      const searchedMatch =
        searchMatches.find((o) => o.id === selectedOrderId) ?? searchMatches[0];
      return searchedMatch ?? null;
    }
    if (selectedOrderId) {
      const exact = orders.find((o) => o.id === selectedOrderId);
      if (exact) return exact;
    }
    return activeOrder;
  }, [lookupQuery, searchMatches, selectedOrderId, orders, activeOrder]);

  useEffect(() => {
    if (!lookupQuery.trim() && !selectedOrderId && activeOrder) {
      onSelectOrder(activeOrder.id);
    }
  }, [lookupQuery, selectedOrderId, activeOrder, onSelectOrder]);

  const selectableChips = useMemo(() => {
    if (lookupQuery.trim()) return searchMatches.slice(0, 6);
    return trackedOrders.slice(0, 6);
  }, [lookupQuery, searchMatches, trackedOrders]);

  const handleRefresh = async () => {
    if (!onRefreshOrders || refreshing) return;
    setRefreshing(true);
    try {
      await onRefreshOrders();
    } finally {
      setRefreshing(false);
    }
  };

  const statusMeta = displayedOrder ? ORDER_STATUS_META[displayedOrder.status] : null;
  const statusCopy = displayedOrder ? getClientOrderStatusCopy(displayedOrder) : null;

  return (
    <div className={`client-tracking-panel ${compact ? 'is-compact' : ''}`}>
      <div className="client-tracking-search-row">
        <div className="search-box client-tracking-search-box">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            value={lookupQuery}
            onChange={(e) => setLookupQuery(e.target.value)}
            placeholder="Ingresa tu código de pedido (ej. 0001) o teléfono..."
            aria-label="Buscar estado de pedido por código o teléfono"
          />
          {lookupQuery && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setLookupQuery('')}
              aria-label="Limpiar búsqueda de pedido"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {onRefreshOrders && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
          >
            <RefreshCw size={14} className={refreshing ? 'spin-icon' : ''} />
            <span>{refreshing ? 'Actualizando...' : 'Actualizar'}</span>
          </button>
        )}
      </div>

      {selectableChips.length > 0 && (
        <div className="client-recent-orders-bar" aria-label="Pedidos recientes">
          <span className="client-recent-label">
            {lookupQuery.trim() ? 'Resultados:' : 'Tus pedidos recientes:'}
          </span>
          <div className="client-recent-chips">
            {selectableChips.map((order) => {
              const isSelected = displayedOrder?.id === order.id;
              const meta = ORDER_STATUS_META[order.status];
              return (
                <button
                  key={order.id}
                  type="button"
                  className={`client-order-chip ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => onSelectOrder(order.id)}
                >
                  <strong>#{order.code}</strong>
                  <span className={`status-badge ${meta.badgeClass}`}>{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {displayedOrder && statusMeta && statusCopy ? (
        <div className="client-order-card" role="region" aria-live="polite">
          <div className="client-order-hero">
            <div className="client-order-hero-top">
              <div>
                <span className="client-order-kicker">
                  <Sparkles size={12} />
                  Estado en tiempo real · Pedido #{displayedOrder.code}
                </span>
                <h3 className="client-order-headline">{statusCopy.headline}</h3>
                <p className="client-order-desc">{statusCopy.description}</p>
              </div>
              <span className={`status-badge ${statusMeta.badgeClass}`}>
                {statusMeta.label}
              </span>
            </div>

            {displayedOrder.status !== 'CANCELADO' && (
              <div className="client-progress-track" aria-label={`Progreso ${statusCopy.progressPercent}%`}>
                <div
                  className="client-progress-fill"
                  style={{ width: `${statusCopy.progressPercent}%` }}
                />
              </div>
            )}
          </div>

          <OrderStatusTimeline order={displayedOrder} />

          <div className="order-detail-box">
            <div className="order-detail-row">
              <span>Cliente</span>
              <strong>{displayedOrder.customer}</strong>
            </div>
            <div className="order-detail-row">
              <span>Fecha del pedido</span>
              <strong>{formatTicketDateTime(displayedOrder.createdAt)}</strong>
            </div>
            <div className="order-detail-row">
              <span>Entrega</span>
              <strong>
                {displayedOrder.deliveryType === 'domicilio'
                  ? `Domicilio${displayedOrder.address ? ` · ${displayedOrder.address}` : ''}`
                  : displayedOrder.deliveryType === 'mesa'
                  ? `En mesa${displayedOrder.tableNumber ? ` (Mesa #${displayedOrder.tableNumber})` : ''}`
                  : 'Recoger en el local'}
              </strong>
            </div>
            <div className="ticket-divider" style={{ margin: '4px 0' }} />
            <strong style={{ fontSize: '0.8rem', color: '#12362a' }}>Resumen de platos</strong>
            {displayedOrder.items.map((item, idx) => (
              <div key={`${item.id}-${idx}`} className="order-detail-row">
                <span>
                  {item.quantity}x {item.name}
                </span>
                <strong>{formatMoney(item.price * item.quantity, settings.currency)}</strong>
              </div>
            ))}
            <div className="order-detail-row" style={{ fontSize: '0.96rem', color: '#12362a', marginTop: '4px' }}>
              <strong>Total</strong>
              <strong className="font-serif">
                {formatMoney(displayedOrder.total, settings.currency)}
              </strong>
            </div>
          </div>

          <div className="client-order-actions">
            <button
              type="button"
              className="btn btn-emerald btn-sm"
              onClick={() =>
                openWhatsApp(
                  settings.whatsapp,
                  `Hola ${settings.name}, quiero consultar por el estado de mi pedido #${displayedOrder.code}.`
                )
              }
            >
              <MessageCircle size={15} />
              <span>Consultar por WhatsApp</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="client-tracking-empty">
          <Clock size={32} color="#12362a" style={{ opacity: 0.75 }} />
          <h4>
            {lookupQuery.trim()
              ? `No encontramos pedidos para "${lookupQuery.trim()}"`
              : 'Consulta el estado de tu pedido en tiempo real'}
          </h4>
          <p>
            {lookupQuery.trim()
              ? 'Verifica el número de pedido (ej. 0001) o los últimos dígitos de tu teléfono e intenta nuevamente.'
              : 'Cuando realices un pedido aparecerá aquí automáticamente, o ingresa tu código de pedido en el buscador.'}
          </p>
        </div>
      )}
    </div>
  );
}

interface ClientOrderTrackingSectionProps {
  orders: Order[];
  trackedOrderIds: string[];
  selectedOrderId: string | null;
  settings: RestaurantSettings;
  onSelectOrder: (orderId: string) => void;
  onRefreshOrders?: () => Promise<unknown>;
}

export function ClientOrderTrackingSection({
  orders,
  trackedOrderIds,
  selectedOrderId,
  settings,
  onSelectOrder,
  onRefreshOrders
}: ClientOrderTrackingSectionProps) {
  return (
    <section id="estado-pedido" className="section client-tracking-section">
      <div className="container">
        <div className="section-header">
          <span className="eyebrow">Seguimiento en vivo</span>
          <h2>Estado de tu pedido</h2>
          <p>
            Consulta en tiempo real si tu pedido está pendiente, confirmado, en preparación o
            listo para entrega.
          </p>
        </div>

        <ClientOrderTrackingPanel
          orders={orders}
          trackedOrderIds={trackedOrderIds}
          selectedOrderId={selectedOrderId}
          settings={settings}
          onSelectOrder={onSelectOrder}
          onRefreshOrders={onRefreshOrders}
        />
      </div>
    </section>
  );
}

interface ClientOrderStatusModalProps {
  open: boolean;
  orders: Order[];
  trackedOrderIds: string[];
  selectedOrderId: string | null;
  settings: RestaurantSettings;
  onClose: () => void;
  onSelectOrder: (orderId: string) => void;
  onRefreshOrders?: () => Promise<unknown>;
}

export function ClientOrderStatusModal({
  open,
  orders,
  trackedOrderIds,
  selectedOrderId,
  settings,
  onClose,
  onSelectOrder,
  onRefreshOrders
}: ClientOrderStatusModalProps) {
  if (!open) return null;

  const activeCount = orders.filter(
    (o) => trackedOrderIds.includes(o.id) && isActiveOrderStatus(o.status)
  ).length;

  return (
    <div className="backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: '620px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <ClipboardList size={18} color="#12362a" />
            <h3>Estado de tu pedido</h3>
            {activeCount > 0 && (
              <span className="client-active-pill">{activeCount} en curso</span>
            )}
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar seguimiento de pedido">
            <X size={20} />
          </button>
        </div>

        <ClientOrderTrackingPanel
          orders={orders}
          trackedOrderIds={trackedOrderIds}
          selectedOrderId={selectedOrderId}
          settings={settings}
          onSelectOrder={onSelectOrder}
          onRefreshOrders={onRefreshOrders}
          compact
        />
      </div>
    </div>
  );
}

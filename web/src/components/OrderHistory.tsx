import {
  Calendar,
  CheckCircle2,
  History,
  Printer,
  Receipt,
  Search,
  Utensils,
  X,
  XCircle
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ORDER_STATUS_META, type Order } from '../types/models';
import {
  filterOrderHistory,
  formatLocalDateInput,
  getOrderCardStatusPulseClass,
  getOrderResolutionTimestamp,
  isHistoricalOrder,
  summarizeOrderHistory,
  type OrderHistoryStatusFilter,
  type OrderStatusPulseEntry
} from '../utils/orderFilters';
import { formatTicketDateTime } from '../utils/orderTicket';
import { formatMoney } from '../utils/whatsapp';

interface OrderHistoryProps {
  restaurantId: string;
  restaurantName: string;
  orders: Order[];
  currency: string;
  statusPulsesByOrderId?: Record<string, OrderStatusPulseEntry>;
  onInspectOrder: (orderId: string) => void;
  onPrintTicket: (orderId: string) => void;
}

type HistoryPreset = 'all' | 'today' | '7d' | '30d' | 'month';

export function OrderHistory({
  restaurantId,
  restaurantName,
  orders,
  currency,
  statusPulsesByOrderId = {},
  onInspectOrder,
  onPrintTicket
}: OrderHistoryProps) {
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [activePreset, setActivePreset] = useState<HistoryPreset | null>('all');
  const [statusFilter, setStatusFilter] = useState<OrderHistoryStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    setStartDate('');
    setEndDate('');
    setActivePreset('all');
    setStatusFilter('all');
    setSearchQuery('');
  }, [restaurantId]);

  const allHistoricalOrders = useMemo(
    () => orders.filter(isHistoricalOrder),
    [orders]
  );

  const dateScopedOrders = useMemo(
    () =>
      filterOrderHistory(orders, {
        startDate,
        endDate,
        statusFilter: 'all',
        searchQuery
      }),
    [orders, startDate, endDate, searchQuery]
  );

  const filteredHistoryOrders = useMemo(
    () =>
      filterOrderHistory(orders, {
        startDate,
        endDate,
        statusFilter,
        searchQuery
      }),
    [orders, startDate, endDate, statusFilter, searchQuery]
  );

  const summary = useMemo(
    () => summarizeOrderHistory(dateScopedOrders),
    [dateScopedOrders]
  );

  const hasDateFilter = Boolean(startDate || endDate);
  const hasAnyFilter = hasDateFilter || statusFilter !== 'all' || Boolean(searchQuery.trim());

  const applyPresetRange = (preset: HistoryPreset) => {
    setActivePreset(preset);
    const now = new Date();
    if (preset === 'all') {
      setStartDate('');
      setEndDate('');
      return;
    }
    const todayStr = formatLocalDateInput(now);
    if (preset === 'today') {
      setStartDate(todayStr);
      setEndDate(todayStr);
      return;
    }
    if (preset === '7d') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
      setStartDate(formatLocalDateInput(start));
      setEndDate(todayStr);
      return;
    }
    if (preset === '30d') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
      setStartDate(formatLocalDateInput(start));
      setEndDate(todayStr);
      return;
    }
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    setStartDate(formatLocalDateInput(monthStart));
    setEndDate(todayStr);
  };

  const resetAllFilters = () => {
    setStartDate('');
    setEndDate('');
    setActivePreset('all');
    setStatusFilter('all');
    setSearchQuery('');
  };

  return (
    <div className="order-history-stack" data-testid="order-history-section">
      <div className="admin-space-note" role="note">
        <History size={16} color="#ea580c" />
        <div>
          <strong>Historial de pedidos cerrados · {restaurantName}</strong>
          <span>
            Consulta pedidos completados (entregados) y cancelados de este restaurante filtrando
            por rango de fechas, estado o cliente.
          </span>
        </div>
      </div>

      <div className="stats-grid order-history-summary-grid">
        <div className="stat-card">
          <div className="stat-value">{summary.totalCount}</div>
          <div className="admin-stat-label">En historial (rango)</div>
        </div>
        <div className="stat-card">
          <div className="stat-value order-history-value-completed">
            {summary.completedCount}
          </div>
          <div className="admin-stat-label">
            Completados · {formatMoney(summary.completedRevenue, currency)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-value order-history-value-cancelled">
            {summary.cancelledCount}
          </div>
          <div className="admin-stat-label">
            Cancelados · {formatMoney(summary.cancelledTotal, currency)}
          </div>
        </div>
      </div>

      <div className="date-filter-card">
        <div className="date-filter-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Calendar size={17} color="#ea580c" />
            <strong>Filtrar historial por fechas</strong>
          </div>
          <span className="date-filter-count" data-testid="order-history-count">
            {filteredHistoryOrders.length} de {allHistoricalOrders.length} pedidos cerrados
          </span>
        </div>

        <div className="date-filter-presets">
          {(
            [
              ['all', 'Todos'],
              ['today', 'Hoy'],
              ['7d', 'Últimos 7 días'],
              ['30d', 'Últimos 30 días'],
              ['month', 'Este mes']
            ] as [HistoryPreset, string][]
          ).map(([presetKey, label]) => (
            <button
              key={presetKey}
              type="button"
              className={`chip ${
                (presetKey === 'all' && !hasDateFilter) ||
                (hasDateFilter && activePreset === presetKey)
                  ? 'active'
                  : ''
              }`}
              onClick={() => applyPresetRange(presetKey)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="date-filter-inputs">
          <div className="field">
            <label htmlFor="history-start-date">Desde</label>
            <input
              id="history-start-date"
              data-testid="history-start-date"
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(e) => {
                setActivePreset(null);
                setStartDate(e.target.value);
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="history-end-date">Hasta</label>
            <input
              id="history-end-date"
              data-testid="history-end-date"
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => {
                setActivePreset(null);
                setEndDate(e.target.value);
              }}
            />
          </div>
          <div className="field order-history-search-field">
            <label htmlFor="history-search-input">Buscar pedido o cliente</label>
            <div className="order-history-search-wrap">
              <Search size={15} className="order-history-search-icon" aria-hidden="true" />
              <input
                id="history-search-input"
                data-testid="history-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="#código, cliente o teléfono..."
              />
            </div>
          </div>
          {hasAnyFilter && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={resetAllFilters}
              data-testid="history-clear-filters-btn"
            >
              <X size={14} />
              Limpiar filtros
            </button>
          )}
        </div>

        <div className="order-history-status-row">
          <span className="order-history-status-label">Estado:</span>
          <div className="order-history-status-pills" role="group" aria-label="Filtrar por estado final">
            <button
              type="button"
              className={`chip ${statusFilter === 'all' ? 'active' : ''}`}
              onClick={() => setStatusFilter('all')}
              data-testid="history-status-all"
            >
              Todos ({summary.totalCount})
            </button>
            <button
              type="button"
              className={`chip ${statusFilter === 'ENTREGADO' ? 'active' : ''}`}
              onClick={() => setStatusFilter('ENTREGADO')}
              data-testid="history-status-completed"
            >
              <CheckCircle2 size={14} />
              Completados ({summary.completedCount})
            </button>
            <button
              type="button"
              className={`chip ${statusFilter === 'CANCELADO' ? 'active' : ''}`}
              onClick={() => setStatusFilter('CANCELADO')}
              data-testid="history-status-cancelled"
            >
              <XCircle size={14} />
              Cancelados ({summary.cancelledCount})
            </button>
          </div>
        </div>
      </div>

      {filteredHistoryOrders.length === 0 ? (
        <div className="empty-orders-card" data-testid="order-history-empty">
          <History size={28} color="#ea580c" />
          <strong>
            {hasAnyFilter
              ? 'No hay pedidos completados o cancelados con los filtros seleccionados'
              : 'Aún no hay pedidos completados o cancelados en el historial'}
          </strong>
          <span className="order-history-empty-hint">
            Los pedidos aparecerán aquí automáticamente en cuanto pasen a estado Entregado o
            Cancelado.
          </span>
          {hasAnyFilter && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={resetAllFilters}
            >
              Restablecer filtros
            </button>
          )}
        </div>
      ) : (
        <div className="order-history-list" data-testid="order-history-list">
          {filteredHistoryOrders.map((order) => {
            const meta = ORDER_STATUS_META[order.status];
            const resolvedAt = getOrderResolutionTimestamp(order);
            const hasDistinctResolvedTime = Math.abs(resolvedAt - order.createdAt) >= 60_000;
            const pulseClass = getOrderCardStatusPulseClass(statusPulsesByOrderId[order.id]);

            return (
              <article
                key={order.id}
                className={`order-card order-history-card ${pulseClass}`.trim()}
                data-testid={`history-order-card-${order.id}`}
              >
                <div className="order-history-card-top">
                  <div>
                    <div className="order-history-card-title">
                      <strong>
                        Pedido #{order.code} · {order.customer}
                      </strong>
                      {order.deliveryType === 'mesa' && order.tableNumber ? (
                        <span className="table-order-badge">
                          <Utensils size={12} />
                          Mesa #{order.tableNumber}
                        </span>
                      ) : null}
                    </div>
                    <div className="order-history-card-meta">
                      <span>Creado: {formatTicketDateTime(order.createdAt)}</span>
                      {hasDistinctResolvedTime && (
                        <span>
                          · {order.status === 'ENTREGADO' ? 'Entregado' : 'Cancelado'}:{' '}
                          {formatTicketDateTime(resolvedAt)}
                        </span>
                      )}
                      <span>
                        {' · '}
                        {order.phone} ·{' '}
                        {order.deliveryType === 'mesa'
                          ? order.tableNumber
                            ? `En mesa · Mesa #${order.tableNumber}`
                            : 'En mesa'
                          : order.deliveryType === 'recoger'
                          ? 'Recoger en local'
                          : order.address}{' '}
                        · {order.paymentMethod}
                      </span>
                    </div>
                  </div>
                  <span className={`status-badge ${meta.badgeClass}`}>{meta.label}</span>
                </div>

                <div className="order-history-card-items">
                  {order.items.map((item) => `${item.quantity}x ${item.name}`).join(' · ')}
                </div>

                {order.notes && (
                  <div className="order-history-card-notes">
                    <strong>Nota:</strong> {order.notes}
                  </div>
                )}

                <div className="order-history-card-bottom">
                  <div className="order-history-total-wrap">
                    <strong className="font-serif order-history-total">
                      {formatMoney(order.total, currency)}
                    </strong>
                    {order.status === 'CANCELADO' && (
                      <span className="order-history-cancelled-note">No sumado a ventas</span>
                    )}
                  </div>

                  <div className="order-history-card-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onInspectOrder(order.id)}
                    >
                      <Receipt size={14} />
                      Ver detalle
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onPrintTicket(order.id)}
                    >
                      <Printer size={14} />
                      Ticket
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { Check, Clock, ChefHat, PackageCheck, Truck, XCircle } from 'lucide-react';
import type { Order, OrderStatus } from '../types/models';
import { ORDER_STATUS_META } from '../types/models';
import { getEffectiveStatusHistory, ORDER_PIPELINE_STEPS } from '../utils/orderHistory';
import { formatTicketDateTime } from '../utils/orderTicket';

interface OrderStatusTimelineProps {
  order: Order;
}

function getStatusIcon(status: OrderStatus, size = 14) {
  switch (status) {
    case 'PENDIENTE':
      return <Clock size={size} />;
    case 'CONFIRMADO':
      return <Check size={size} />;
    case 'PREPARACION':
      return <ChefHat size={size} />;
    case 'CAMINO':
      return <Truck size={size} />;
    case 'ENTREGADO':
      return <PackageCheck size={size} />;
    case 'CANCELADO':
      return <XCircle size={size} />;
  }
}

export function OrderStatusTimeline({ order }: OrderStatusTimelineProps) {
  const history = getEffectiveStatusHistory(order);
  const isCancelled = order.status === 'CANCELADO';
  const currentPipelineIdx = ORDER_PIPELINE_STEPS.indexOf(order.status);

  const stepTimestamps = new Map<OrderStatus, number>();
  for (const entry of history) {
    if (!stepTimestamps.has(entry.status)) {
      stepTimestamps.set(entry.status, entry.changedAt);
    }
  }

  return (
    <div className="timeline-section" aria-label="Línea de tiempo del estado del pedido">
      <div className="timeline-section-header">
        <strong>Línea de tiempo del pedido</strong>
        <span className="timeline-count">
          {history.length} {history.length === 1 ? 'cambio' : 'cambios'}
        </span>
      </div>

      {/* Horizontal Visual Progression Stepper */}
      <div className="timeline-stepper">
        {ORDER_PIPELINE_STEPS.map((step, index) => {
          const isCompleted =
            !isCancelled && currentPipelineIdx >= 0 && index < currentPipelineIdx;
          const isCurrent = !isCancelled && order.status === step;
          const reachedInHistory = stepTimestamps.has(step);
          const stateClass = isCurrent
            ? 'is-current'
            : isCompleted || (isCancelled && reachedInHistory)
            ? 'is-done'
            : 'is-upcoming';
          const label =
            step === 'CAMINO' && order.deliveryType === 'recoger'
              ? 'Listo'
              : step === 'CAMINO' && order.deliveryType === 'mesa'
              ? 'Servido'
              : ORDER_STATUS_META[step].label;

          return (
            <div key={step} className={`timeline-step ${stateClass}`}>
              <div className="timeline-step-track">
                {index > 0 && (
                  <span
                    className={`timeline-connector ${
                      isCompleted || isCurrent ? 'filled' : ''
                    }`}
                  />
                )}
                <span className="timeline-step-node">{getStatusIcon(step, 13)}</span>
                {index < ORDER_PIPELINE_STEPS.length - 1 && (
                  <span
                    className={`timeline-connector ${isCompleted ? 'filled' : ''}`}
                  />
                )}
              </div>
              <span className="timeline-step-label">{label}</span>
            </div>
          );
        })}
      </div>

      {isCancelled && (
        <div className="timeline-cancelled-banner">
          <XCircle size={15} />
          <span>Pedido cancelado</span>
        </div>
      )}

      {/* Chronological Transition History */}
      <div className="timeline-history-list">
        {history.map((entry, idx) => {
          const isLatest = idx === history.length - 1;
          const meta = ORDER_STATUS_META[entry.status];
          return (
            <div
              key={`${entry.status}-${entry.changedAt}-${idx}`}
              className={`timeline-history-item ${isLatest ? 'latest' : ''}`}
            >
              <div className="timeline-rail">
                <span className={`timeline-dot ${meta.badgeClass}`}>
                  {getStatusIcon(entry.status, 12)}
                </span>
                {!isLatest && <span className="timeline-vertical-line" />}
              </div>
              <div className="timeline-history-content">
                <div className="timeline-history-title-row">
                  <span className={`status-badge ${meta.badgeClass}`}>{meta.label}</span>
                  {isLatest && <span className="timeline-current-tag">Actual</span>}
                </div>
                <span className="timeline-history-time">
                  {formatTicketDateTime(entry.changedAt)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

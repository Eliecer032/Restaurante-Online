import { Clock, Flame, LayoutGrid, Repeat, Settings, Utensils } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ORDER_STATUS_META, type Order } from '../types/models';
import {
  computeTableHeatmap,
  formatDurationMinutes,
  getPeriodLabel,
  type TableHeatmapMetric,
  type TableHeatmapPeriod
} from '../utils/tableAnalytics';
import { formatMoney } from '../utils/whatsapp';

interface TableHeatmapPanelProps {
  orders: Order[];
  tableCount: number;
  currency: string;
  onInspectOrder: (orderId: string) => void;
  onFilterOrdersByTable: (tableNumber: number) => void;
  onConfigureTables: () => void;
}

export function TableHeatmapPanel({
  orders,
  tableCount,
  currency,
  onInspectOrder,
  onFilterOrdersByTable,
  onConfigureTables
}: TableHeatmapPanelProps) {
  const [metric, setMetric] = useState<TableHeatmapMetric>('rotation');
  const [period, setPeriod] = useState<TableHeatmapPeriod>('30d');
  const [selectedTableNumber, setSelectedTableNumber] = useState<number | null>(null);

  const summary = useMemo(
    () => computeTableHeatmap(orders, tableCount, metric, period),
    [orders, tableCount, metric, period]
  );

  const selectedTable = useMemo(() => {
    if (summary.tables.length === 0) return null;
    if (selectedTableNumber !== null) {
      const found = summary.tables.find((t) => t.tableNumber === selectedTableNumber);
      if (found) return found;
    }
    return (
      summary.tables.find((t) => t.isOccupied) ||
      summary.tables.find((t) => t.totalOrders > 0) ||
      summary.tables[0]
    );
  }, [summary.tables, selectedTableNumber]);

  if (tableCount <= 0) {
    return (
      <div className="analytics-card">
        <div className="analytics-empty-state">
          <LayoutGrid size={34} style={{ margin: '0 auto 10px', opacity: 0.45 }} />
          <p className="analytics-empty-title">El servicio en mesa está deshabilitado</p>
          <p className="analytics-empty-copy" style={{ marginBottom: '14px' }}>
            Configura la cantidad de mesas numeradas para activar el mapa de calor de rotación y
            tiempo promedio de ocupación.
          </p>
          <button type="button" className="btn btn-emerald" onClick={onConfigureTables}>
            <Settings size={15} />
            Configurar mesas en Restaurante
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className="table-heatmap-section" aria-label="Gestión y mapa de calor de mesas">
      <div className="analytics-card">
        <div className="analytics-header">
          <div>
            <div className="analytics-eyebrow">
              <Flame size={14} />
              Gestión de mesas · Mapa de calor
            </div>
            <h3 style={{ fontSize: '1.28rem' }}>
              Rotación y ocupación promedio por mesa
            </h3>
            <p className="analytics-subtitle">
              Visualiza qué mesas tienen mayor rotación de pedidos o tiempos de estadía más largos
              ({getPeriodLabel(period).toLowerCase()}).
            </p>
          </div>

          <div className="table-heatmap-controls">
            <div className="analytics-toggle" role="group" aria-label="Métrica del mapa de calor">
              <button
                type="button"
                className={`chip ${metric === 'rotation' ? 'active' : ''}`}
                onClick={() => setMetric('rotation')}
              >
                <Repeat size={13} style={{ marginRight: '5px', verticalAlign: '-2px' }} />
                Rotación
              </button>
              <button
                type="button"
                className={`chip ${metric === 'occupancy' ? 'active' : ''}`}
                onClick={() => setMetric('occupancy')}
              >
                <Clock size={13} style={{ marginRight: '5px', verticalAlign: '-2px' }} />
                Tiempo promedio
              </button>
            </div>

            <div className="analytics-toggle" role="group" aria-label="Periodo del mapa de calor">
              {(
                [
                  ['today', 'Hoy'],
                  ['7d', '7 días'],
                  ['30d', '30 días'],
                  ['all', 'Todo']
                ] as [TableHeatmapPeriod, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`chip ${period === key ? 'active' : ''}`}
                  onClick={() => setPeriod(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="analytics-kpis" style={{ marginBottom: '16px' }}>
          <div className="analytics-kpi">
            <span>Ocupación en vivo</span>
            <strong>
              {summary.occupiedCount} / {summary.tableCount} ocupadas
            </strong>
            <small>{summary.freeCount} mesas disponibles ahora</small>
          </div>

          <div className="analytics-kpi">
            <span>Rotación promedio</span>
            <strong>{summary.avgRotationPerTable} ped. / mesa</strong>
            <small>{summary.totalRotations} usos registrados</small>
          </div>

          <div className="analytics-kpi">
            <span>Tiempo promedio en mesa</span>
            <strong>{formatDurationMinutes(summary.overallAvgOccupancyMinutes)}</strong>
            <small>Desde pedido hasta entrega</small>
          </div>

          <div className="analytics-kpi">
            <span>
              {metric === 'rotation' ? 'Mesa de mayor rotación' : 'Mesa de mayor estadía'}
            </span>
            <strong>
              {metric === 'rotation'
                ? summary.busiestTableNumber
                  ? `Mesa #${summary.busiestTableNumber}`
                  : 'Sin actividad'
                : summary.longestStayTableNumber
                ? `Mesa #${summary.longestStayTableNumber}`
                : 'Sin actividad'}
            </strong>
            <small>
              <button
                type="button"
                className="table-config-link"
                onClick={onConfigureTables}
              >
                Ajustar mesas ({tableCount})
              </button>
            </small>
          </div>
        </div>

        <div className="heatmap-legend-bar" aria-label="Escala térmica del mapa de calor">
          <span className="heatmap-legend-title">
            {metric === 'rotation'
              ? 'Intensidad por rotación de pedidos:'
              : 'Intensidad por tiempo de ocupación:'}
          </span>
          <div className="heatmap-legend-swatches">
            <span className="heatmap-legend-item">
              <i className="heatmap-swatch heat-idle" aria-hidden="true" />
              Sin uso
            </span>
            <span className="heatmap-legend-item">
              <i className="heatmap-swatch heat-low" aria-hidden="true" />
              Baja
            </span>
            <span className="heatmap-legend-item">
              <i className="heatmap-swatch heat-medium" aria-hidden="true" />
              Media
            </span>
            <span className="heatmap-legend-item">
              <i className="heatmap-swatch heat-high" aria-hidden="true" />
              Alta
            </span>
            <span className="heatmap-legend-item">
              <i className="heatmap-swatch heat-peak" aria-hidden="true" />
              Pico
            </span>
          </div>
        </div>

        <div className="table-heatmap-grid" role="list" aria-label="Mapa de calor por mesa">
          {summary.tables.map((table) => {
            const isSelected = selectedTable?.tableNumber === table.tableNumber;
            const primaryValue =
              metric === 'rotation'
                ? `${table.totalOrders} ${table.totalOrders === 1 ? 'pedido' : 'pedidos'}`
                : formatDurationMinutes(table.avgOccupancyMinutes);
            const secondaryValue =
              metric === 'rotation'
                ? `Prom. ${formatDurationMinutes(table.avgOccupancyMinutes)}`
                : `${table.totalOrders} ${table.totalOrders === 1 ? 'uso' : 'usos'}`;

            return (
              <button
                key={table.tableNumber}
                type="button"
                role="listitem"
                aria-pressed={isSelected}
                className={`heatmap-cell heat-${table.heatLevel} ${
                  isSelected ? 'is-selected' : ''
                } ${table.isOccupied ? 'is-occupied' : ''}`}
                onClick={() => setSelectedTableNumber(table.tableNumber)}
              >
                <div className="heatmap-cell-top">
                  <span className="heatmap-table-name">
                    <Utensils size={12} aria-hidden="true" />
                    Mesa #{table.tableNumber}
                  </span>
                  {table.isOccupied && table.activeOrder ? (
                    <span
                      className="heatmap-live-pill"
                      title={`Pedido en curso #${table.activeOrder.code}`}
                    >
                      #{table.activeOrder.code}
                    </span>
                  ) : (
                    <span className="heatmap-free-pill">Libre</span>
                  )}
                </div>

                <div className="heatmap-cell-metric">{primaryValue}</div>
                <div className="heatmap-cell-sub">{secondaryValue}</div>

                <div className="heatmap-intensity-track" aria-hidden="true">
                  <div
                    className="heatmap-intensity-fill"
                    style={{ width: `${Math.round(table.heatIntensity * 100)}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {selectedTable && (
          <div className="heatmap-detail-panel" aria-live="polite">
            <div className="heatmap-detail-header">
              <div>
                <div className="heatmap-detail-title-row">
                  <strong>Detalle de Mesa #{selectedTable.tableNumber}</strong>
                  {selectedTable.isOccupied && selectedTable.activeOrder ? (
                    <span className="table-order-badge">
                      Ocupada · Pedido #{selectedTable.activeOrder.code} (
                      {ORDER_STATUS_META[selectedTable.activeOrder.status].label})
                    </span>
                  ) : (
                    <span className="heatmap-free-pill">Disponible actualmente</span>
                  )}
                </div>
                <p className="heatmap-detail-meta">
                  Rotación: {selectedTable.totalOrders} pedidos ({selectedTable.completedOrders}{' '}
                  completados) · Tiempo promedio:{' '}
                  {formatDurationMinutes(selectedTable.avgOccupancyMinutes)} · Ingresos:{' '}
                  {formatMoney(selectedTable.totalRevenue, currency)}
                  {selectedTable.currentElapsedMinutes !== null
                    ? ` · En curso hace ${formatDurationMinutes(selectedTable.currentElapsedMinutes)}`
                    : ''}
                </p>
              </div>

              <div className="heatmap-detail-actions">
                {selectedTable.activeOrder && (
                  <button
                    type="button"
                    className="btn btn-emerald btn-sm"
                    onClick={() => onInspectOrder(selectedTable.activeOrder!.id)}
                  >
                    Ver pedido #{selectedTable.activeOrder.code}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-gold btn-sm"
                  onClick={() => onFilterOrdersByTable(selectedTable.tableNumber)}
                >
                  Historial de Mesa #{selectedTable.tableNumber}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

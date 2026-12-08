import {
  Award,
  BarChart3,
  Calendar,
  CalendarDays,
  Check,
  Download,
  Flame,
  TrendingUp,
  X
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import type { Order } from '../types/models';
import { formatLocalDateInput } from '../utils/orderFilters';
import {
  LAST_MONTH_DAYS,
  LAST_WEEK_DAYS,
  aggregateDailySalesInRange,
  aggregateDailySalesLastMonth,
  aggregateDailySalesLastWeek,
  aggregateMonthlySales,
  aggregatePopularProductsInRange,
  buildSalesCsvContent,
  buildSalesCsvFilename,
  getValidOrdersInCustomRange,
  summarizeAnalyticsInRange,
  summarizeLastWeek,
  type DailySalesPoint,
  type DateRangeAnalyticsSummary,
  type LastWeekSummary,
  type MonthlySalesPoint,
  type PopularMetric,
  type PopularProductPoint,
  type SalesPeriod
} from '../utils/salesAnalytics';
import { formatMoney } from '../utils/whatsapp';

export type {
  DailySalesPoint,
  DateRangeAnalyticsSummary,
  LastWeekSummary,
  MonthlySalesPoint,
  PopularMetric,
  PopularProductPoint,
  SalesPeriod
};

export function aggregateOrderSales(
  orders: Order[],
  period: SalesPeriod
): Array<DailySalesPoint | MonthlySalesPoint> {
  if (period === 'weekly') {
    return aggregateDailySalesLastWeek(orders);
  }
  return period === 'daily'
    ? aggregateDailySalesLastMonth(orders, LAST_MONTH_DAYS)
    : aggregateMonthlySales(orders);
}

interface SalesTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: DailySalesPoint | MonthlySalesPoint }>;
  currency: string;
}

function SalesTooltip({ active, payload, currency }: SalesTooltipProps) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="analytics-tooltip">
      <div className="analytics-tooltip-title">{point.fullDate}</div>
      <div className="analytics-tooltip-row">
        <span>Ventas:</span>
        <strong>{formatMoney(point.total, currency)}</strong>
      </div>
      <div className="analytics-tooltip-row">
        <span>Pedidos válidos:</span>
        <strong>{point.orderCount}</strong>
      </div>
    </div>
  );
}

interface PopularTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: PopularProductPoint }>;
  currency: string;
}

function PopularProductTooltip({ active, payload, currency }: PopularTooltipProps) {
  const item = payload?.[0]?.payload;
  if (!active || !item) return null;

  return (
    <div className="analytics-tooltip">
      <div className="analytics-tooltip-title">{item.name}</div>
      <div className="analytics-tooltip-row">
        <span>Unidades vendidas:</span>
        <strong>{item.quantity} un.</strong>
      </div>
      <div className="analytics-tooltip-row">
        <span>Ingresos generados:</span>
        <strong>{formatMoney(item.revenue, currency)}</strong>
      </div>
      <div className="analytics-tooltip-row">
        <span>Pedidos / Participación:</span>
        <strong>
          {item.orderCount} ped. · {item.sharePct}%
        </strong>
      </div>
    </div>
  );
}

interface SalesAnalyticsPanelProps {
  orders: Order[];
  currency: string;
  restaurantName?: string;
}

type AnalyticsDatePreset = '7d' | '30d' | 'month' | 'all';

const POPULAR_BAR_COLORS = [
  '#ea580c',
  '#f97316',
  '#c2410c',
  '#fb923c',
  '#9a3412',
  '#fdba74',
  '#7c2d12'
];

export function SalesAnalyticsPanel({
  orders,
  currency,
  restaurantName = 'Restaurante'
}: SalesAnalyticsPanelProps) {
  const [period, setPeriod] = useState<SalesPeriod>('daily');
  const [popularMetric, setPopularMetric] = useState<PopularMetric>('quantity');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [activePreset, setActivePreset] = useState<AnalyticsDatePreset | null>('30d');
  const [exportStatus, setExportStatus] = useState<string>('');

  const hasCustomDateFilter = Boolean(startDate || endDate);

  const weeklySummary = useMemo(
    () => summarizeLastWeek(orders),
    [orders]
  );

  const weeklySales7d = useMemo(
    () => aggregateDailySalesLastWeek(orders),
    [orders]
  );

  const scopedRangeData = useMemo(
    () => getValidOrdersInCustomRange(orders, startDate, endDate, LAST_MONTH_DAYS),
    [orders, startDate, endDate]
  );

  const summary = useMemo(
    () => summarizeAnalyticsInRange(orders, startDate, endDate, LAST_MONTH_DAYS),
    [orders, startDate, endDate]
  );

  const dailySalesInRange = useMemo(
    () => aggregateDailySalesInRange(orders, startDate, endDate, LAST_MONTH_DAYS),
    [orders, startDate, endDate]
  );

  const monthlySales = useMemo(
    () =>
      aggregateMonthlySales(
        hasCustomDateFilter ? scopedRangeData.validOrders : orders
      ),
    [hasCustomDateFilter, scopedRangeData.validOrders, orders]
  );

  const popularProducts = useMemo(
    () =>
      aggregatePopularProductsInRange(
        orders,
        startDate,
        endDate,
        7,
        LAST_MONTH_DAYS,
        Date.now(),
        popularMetric
      ),
    [orders, startDate, endDate, popularMetric]
  );

  const applyPresetRange = (preset: AnalyticsDatePreset) => {
    setActivePreset(preset);
    setExportStatus('');
    const now = new Date();
    const todayStr = formatLocalDateInput(now);

    if (preset === '30d') {
      setStartDate('');
      setEndDate('');
      return;
    }

    if (preset === '7d') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
      setStartDate(formatLocalDateInput(start));
      setEndDate(todayStr);
      if (period === 'monthly') setPeriod('daily');
      return;
    }

    if (preset === 'month') {
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(formatLocalDateInput(monthStart));
      setEndDate(todayStr);
      if (period === 'monthly') setPeriod('daily');
      return;
    }

    // 'all': from earliest valid order (or 1 year ago) up to today
    const earliestValid = orders.reduce<number | null>((min, order) => {
      if (order.status === 'CANCELADO' || !Number.isFinite(order.createdAt)) return min;
      return min === null || order.createdAt < min ? order.createdAt : min;
    }, null);
    const fallbackStart = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
    const startObj = earliestValid !== null ? new Date(earliestValid) : fallbackStart;
    setStartDate(formatLocalDateInput(startObj));
    setEndDate(todayStr);
  };

  const resetDateFilter = () => {
    setStartDate('');
    setEndDate('');
    setActivePreset('30d');
    setExportStatus('');
  };

  const handleExportCsv = () => {
    const validOrders = scopedRangeData.validOrders;
    if (validOrders.length === 0) return;

    const csvContent = buildSalesCsvContent(validOrders, currency);
    const filename = buildSalesCsvFilename(
      restaurantName,
      summary.startDateStr,
      summary.endDateStr
    );

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    setExportStatus(
      `CSV descargado (${validOrders.length} ${
        validOrders.length === 1 ? 'pedido' : 'pedidos'
      })`
    );
  };

  const hasWeeklySales = weeklySales7d.some((point) => point.total > 0);
  const activeSalesSeries =
    period === 'weekly' ? weeklySales7d : period === 'daily' ? dailySalesInRange : monthlySales;
  const hasSalesInActiveView = activeSalesSeries.some((point) => point.total > 0);
  const popularChartHeight = Math.max(230, popularProducts.length * 42 + 24);
  const dailyTickInterval =
    activeSalesSeries.length <= 10
      ? 0
      : Math.max(1, Math.floor(activeSalesSeries.length / 7));

  return (
    <section className="analytics-section" aria-label="Visualización de estadísticas y ventas">
      {/* Custom Date Range Filter + CSV Export */}
      <div className="date-filter-card analytics-filter-card" data-testid="analytics-date-filter">
        <div className="date-filter-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <Calendar size={17} color="#ea580c" />
            <strong>Filtrar estadísticas y exportar ventas</strong>
            <span className="analytics-range-badge" data-testid="analytics-active-range">
              {summary.startDateStr} → {summary.endDateStr} · {summary.totalOrders}{' '}
              {summary.totalOrders === 1 ? 'pedido' : 'pedidos'}
            </span>
          </div>

          <div className="analytics-export-actions">
            {exportStatus && (
              <span className="analytics-export-status" role="status">
                <Check size={14} />
                {exportStatus}
              </span>
            )}
            <button
              type="button"
              className="btn btn-primary btn-sm analytics-export-btn"
              onClick={handleExportCsv}
              disabled={scopedRangeData.validOrders.length === 0}
              data-testid="analytics-export-csv-btn"
              title="Descargar ventas filtradas en formato CSV compatible con Excel y Google Sheets"
            >
              <Download size={15} />
              Exportar CSV ({scopedRangeData.validOrders.length})
            </button>
          </div>
        </div>

        <div className="date-filter-presets">
          {(
            [
              ['7d', 'Últimos 7 días'],
              ['30d', 'Últimos 30 días'],
              ['month', 'Este mes'],
              ['all', 'Todo el histórico']
            ] as [AnalyticsDatePreset, string][]
          ).map(([presetKey, label]) => (
            <button
              key={presetKey}
              type="button"
              className={`chip ${activePreset === presetKey ? 'active' : ''}`}
              onClick={() => applyPresetRange(presetKey)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="date-filter-inputs">
          <div className="field">
            <label htmlFor="analytics-start-date">Fecha inicial</label>
            <input
              id="analytics-start-date"
              data-testid="analytics-start-date"
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(e) => {
                setActivePreset(null);
                setExportStatus('');
                setStartDate(e.target.value);
                if (period === 'weekly') setPeriod('daily');
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="analytics-end-date">Fecha final</label>
            <input
              id="analytics-end-date"
              data-testid="analytics-end-date"
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => {
                setActivePreset(null);
                setExportStatus('');
                setEndDate(e.target.value);
                if (period === 'weekly') setPeriod('daily');
              }}
            />
          </div>

          {hasCustomDateFilter && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={resetDateFilter}
              data-testid="analytics-clear-dates-btn"
            >
              <X size={14} />
              Restablecer (30d)
            </button>
          )}
        </div>
      </div>

      <div className="analytics-card">
        <div className="analytics-header">
          <div>
            <div className="analytics-eyebrow">
              <TrendingUp size={14} />
              {summary.isCustomRange
                ? `Período seleccionado · ${summary.dayCount} ${
                    summary.dayCount === 1 ? 'día' : 'días'
                  }`
                : 'Último mes · 30 días'}
            </div>
            <h3 style={{ fontSize: '1.28rem' }}>
              Resumen de ventas y platos populares
            </h3>
            <p className="analytics-subtitle">
              {summary.isCustomRange
                ? `Ingresos diarios y productos vendidos entre ${summary.startDateStr} y ${summary.endDateStr} (excluye pedidos cancelados).`
                : 'Comportamiento de ingresos diarios y demanda de productos durante los últimos 30 días (excluye pedidos cancelados).'}
            </p>
          </div>
        </div>

        <div className="analytics-kpis">
          <div className="analytics-kpi">
            <span>
              {summary.isCustomRange
                ? `Ventas (${summary.dayCount}d)`
                : 'Ventas últimos 30 días'}
            </span>
            <strong>{formatMoney(summary.totalRevenue, currency)}</strong>
            <small>{summary.totalOrders} pedidos válidos</small>
          </div>

          <div className="analytics-kpi">
            <span>
              {summary.isCustomRange ? 'Ticket promedio (rango)' : 'Ticket promedio (30d)'}
            </span>
            <strong>{formatMoney(summary.averageOrder, currency)}</strong>
            <small>{summary.totalUnitsSold} platos vendidos</small>
          </div>

          <div className="analytics-kpi">
            <span>
              {summary.isCustomRange ? 'Mejor día del período' : 'Mejor día del mes'}
            </span>
            <strong>
              {summary.bestDay
                ? `${summary.bestDay.label} · ${formatMoney(summary.bestDay.total, currency)}`
                : 'Sin ventas'}
            </strong>
            <small>
              {summary.activeDays} {summary.activeDays === 1 ? 'día con pedidos' : 'días con pedidos'}
            </small>
          </div>

          <div className="analytics-kpi">
            <span>
              {summary.isCustomRange ? 'Plato estrella (rango)' : 'Plato estrella (30d)'}
            </span>
            <strong>
              {summary.topProduct ? summary.topProduct.name : 'Sin ventas'}
            </strong>
            <small>
              {summary.topProduct
                ? `${summary.topProduct.quantity} un. · ${formatMoney(
                    summary.topProduct.revenue,
                    currency
                  )}`
                : 'Aún sin productos vendidos'}
            </small>
          </div>
        </div>
      </div>

      {/* Dedicated Last 7 Days Daily Sales Bar Chart (Recharts) */}
      <div
        className="analytics-card analytics-weekly-card"
        data-testid="weekly-sales-bar-chart"
      >
        <div className="analytics-header">
          <div>
            <div className="analytics-eyebrow">
              <CalendarDays size={14} />
              Última semana · {LAST_WEEK_DAYS} días
            </div>
            <h4 style={{ fontSize: '1.15rem' }}>
              Ventas diarias de la última semana
            </h4>
            <p className="analytics-subtitle">
              Ingresos diarios de los últimos 7 días con línea de promedio diario (excluye
              cancelados).
            </p>
          </div>

          <div className="analytics-weekly-trend">
            {weeklySummary.changePct !== null ? (
              <span
                className={`analytics-trend-pill ${
                  weeklySummary.changePct > 0
                    ? 'is-up'
                    : weeklySummary.changePct < 0
                    ? 'is-down'
                    : ''
                }`}
              >
                {weeklySummary.changePct > 0 ? '+' : ''}
                {weeklySummary.changePct}% vs. semana anterior
              </span>
            ) : (
              <span className="analytics-trend-pill">
                {weeklySummary.totalOrders > 0
                  ? 'Sin base en semana anterior'
                  : 'Últimos 7 días'}
              </span>
            )}
          </div>
        </div>

        <div className="analytics-weekly-summary">
          <div className="analytics-weekly-stat">
            <span>Total última semana</span>
            <strong>{formatMoney(weeklySummary.totalRevenue, currency)}</strong>
            <small>{weeklySummary.totalOrders} pedidos válidos</small>
          </div>
          <div className="analytics-weekly-stat">
            <span>Promedio diario</span>
            <strong>{formatMoney(weeklySummary.averageDailyRevenue, currency)}</strong>
            <small>{weeklySummary.activeDays}/7 días con ventas</small>
          </div>
          <div className="analytics-weekly-stat">
            <span>Mejor día (7d)</span>
            <strong>
              {weeklySummary.bestDay
                ? `${weeklySummary.bestDay.label} · ${formatMoney(
                    weeklySummary.bestDay.total,
                    currency
                  )}`
                : 'Sin ventas'}
            </strong>
            <small>
              {weeklySummary.bestDay
                ? `${weeklySummary.bestDay.orderCount} ${
                    weeklySummary.bestDay.orderCount === 1 ? 'pedido' : 'pedidos'
                  }`
                : 'Aún sin actividad'}
            </small>
          </div>
          <div className="analytics-weekly-stat">
            <span>Semana previa</span>
            <strong>{formatMoney(weeklySummary.previousWeekRevenue, currency)}</strong>
            <small>7 días anteriores</small>
          </div>
        </div>

        {!hasWeeklySales ? (
          <div className="analytics-empty-state" data-testid="weekly-sales-empty">
            <BarChart3 size={34} style={{ margin: '0 auto 8px', opacity: 0.45 }} />
            <p className="analytics-empty-title">
              Sin ventas registradas en la última semana
            </p>
            <p className="analytics-empty-copy">
              Cuando se registren pedidos válidos en los últimos 7 días verás aquí las barras
              diarias.
            </p>
          </div>
        ) : (
          <div className="analytics-chart-box" style={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={weeklySales7d}
                margin={{ top: 14, right: 16, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f2dfd0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#5d4a3e', fontSize: 12, fontWeight: 600 }}
                  axisLine={{ stroke: '#f2dfd0' }}
                  tickLine={false}
                  interval={0}
                />
                <YAxis
                  tick={{ fill: '#6d5c50', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={58}
                  tickFormatter={(value: number) =>
                    value >= 1000
                      ? `${currency}${Math.round(value / 1000)}k`
                      : `${currency}${value}`
                  }
                />
                <Tooltip
                  cursor={{ fill: 'rgba(249, 115, 22, 0.14)' }}
                  content={<SalesTooltip currency={currency} />}
                />
                {weeklySummary.averageDailyRevenue > 0 && (
                  <ReferenceLine
                    y={weeklySummary.averageDailyRevenue}
                    stroke="#c2410c"
                    strokeDasharray="5 5"
                    ifOverflow="extendDomain"
                    label={{
                      value: 'Prom.',
                      position: 'insideTopRight',
                      fill: '#9a3412',
                      fontSize: 11,
                      fontWeight: 700
                    }}
                  />
                )}
                <Bar
                  dataKey="total"
                  name="Ventas diarias (7 días)"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={48}
                >
                  {weeklySales7d.map((entry) => (
                    <Cell
                      key={entry.key}
                      fill={
                        weeklySummary.bestDay && entry.key === weeklySummary.bestDay.key
                          ? '#c2410c'
                          : entry.total > 0
                          ? '#f97316'
                          : '#f2dfd0'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="analytics-charts-grid">
        {/* Daily / Monthly Sales Chart */}
        <div className="analytics-card analytics-chart-panel">
          <div className="analytics-header">
            <div>
              <div className="analytics-eyebrow">
                <Calendar size={14} />
                {period === 'weekly'
                  ? 'Últimos 7 días'
                  : period === 'daily'
                  ? summary.isCustomRange
                    ? `${summary.startDateStr} → ${summary.endDateStr}`
                    : 'Últimos 30 días'
                  : summary.isCustomRange
                  ? 'Mensual (rango)'
                  : 'Histórico mensual'}
              </div>
              <h4 style={{ fontSize: '1.1rem' }}>
                {period === 'weekly'
                  ? 'Ventas última semana'
                  : period === 'daily'
                  ? `Ventas diarias (${summary.dayCount}d)`
                  : 'Ventas por mes'}
              </h4>
            </div>

            <div className="analytics-toggle" role="group" aria-label="Periodicidad de ventas">
              <button
                type="button"
                className={`chip ${period === 'weekly' ? 'active' : ''}`}
                onClick={() => setPeriod('weekly')}
              >
                <CalendarDays size={13} style={{ marginRight: '5px', verticalAlign: '-2px' }} />
                7 días
              </button>
              <button
                type="button"
                className={`chip ${period === 'daily' ? 'active' : ''}`}
                onClick={() => setPeriod('daily')}
              >
                <Calendar size={13} style={{ marginRight: '5px', verticalAlign: '-2px' }} />
                Diarias ({summary.dayCount}d)
              </button>
              <button
                type="button"
                className={`chip ${period === 'monthly' ? 'active' : ''}`}
                onClick={() => setPeriod('monthly')}
              >
                <BarChart3 size={13} style={{ marginRight: '5px', verticalAlign: '-2px' }} />
                Mensuales
              </button>
            </div>
          </div>

          {!hasSalesInActiveView ? (
            <div className="analytics-empty-state">
              <BarChart3 size={34} style={{ margin: '0 auto 8px', opacity: 0.45 }} />
              <p className="analytics-empty-title">
                {period === 'weekly'
                  ? 'Sin ventas registradas en los últimos 7 días'
                  : period === 'daily'
                  ? summary.isCustomRange
                    ? 'Sin ventas registradas en este rango de fechas'
                    : 'Sin ventas registradas en los últimos 30 días'
                  : 'Sin ventas registradas en el período'}
              </p>
              <p className="analytics-empty-copy">
                Prueba seleccionando otro rango de fechas o espera a que entren pedidos válidos.
              </p>
            </div>
          ) : (
            <div className="analytics-chart-box" style={{ height: 295 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={activeSalesSeries}
                  margin={{ top: 10, right: 10, left: 0, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f2dfd0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#6d5c50', fontSize: 11 }}
                    axisLine={{ stroke: '#f2dfd0' }}
                    tickLine={false}
                    interval={period === 'daily' ? dailyTickInterval : 0}
                    minTickGap={14}
                  />
                  <YAxis
                    tick={{ fill: '#6d5c50', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={54}
                    tickFormatter={(value: number) =>
                      value >= 1000
                        ? `${currency}${Math.round(value / 1000)}k`
                        : `${currency}${value}`
                    }
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(249, 115, 22, 0.14)' }}
                    content={<SalesTooltip currency={currency} />}
                  />
                  <Bar
                    dataKey="total"
                    name="Ventas"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={period === 'daily' ? 18 : 48}
                  >
                    {activeSalesSeries.map((entry) => (
                      <Cell
                        key={entry.key}
                        fill={
                          ((period === 'daily' &&
                            summary.bestDay &&
                            entry.key === summary.bestDay.key) ||
                            (period === 'weekly' &&
                              weeklySummary.bestDay &&
                              entry.key === weeklySummary.bestDay.key))
                            ? '#c2410c'
                            : entry.total > 0
                            ? '#f97316'
                            : '#f2dfd0'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Popular Products (Last 30 Days) Chart */}
        <div className="analytics-card analytics-chart-panel">
          <div className="analytics-header">
            <div>
              <div className="analytics-eyebrow">
                <Flame size={14} />
                {summary.isCustomRange ? 'Ranking del período' : 'Ranking último mes'}
              </div>
              <h4 style={{ fontSize: '1.1rem' }}>Productos más populares</h4>
            </div>

            <div className="analytics-toggle" role="group" aria-label="Métrica de popularidad">
              <button
                type="button"
                className={`chip ${popularMetric === 'quantity' ? 'active' : ''}`}
                onClick={() => setPopularMetric('quantity')}
              >
                Unidades
              </button>
              <button
                type="button"
                className={`chip ${popularMetric === 'revenue' ? 'active' : ''}`}
                onClick={() => setPopularMetric('revenue')}
              >
                Ingresos
              </button>
            </div>
          </div>

          {popularProducts.length === 0 ? (
            <div className="analytics-empty-state">
              <Award size={34} style={{ margin: '0 auto 8px', opacity: 0.45 }} />
              <p className="analytics-empty-title">
                {summary.isCustomRange
                  ? 'Sin platos vendidos en este rango'
                  : 'Sin platos vendidos en los últimos 30 días'}
              </p>
              <p className="analytics-empty-copy">
                Aquí verás el ranking de los platos más pedidos por tus clientes.
              </p>
            </div>
          ) : (
            <>
              <div className="analytics-chart-box" style={{ height: popularChartHeight }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={popularProducts}
                    layout="vertical"
                    margin={{ top: 6, right: 18, left: 6, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#f2dfd0" horizontal={false} />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fill: '#6d5c50', fontSize: 11 }}
                      axisLine={{ stroke: '#f2dfd0' }}
                      tickLine={false}
                      tickFormatter={(value: number) =>
                        popularMetric === 'revenue'
                          ? value >= 1000
                            ? `${currency}${Math.round(value / 1000)}k`
                            : `${currency}${value}`
                          : `${value}`
                      }
                    />
                    <YAxis
                      type="category"
                      dataKey="shortName"
                      width={136}
                      tick={{ fill: '#1f1712', fontSize: 11.5, fontWeight: 500 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(234, 88, 12, 0.08)' }}
                      content={<PopularProductTooltip currency={currency} />}
                    />
                    <Bar
                      dataKey={popularMetric}
                      name={popularMetric === 'quantity' ? 'Unidades' : 'Ingresos'}
                      radius={[0, 8, 8, 0]}
                      maxBarSize={26}
                    >
                      {popularProducts.map((entry, index) => (
                        <Cell
                          key={entry.id}
                          fill={POPULAR_BAR_COLORS[index % POPULAR_BAR_COLORS.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="analytics-popular-list" aria-label="Top productos del mes">
                {popularProducts.slice(0, 4).map((item, idx) => (
                  <div key={item.id} className="analytics-popular-row">
                    <span className={`analytics-rank-pill ${idx === 0 ? 'is-top' : ''}`}>
                      #{idx + 1}
                    </span>
                    <span className="analytics-popular-name">{item.name}</span>
                    <span className="analytics-popular-meta">
                      {item.quantity} un. · {formatMoney(item.revenue, currency)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

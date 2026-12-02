import { Award, BarChart3, Calendar, Flame, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import type { Order } from '../types/models';
import {
  LAST_MONTH_DAYS,
  aggregateDailySalesLastMonth,
  aggregateMonthlySales,
  aggregatePopularProductsLastMonth,
  summarizeLastMonth,
  type DailySalesPoint,
  type MonthlySalesPoint,
  type PopularMetric,
  type PopularProductPoint,
  type SalesPeriod
} from '../utils/salesAnalytics';
import { formatMoney } from '../utils/whatsapp';

export type {
  DailySalesPoint,
  MonthlySalesPoint,
  PopularMetric,
  PopularProductPoint,
  SalesPeriod
};

export function aggregateOrderSales(
  orders: Order[],
  period: SalesPeriod
): Array<DailySalesPoint | MonthlySalesPoint> {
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
}

const POPULAR_BAR_COLORS = [
  '#ea580c',
  '#f97316',
  '#c2410c',
  '#fb923c',
  '#9a3412',
  '#fdba74',
  '#7c2d12'
];

export function SalesAnalyticsPanel({ orders, currency }: SalesAnalyticsPanelProps) {
  const [period, setPeriod] = useState<SalesPeriod>('daily');
  const [popularMetric, setPopularMetric] = useState<PopularMetric>('quantity');

  const summary = useMemo(
    () => summarizeLastMonth(orders, LAST_MONTH_DAYS),
    [orders]
  );

  const dailySales30d = useMemo(
    () => aggregateDailySalesLastMonth(orders, LAST_MONTH_DAYS),
    [orders]
  );

  const monthlySales = useMemo(
    () => aggregateMonthlySales(orders),
    [orders]
  );

  const popularProducts = useMemo(
    () => aggregatePopularProductsLastMonth(orders, 7, LAST_MONTH_DAYS, Date.now(), popularMetric),
    [orders, popularMetric]
  );

  const activeSalesSeries = period === 'daily' ? dailySales30d : monthlySales;
  const hasSalesInActiveView = activeSalesSeries.some((point) => point.total > 0);
  const popularChartHeight = Math.max(230, popularProducts.length * 42 + 24);

  return (
    <section className="analytics-section" aria-label="Visualización de datos del último mes">
      <div className="analytics-card">
        <div className="analytics-header">
          <div>
            <div className="analytics-eyebrow">
              <TrendingUp size={14} />
              Último mes · 30 días
            </div>
            <h3 style={{ fontSize: '1.28rem' }}>
              Resumen de ventas y platos populares
            </h3>
            <p className="analytics-subtitle">
              Comportamiento de ingresos diarios y demanda de productos durante los últimos 30 días
              (excluye pedidos cancelados).
            </p>
          </div>
        </div>

        <div className="analytics-kpis">
          <div className="analytics-kpi">
            <span>Ventas últimos 30 días</span>
            <strong>{formatMoney(summary.totalRevenue, currency)}</strong>
            <small>{summary.totalOrders} pedidos válidos</small>
          </div>

          <div className="analytics-kpi">
            <span>Ticket promedio (30d)</span>
            <strong>{formatMoney(summary.averageOrder, currency)}</strong>
            <small>{summary.totalUnitsSold} platos vendidos</small>
          </div>

          <div className="analytics-kpi">
            <span>Mejor día del mes</span>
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
            <span>Plato estrella (30d)</span>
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

      <div className="analytics-charts-grid">
        {/* Daily / Monthly Sales Chart */}
        <div className="analytics-card analytics-chart-panel">
          <div className="analytics-header">
            <div>
              <div className="analytics-eyebrow">
                <Calendar size={14} />
                {period === 'daily' ? 'Últimos 30 días' : 'Histórico mensual'}
              </div>
              <h4 style={{ fontSize: '1.1rem' }}>
                {period === 'daily' ? 'Ventas diarias' : 'Ventas por mes'}
              </h4>
            </div>

            <div className="analytics-toggle" role="group" aria-label="Periodicidad de ventas">
              <button
                type="button"
                className={`chip ${period === 'daily' ? 'active' : ''}`}
                onClick={() => setPeriod('daily')}
              >
                <Calendar size={13} style={{ marginRight: '5px', verticalAlign: '-2px' }} />
                Diarias (30d)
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
                {period === 'daily'
                  ? 'Sin ventas registradas en los últimos 30 días'
                  : 'Aún no hay pedidos registrados'}
              </p>
              <p className="analytics-empty-copy">
                Cuando entren pedidos válidos aparecerá aquí la evolución diaria de ingresos.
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
                    interval={period === 'daily' ? 4 : 0}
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
                          summary.bestDay &&
                          period === 'daily' &&
                          entry.key === summary.bestDay.key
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
                Ranking último mes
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
                Sin platos vendidos en los últimos 30 días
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

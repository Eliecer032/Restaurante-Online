import { BarChart3, Calendar, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import type { Order } from '../types/models';
import { formatMoney } from '../utils/whatsapp';

export type SalesPeriod = 'daily' | 'monthly';

export interface SalesPoint {
  key: string;
  label: string;
  total: number;
  orderCount: number;
}

export function aggregateOrderSales(orders: Order[], period: SalesPeriod): SalesPoint[] {
  const validOrders = orders.filter((o) => o.status !== 'CANCELADO');
  const buckets = new Map<string, SalesPoint>();

  for (const order of validOrders) {
    const date = new Date(order.createdAt);
    if (Number.isNaN(date.getTime())) continue;

    const year = date.getFullYear();
    const month = date.getMonth();
    const day = date.getDate();

    const key =
      period === 'daily'
        ? `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
        : `${year}-${String(month + 1).padStart(2, '0')}`;

    const label =
      period === 'daily'
        ? new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: 'short' }).format(date)
        : new Intl.DateTimeFormat('es-CO', { month: 'short', year: '2-digit' }).format(date);

    const existing = buckets.get(key);
    if (existing) {
      existing.total += order.total;
      existing.orderCount += 1;
    } else {
      buckets.set(key, {
        key,
        label,
        total: order.total,
        orderCount: 1
      });
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.key.localeCompare(b.key));
}

interface SalesAnalyticsPanelProps {
  orders: Order[];
  currency: string;
}

export function SalesAnalyticsPanel({ orders, currency }: SalesAnalyticsPanelProps) {
  const [period, setPeriod] = useState<SalesPeriod>('daily');

  const chartData = useMemo(
    () => aggregateOrderSales(orders, period),
    [orders, period]
  );

  const periodSummary = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'CANCELADO');
    const totalRevenue = validOrders.reduce((sum, o) => sum + o.total, 0);
    const averageOrder = validOrders.length > 0 ? totalRevenue / validOrders.length : 0;
    const bestBucket = chartData.reduce<SalesPoint | null>(
      (best, curr) => (!best || curr.total > best.total ? curr : best),
      null
    );
    return {
      totalRevenue,
      averageOrder,
      bestBucket
    };
  }, [orders, chartData]);

  return (
    <div className="analytics-card">
      <div className="analytics-header">
        <div>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              color: '#9c7724',
              fontSize: '0.72rem',
              fontWeight: 700,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              marginBottom: '4px'
            }}
          >
            <TrendingUp size={14} />
            Analítica de ventas
          </div>
          <h3 style={{ fontSize: '1.25rem' }}>
            {period === 'daily' ? 'Ventas diarias' : 'Ventas mensuales'}
          </h3>
          <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: '#6f7a74' }}>
            Pedidos válidos acumulados por {period === 'daily' ? 'día' : 'mes'} (excluye
            cancelados).
          </p>
        </div>

        <div className="analytics-toggle" role="group" aria-label="Periodicidad de ventas">
          <button
            type="button"
            className={`chip ${period === 'daily' ? 'active' : ''}`}
            onClick={() => setPeriod('daily')}
          >
            <Calendar size={13} style={{ marginRight: '5px', verticalAlign: '-2px' }} />
            Diarias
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

      <div className="analytics-kpis">
        <div className="analytics-kpi">
          <span>Ticket promedio</span>
          <strong>{formatMoney(periodSummary.averageOrder, currency)}</strong>
        </div>
        <div className="analytics-kpi">
          <span>Mejor {period === 'daily' ? 'día' : 'mes'}</span>
          <strong>
            {periodSummary.bestBucket
              ? `${periodSummary.bestBucket.label} · ${formatMoney(
                  periodSummary.bestBucket.total,
                  currency
                )}`
              : 'Sin datos'}
          </strong>
        </div>
      </div>

      {chartData.length === 0 ? (
        <div
          style={{
            padding: '36px 16px',
            textAlign: 'center',
            color: '#6f7a74',
            background: '#fbf8f3',
            borderRadius: '14px',
            border: '1px dashed #e8e3da'
          }}
        >
          <BarChart3 size={34} style={{ margin: '0 auto 8px', opacity: 0.45 }} />
          <p style={{ margin: 0, fontWeight: 600, color: '#15201b' }}>
            Aún no hay pedidos registrados
          </p>
          <p style={{ margin: '4px 0 0', fontSize: '0.84rem' }}>
            Cuando lleguen pedidos verás aquí el gráfico de ingresos.
          </p>
        </div>
      ) : (
        <div style={{ width: '100%', height: 290 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 12, right: 14, left: 4, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e8e3da" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: '#6f7a74', fontSize: 12 }}
                axisLine={{ stroke: '#e8e3da' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#6f7a74', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(value: number) =>
                  value >= 1000 ? `${currency}${Math.round(value / 1000)}k` : `${currency}${value}`
                }
              />
              <Tooltip
                cursor={{ fill: 'rgba(200, 162, 74, 0.12)' }}
                contentStyle={{
                  backgroundColor: '#ffffff',
                  border: '1px solid #e8e3da',
                  borderRadius: '12px',
                  boxShadow: '0 8px 24px rgba(18, 54, 42, 0.12)',
                  fontSize: '0.84rem'
                }}
                formatter={(value: number, _name: string, item) => [
                  `${formatMoney(value, currency)} (${item?.payload?.orderCount ?? 0} pedidos)`,
                  'Ventas'
                ]}
              />
              <Bar
                dataKey="total"
                name="Ventas"
                fill="#12362a"
                radius={[8, 8, 0, 0]}
                maxBarSize={54}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

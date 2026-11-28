import {
  Calendar,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Star,
  Trash2,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { isFirebaseConfigured } from '../services/firebase';
import {
  deleteCategory,
  deleteDailyMenu,
  deleteOrder,
  deleteProduct,
  refreshOrdersOnce,
  saveCategory,
  saveDailyMenu,
  saveProduct,
  saveSettings,
  toggleProductField,
  updateOrderStatus
} from '../services/firestoreService';
import {
  ORDER_STATUS_META,
  type Category,
  type DailyMenu,
  type Order,
  type OrderStatus,
  type Product,
  type RestaurantSettings
} from '../types/models';
import { filterOrdersByDateRange, formatLocalDateInput } from '../utils/orderFilters';
import { formatTicketDateTime } from '../utils/orderTicket';
import {
  getSoundAlertPreference,
  playNewOrderAlert,
  saveSoundAlertPreference,
  unlockAudioAlert
} from '../utils/soundAlert';
import { formatMoney } from '../utils/whatsapp';
import { ImageUploadField } from './ImageUploadField';
import { OrderDetailModal } from './OrderDetailModal';
import { OrderTicketModal } from './OrderTicketModal';
import { SalesAnalyticsPanel } from './SalesAnalyticsPanel';

interface AdminPinModalProps {
  open: boolean;
  configuredPin: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function AdminPinModal({
  open,
  configuredPin,
  onClose,
  onSuccess
}: AdminPinModalProps) {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const expected = configuredPin.trim() || '2398';
    if (pin.trim() === expected) {
      setPin('');
      setError(null);
      onSuccess();
    } else {
      setError('Contraseña incorrecta');
    }
  };

  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: '400px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Lock size={18} color="#12362a" />
            <h3>Acceso Administrativo</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="admin-pin-input">PIN de administrador</label>
            <div style={{ position: 'relative' }}>
              <input
                id="admin-pin-input"
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  setError(null);
                }}
                placeholder="Ingresa el PIN"
                style={{ width: '100%', paddingRight: '40px' }}
              />
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                aria-label={showPin ? 'Ocultar PIN' : 'Mostrar PIN'}
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#6f7a74'
                }}
              >
                {showPin ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          {error && <span style={{ color: '#c0392b', fontSize: '0.84rem' }}>{error}</span>}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-emerald">
              Ingresar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AdminPanelProps {
  products: Product[];
  categories: Category[];
  dailyMenus: DailyMenu[];
  orders: Order[];
  settings: RestaurantSettings;
  ordersSyncError?: string | null;
  onRefreshOrders?: () => Promise<Order[]>;
  onNotify: (msg: string) => void;
  onExit: () => void;
}

type AdminTab = 'dashboard' | 'orders' | 'products' | 'categories' | 'daily' | 'settings';
type OrdersSyncStatus = 'ok' | 'syncing' | 'paused' | 'error';

const ORDERS_POLL_SECONDS = 60;

export function AdminPanel({
  products,
  categories,
  dailyMenus,
  orders,
  settings,
  ordersSyncError = null,
  onRefreshOrders,
  onNotify,
  onExit
}: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [detailOrderId, setDetailOrderId] = useState<string | null>(null);
  const [ticketOrderId, setTicketOrderId] = useState<string | null>(null);
  const [selectedPrintOrderId, setSelectedPrintOrderId] = useState<string>('');
  const [orderStartDate, setOrderStartDate] = useState<string>('');
  const [orderEndDate, setOrderEndDate] = useState<string>('');
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState<boolean>(true);
  const [soundAlertEnabled, setSoundAlertEnabled] = useState<boolean>(() =>
    getSoundAlertPreference()
  );
  const [isRefreshingOrders, setIsRefreshingOrders] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<OrdersSyncStatus>('ok');
  const [lastSyncedAt, setLastSyncedAt] = useState<number>(() => Date.now());
  const [secondsUntilRefresh, setSecondsUntilRefresh] = useState<number>(ORDERS_POLL_SECONDS);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [settingsForm, setSettingsForm] = useState<RestaurantSettings>(settings);
  const [paymentsText, setPaymentsText] = useState(settings.payments.join(', '));
  const [dailyForm, setDailyForm] = useState<DailyMenu>(
    dailyMenus[0] || {
      id: 'm1',
      date: new Date().toISOString().slice(0, 10),
      name: 'Menú del día',
      image: '',
      sopa: '',
      principio: '',
      proteina: '',
      acompanamientos: '',
      ensalada: '',
      bebida: '',
      price: 18000,
      available: true
    }
  );

  const isRefreshingRef = useRef(false);
  const ordersRef = useRef<Order[]>(orders);
  ordersRef.current = orders;
  const knownOrderIdsRef = useRef<Set<string> | null>(null);
  const alertedPendingOrderIdsRef = useRef<Set<string> | null>(null);
  const soundAlertEnabledRef = useRef<boolean>(soundAlertEnabled);
  const fadeTimersRef = useRef<number[]>([]);
  const [freshlyArrivedOrderIds, setFreshlyArrivedOrderIds] = useState<Set<string>>(
    () => new Set()
  );

  useEffect(() => {
    return () => {
      for (const timerId of fadeTimersRef.current) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  const markOrdersFadeIn = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    setFreshlyArrivedOrderIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        next.add(id);
      }
      return next;
    });
    const timerId = window.setTimeout(() => {
      setFreshlyArrivedOrderIds((prev) => {
        const next = new Set(prev);
        for (const id of ids) {
          next.delete(id);
        }
        return next;
      });
    }, 1800);
    fadeTimersRef.current.push(timerId);
  }, []);

  useEffect(() => {
    soundAlertEnabledRef.current = soundAlertEnabled;
    if (!soundAlertEnabled) return;

    const handleFirstInteraction = () => {
      void unlockAudioAlert();
    };
    window.addEventListener('pointerdown', handleFirstInteraction, { once: true });
    window.addEventListener('keydown', handleFirstInteraction, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };
  }, [soundAlertEnabled]);

  const notifyAndAlertNewPendingOrders = useCallback((candidates: Order[]) => {
    if (!alertedPendingOrderIdsRef.current) {
      alertedPendingOrderIdsRef.current = new Set();
    }
    const unalertedPending = candidates.filter(
      (o) => o.status === 'PENDIENTE' && !alertedPendingOrderIdsRef.current?.has(o.id)
    );
    if (unalertedPending.length === 0) return;

    for (const order of unalertedPending) {
      alertedPendingOrderIdsRef.current.add(order.id);
    }
    if (soundAlertEnabledRef.current) {
      void playNewOrderAlert();
    }
  }, []);

  useEffect(() => {
    if (knownOrderIdsRef.current === null) {
      knownOrderIdsRef.current = new Set(orders.map((o) => o.id));
      alertedPendingOrderIdsRef.current = new Set(orders.map((o) => o.id));
      return;
    }

    const newlyArrived = orders.filter((o) => !knownOrderIdsRef.current?.has(o.id));
    knownOrderIdsRef.current = new Set(orders.map((o) => o.id));
    setLastSyncedAt(Date.now());

    if (newlyArrived.length > 0) {
      markOrdersFadeIn(newlyArrived.map((o) => o.id));
      notifyAndAlertNewPendingOrders(newlyArrived);
      const latest = newlyArrived[0];
      onNotify(`Nuevo pedido #${latest.code} · ${latest.customer}`);
    }
  }, [orders, onNotify, notifyAndAlertNewPendingOrders, markOrdersFadeIn]);

  const runOrdersRefresh = useCallback(
    async (manual = false) => {
      if (isRefreshingRef.current) return;
      isRefreshingRef.current = true;
      setIsRefreshingOrders(true);
      setSyncStatus('syncing');

      const prevKnownIds = new Set(knownOrderIdsRef.current ?? ordersRef.current.map((o) => o.id));

      try {
        const freshOrders = onRefreshOrders ? await onRefreshOrders() : await refreshOrdersOnce();
        const newlyArrived = freshOrders.filter((o) => !prevKnownIds.has(o.id));
        if (newlyArrived.length > 0) {
          notifyAndAlertNewPendingOrders(newlyArrived);
        } else if (manual && freshOrders.length === prevKnownIds.size) {
          onNotify('Lista de pedidos al día');
        }
        setLastSyncedAt(Date.now());
        setSyncStatus(autoRefreshEnabled ? 'ok' : 'paused');
        setSecondsUntilRefresh(ORDERS_POLL_SECONDS);
      } catch {
        setSyncStatus('error');
        if (manual) {
          onNotify('No se pudieron actualizar los pedidos');
        }
      } finally {
        isRefreshingRef.current = false;
        setIsRefreshingOrders(false);
      }
    },
    [autoRefreshEnabled, notifyAndAlertNewPendingOrders, onNotify, onRefreshOrders]
  );

  const handleToggleSoundAlert = async () => {
    const next = !soundAlertEnabled;
    setSoundAlertEnabled(next);
    soundAlertEnabledRef.current = next;
    saveSoundAlertPreference(next);

    if (next) {
      await unlockAudioAlert();
      const played = await playNewOrderAlert();
      onNotify(
        played
          ? 'Alerta sonora activada para nuevos pedidos pendientes'
          : 'Alerta sonora activada (verifica el volumen del navegador)'
      );
    } else {
      onNotify('Alerta sonora desactivada');
    }
  };

  const handleTestSoundAlert = async () => {
    await unlockAudioAlert();
    const played = await playNewOrderAlert();
    if (!played) {
      onNotify('El navegador bloqueó el audio; interactúa con la página e inténtalo de nuevo');
    }
  };

  useEffect(() => {
    if (!autoRefreshEnabled) {
      if (!isRefreshingRef.current) {
        setSyncStatus('paused');
      }
      return;
    }

    if (!isRefreshingRef.current) {
      setSyncStatus('ok');
    }

    const timer = window.setInterval(() => {
      setSecondsUntilRefresh((prev) => {
        if (prev <= 1) {
          void runOrdersRefresh(false);
          return ORDERS_POLL_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [autoRefreshEnabled, runOrdersRefresh]);

  const lastSyncedLabel = useMemo(
    () =>
      new Intl.DateTimeFormat('es-CO', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      }).format(new Date(lastSyncedAt)),
    [lastSyncedAt]
  );

  const filteredOrders = useMemo(
    () => filterOrdersByDateRange(orders, orderStartDate, orderEndDate),
    [orders, orderStartDate, orderEndDate]
  );

  const hasDateFilter = Boolean(orderStartDate || orderEndDate);

  const applyPresetRange = (preset: 'all' | 'today' | '7d' | 'month') => {
    const now = new Date();
    if (preset === 'all') {
      setOrderStartDate('');
      setOrderEndDate('');
      return;
    }
    const todayStr = formatLocalDateInput(now);
    if (preset === 'today') {
      setOrderStartDate(todayStr);
      setOrderEndDate(todayStr);
      return;
    }
    if (preset === '7d') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
      setOrderStartDate(formatLocalDateInput(start));
      setOrderEndDate(todayStr);
      return;
    }
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    setOrderStartDate(formatLocalDateInput(monthStart));
    setOrderEndDate(todayStr);
  };

  const pendingOrders = orders.filter((o) => o.status === 'PENDIENTE').length;
  const totalSales = orders
    .filter((o) => o.status !== 'CANCELADO')
    .reduce((sum, o) => sum + o.total, 0);

  const cloudSyncActive = isFirebaseConfigured();
  const effectiveSyncStatus: OrdersSyncStatus = ordersSyncError ? 'error' : syncStatus;

  return (
    <section className="section">
      <div className="container">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
            marginBottom: '16px'
          }}
        >
          <div>
            <span className="eyebrow">Administración</span>
            <h2>Panel de control</h2>
          </div>
          <button type="button" className="btn btn-ghost" onClick={onExit}>
            Volver al menú público
          </button>
        </div>

        <div
          className={`orders-live-status status-${effectiveSyncStatus}`}
          role="status"
          aria-live="polite"
        >
          <div className="orders-live-info">
            <span className={`live-dot ${effectiveSyncStatus}`} aria-hidden="true" />
            <div>
              <strong>
                {effectiveSyncStatus === 'syncing'
                  ? 'Actualizando pedidos...'
                  : effectiveSyncStatus === 'error'
                  ? 'Error al sincronizar pedidos'
                  : autoRefreshEnabled
                  ? `Auto-refresco activo · próx. en ${secondsUntilRefresh}s`
                  : 'Auto-refresco pausado'}
              </strong>
              <span className="orders-live-meta">
                {ordersSyncError
                  ? `Sincronización interrumpida: ${ordersSyncError}`
                  : cloudSyncActive
                  ? `Nube sincronizada · Última actualización: ${lastSyncedLabel}`
                  : `Modo local · Última actualización: ${lastSyncedLabel}`}
              </span>
            </div>
          </div>

          <div className="orders-live-actions">
            <button
              type="button"
              className={`btn btn-sm ${soundAlertEnabled ? 'btn-gold' : 'btn-ghost'}`}
              aria-pressed={soundAlertEnabled}
              onClick={() => void handleToggleSoundAlert()}
              title={
                soundAlertEnabled
                  ? 'Desactivar alerta sonora de nuevos pedidos pendientes'
                  : 'Activar alerta sonora al detectar nuevos pedidos pendientes'
              }
            >
              {soundAlertEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
              {soundAlertEnabled ? 'Sonido: ON' : 'Sonido: OFF'}
            </button>
            {soundAlertEnabled && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => void handleTestSoundAlert()}
                title="Probar alerta sonora"
              >
                Probar
              </button>
            )}
            <button
              type="button"
              className={`btn btn-sm ${autoRefreshEnabled ? 'btn-emerald' : 'btn-ghost'}`}
              onClick={() => {
                setAutoRefreshEnabled((prev) => {
                  const next = !prev;
                  setSecondsUntilRefresh(ORDERS_POLL_SECONDS);
                  setSyncStatus(next ? 'ok' : 'paused');
                  return next;
                });
              }}
            >
              {autoRefreshEnabled ? 'Auto 60s: ON' : 'Auto 60s: OFF'}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={isRefreshingOrders}
              onClick={() => {
                if (soundAlertEnabledRef.current) {
                  void unlockAudioAlert();
                }
                void runOrdersRefresh(true);
              }}
            >
              <RefreshCw size={14} className={isRefreshingOrders ? 'spin-icon' : ''} />
              Actualizar
            </button>
          </div>
        </div>

        <div className="admin-tabs">
          {(
            [
              ['dashboard', 'Resumen'],
              ['orders', `Pedidos (${orders.length})`],
              ['products', `Carta (${products.length})`],
              ['categories', 'Categorías'],
              ['daily', 'Menú del día'],
              ['settings', 'Restaurante']
            ] as [AdminTab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`chip ${tab === key ? 'active' : ''}`}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'dashboard' && (
          <div>
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-value">{orders.length}</div>
                <div style={{ fontSize: '0.8rem', color: '#6f7a74' }}>Pedidos totales</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{pendingOrders}</div>
                <div style={{ fontSize: '0.8rem', color: '#6f7a74' }}>Pendientes</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{products.length}</div>
                <div style={{ fontSize: '0.8rem', color: '#6f7a74' }}>Platos en carta</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{formatMoney(totalSales, settings.currency)}</div>
                <div style={{ fontSize: '0.8rem', color: '#6f7a74' }}>Ventas acumuladas</div>
              </div>
            </div>

            <SalesAnalyticsPanel orders={orders} currency={settings.currency} />
          </div>
        )}

        {tab === 'orders' && (
          <div style={{ display: 'grid', gap: '12px' }}>
            <div className="date-filter-card">
              <div className="date-filter-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Calendar size={17} color="#12362a" />
                  <strong>Filtrar pedidos por fecha</strong>
                </div>
                <span className="date-filter-count">
                  {filteredOrders.length} de {orders.length} pedidos
                </span>
              </div>

              <div className="date-filter-presets">
                <button
                  type="button"
                  className={`chip ${!hasDateFilter ? 'active' : ''}`}
                  onClick={() => applyPresetRange('all')}
                >
                  Todos
                </button>
                <button
                  type="button"
                  className="chip"
                  onClick={() => applyPresetRange('today')}
                >
                  Hoy
                </button>
                <button
                  type="button"
                  className="chip"
                  onClick={() => applyPresetRange('7d')}
                >
                  Últimos 7 días
                </button>
                <button
                  type="button"
                  className="chip"
                  onClick={() => applyPresetRange('month')}
                >
                  Este mes
                </button>
              </div>

              <div className="date-filter-inputs">
                <div className="field">
                  <label htmlFor="orders-start-date">Desde</label>
                  <input
                    id="orders-start-date"
                    type="date"
                    value={orderStartDate}
                    max={orderEndDate || undefined}
                    onChange={(e) => setOrderStartDate(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="orders-end-date">Hasta</label>
                  <input
                    id="orders-end-date"
                    type="date"
                    value={orderEndDate}
                    min={orderStartDate || undefined}
                    onChange={(e) => setOrderEndDate(e.target.value)}
                  />
                </div>
                {hasDateFilter && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => applyPresetRange('all')}
                  >
                    <X size={14} />
                    Limpiar fechas
                  </button>
                )}
              </div>
            </div>

            {filteredOrders.length > 0 && (
              <div className="ticket-toolbar">
                <div className="field" style={{ flex: 1, minWidth: '220px' }}>
                  <label htmlFor="admin-print-order-select">Imprimir ticket de pedido</label>
                  <select
                    id="admin-print-order-select"
                    value={
                      filteredOrders.some((o) => o.id === selectedPrintOrderId)
                        ? selectedPrintOrderId
                        : filteredOrders[0].id
                    }
                    onChange={(e) => setSelectedPrintOrderId(e.target.value)}
                  >
                    {filteredOrders.map((o) => (
                      <option key={o.id} value={o.id}>
                        #{o.code} · {o.customer} · {formatMoney(o.total, settings.currency)}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  className="btn btn-emerald"
                  onClick={() => {
                    const targetId = filteredOrders.some((o) => o.id === selectedPrintOrderId)
                      ? selectedPrintOrderId
                      : filteredOrders[0].id;
                    setTicketOrderId(targetId);
                  }}
                >
                  <Printer size={16} />
                  Vista previa e imprimir
                </button>
              </div>
            )}

            {filteredOrders.length === 0 ? (
              <div className="empty-orders-card">
                <Calendar size={28} color="#9c7724" />
                <strong>
                  {hasDateFilter
                    ? 'No hay pedidos en el rango de fechas seleccionado'
                    : 'Aún no hay pedidos registrados'}
                </strong>
                {hasDateFilter && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => applyPresetRange('all')}
                  >
                    Mostrar todos los pedidos
                  </button>
                )}
              </div>
            ) : (
              filteredOrders.map((order) => {
                const meta = ORDER_STATUS_META[order.status];
                const isNewOrder = freshlyArrivedOrderIds.has(order.id);
                return (
                  <div
                    key={order.id}
                    className={`order-card ${isNewOrder ? 'is-new-order-fade-in' : ''}`}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '10px',
                        flexWrap: 'wrap'
                      }}
                    >
                      <div>
                        <strong>
                          Pedido #{order.code} · {order.customer}
                        </strong>
                        <div style={{ fontSize: '0.82rem', color: '#6f7a74' }}>
                          {formatTicketDateTime(order.createdAt)} · {order.phone} · {order.address} ·{' '}
                          {order.paymentMethod}
                        </div>
                      </div>
                      <span className={`status-badge ${meta.badgeClass}`}>{meta.label}</span>
                    </div>

                    <div style={{ margin: '10px 0', fontSize: '0.86rem' }}>
                      {order.items.map((i) => `${i.quantity}x ${i.name}`).join(' · ')}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '10px',
                        flexWrap: 'wrap'
                      }}
                    >
                      <strong className="font-serif" style={{ color: '#12362a' }}>
                        {formatMoney(order.total, settings.currency)}
                      </strong>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setDetailOrderId(order.id)}
                        >
                          <Receipt size={14} />
                          Detalle
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setTicketOrderId(order.id)}
                        >
                          <Printer size={14} />
                          Ticket
                        </button>
                        <select
                          value={order.status}
                          onChange={async (e) => {
                            await updateOrderStatus(
                              order.id,
                              e.target.value as OrderStatus,
                              order
                            );
                            await onRefreshOrders?.();
                            onNotify('Estado actualizado');
                          }}
                          style={{
                            padding: '6px 10px',
                            borderRadius: '8px',
                            border: '1px solid #e8e3da'
                          }}
                        >
                          {Object.entries(ORDER_STATUS_META).map(([statusKey, statusMeta]) => (
                            <option key={statusKey} value={statusKey}>
                              {statusMeta.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="btn btn-danger-soft btn-sm"
                          onClick={async () => {
                            await deleteOrder(order.id);
                            await onRefreshOrders?.();
                            onNotify('Pedido eliminado');
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'products' && (
          <div>
            <div style={{ marginBottom: '14px' }}>
              <button
                type="button"
                className="btn btn-emerald"
                onClick={() =>
                  setEditingProduct({
                    id: '',
                    name: '',
                    categoryId: categories[0]?.id || 'cat_fuertes',
                    price: 20000,
                    description: '',
                    ingredients: '',
                    image: '',
                    active: true,
                    featured: false
                  })
                }
              >
                <Plus size={16} />
                Nuevo plato
              </button>
            </div>

            <div className="dishes-grid">
              {products.map((p) => (
                <div key={p.id} className="dish-card">
                  <div
                    className="dish-media"
                    onClick={() => setEditingProduct(p)}
                    title="Editar plato y foto"
                  >
                    {p.image ? (
                      <img src={p.image} alt={p.name} loading="lazy" />
                    ) : (
                      <div className="dish-placeholder">
                        <UtensilsCrossed size={24} />
                      </div>
                    )}
                  </div>
                  <div className="dish-body">
                    <div>
                      <h3 className="dish-title" onClick={() => setEditingProduct(p)}>
                        {p.name}
                      </h3>
                      <p className="dish-desc">{p.description}</p>
                      <strong className="dish-price">
                        {formatMoney(p.price, settings.currency)}
                      </strong>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        gap: '6px',
                        flexWrap: 'wrap',
                        marginTop: '12px'
                      }}
                    >
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setEditingProduct(p)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={async () => {
                          await toggleProductField(p.id, 'active', !p.active);
                          onNotify(p.active ? 'Marcado agotado' : 'Plato activo');
                        }}
                      >
                        {p.active ? 'Disponible' : 'Agotado'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={async () => {
                          await toggleProductField(p.id, 'featured', !p.featured);
                          onNotify(p.featured ? 'Quitado de destacados' : 'Plato destacado');
                        }}
                      >
                        <Star size={13} fill={p.featured ? '#c8a24a' : 'none'} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-soft btn-sm"
                        onClick={async () => {
                          await deleteProduct(p.id);
                          onNotify('Plato eliminado');
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {editingProduct && (
              <div className="backdrop" onClick={() => setEditingProduct(null)}>
                <div className="modal-card" onClick={(e) => e.stopPropagation()}>
                  <div className="modal-header">
                    <h3>{editingProduct.id ? 'Editar plato' : 'Nuevo plato'}</h3>
                    <button type="button" onClick={() => setEditingProduct(null)}>
                      <X size={20} />
                    </button>
                  </div>
                  <form
                    className="form-grid"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!editingProduct.name.trim()) return;
                      await saveProduct(editingProduct);
                      setEditingProduct(null);
                      onNotify('Plato guardado');
                    }}
                  >
                    <div className="field">
                      <label>Nombre</label>
                      <input
                        value={editingProduct.name}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, name: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="field">
                      <label>Categoría</label>
                      <select
                        value={editingProduct.categoryId}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            categoryId: e.target.value
                          })
                        }
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label>Precio</label>
                      <input
                        type="number"
                        value={editingProduct.price}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            price: Number(e.target.value) || 0
                          })
                        }
                      />
                    </div>
                    <ImageUploadField
                      label="Foto del plato"
                      inputId="product-image-url"
                      value={editingProduct.image}
                      onChange={(nextImage) =>
                        setEditingProduct({ ...editingProduct, image: nextImage })
                      }
                    />
                    <div className="field">
                      <label>Descripción</label>
                      <textarea
                        rows={2}
                        value={editingProduct.description}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            description: e.target.value
                          })
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Ingredientes</label>
                      <input
                        value={editingProduct.ingredients}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            ingredients: e.target.value
                          })
                        }
                      />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => setEditingProduct(null)}
                      >
                        Cancelar
                      </button>
                      <button type="submit" className="btn btn-gold">
                        Guardar plato
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'categories' && (
          <div style={{ maxWidth: '520px' }}>
            <form
              style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newCategoryName.trim()) return;
                await saveCategory({
                  id: `cat_${Date.now()}`,
                  name: newCategoryName.trim(),
                  order: categories.length + 1
                });
                setNewCategoryName('');
                onNotify('Categoría agregada');
              }}
            >
              <input
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="Nueva categoría"
                style={{
                  flex: 1,
                  padding: '10px 14px',
                  borderRadius: '10px',
                  border: '1px solid #e8e3da',
                  background: '#fff'
                }}
              />
              <button type="submit" className="btn btn-emerald">
                Agregar
              </button>
            </form>

            <div style={{ display: 'grid', gap: '8px' }}>
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  style={{
                    background: '#fff',
                    border: '1px solid #e8e3da',
                    borderRadius: '12px',
                    padding: '12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <strong>{cat.name}</strong>
                  <button
                    type="button"
                    className="btn btn-danger-soft btn-sm"
                    onClick={async () => {
                      await deleteCategory(cat.id);
                      onNotify('Categoría eliminada');
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'daily' && (
          <div className="modal-card" style={{ maxWidth: '600px' }}>
            <form
              className="form-grid"
              onSubmit={async (e) => {
                e.preventDefault();
                await saveDailyMenu(dailyForm);
                onNotify('Menú del día guardado');
              }}
            >
              <div className="field">
                <label>Nombre del menú</label>
                <input
                  value={dailyForm.name}
                  onChange={(e) => setDailyForm({ ...dailyForm, name: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Fecha</label>
                <input
                  type="date"
                  value={dailyForm.date}
                  onChange={(e) => setDailyForm({ ...dailyForm, date: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Sopa</label>
                <input
                  value={dailyForm.sopa}
                  onChange={(e) => setDailyForm({ ...dailyForm, sopa: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Principio</label>
                <input
                  value={dailyForm.principio}
                  onChange={(e) =>
                    setDailyForm({ ...dailyForm, principio: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>Proteína</label>
                <input
                  value={dailyForm.proteina}
                  onChange={(e) =>
                    setDailyForm({ ...dailyForm, proteina: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>Acompañamientos</label>
                <input
                  value={dailyForm.acompanamientos}
                  onChange={(e) =>
                    setDailyForm({ ...dailyForm, acompanamientos: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>Bebida</label>
                <input
                  value={dailyForm.bebida}
                  onChange={(e) => setDailyForm({ ...dailyForm, bebida: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Precio</label>
                <input
                  type="number"
                  value={dailyForm.price}
                  onChange={(e) =>
                    setDailyForm({ ...dailyForm, price: Number(e.target.value) || 0 })
                  }
                />
              </div>
              <ImageUploadField
                label="Foto del menú del día"
                inputId="daily-menu-image-url"
                value={dailyForm.image}
                onChange={(nextImage) => setDailyForm({ ...dailyForm, image: nextImage })}
              />
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                {dailyMenus[0] && (
                  <button
                    type="button"
                    className="btn btn-danger-soft"
                    onClick={async () => {
                      await deleteDailyMenu(dailyMenus[0].id);
                      onNotify('Menú del día eliminado');
                    }}
                  >
                    Eliminar
                  </button>
                )}
                <button type="submit" className="btn btn-gold">
                  Guardar menú del día
                </button>
              </div>
            </form>
          </div>
        )}

        {tab === 'settings' && (
          <div className="modal-card" style={{ maxWidth: '640px' }}>
            <form
              className="form-grid"
              onSubmit={async (e) => {
                e.preventDefault();
                const updated: RestaurantSettings = {
                  ...settingsForm,
                  payments: paymentsText
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                };
                await saveSettings(updated);
                onNotify('Información del restaurante guardada');
              }}
            >
              <div className="field">
                <label>Nombre del restaurante</label>
                <input
                  value={settingsForm.name}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, name: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>Eslogan</label>
                <input
                  value={settingsForm.tagline}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, tagline: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>Descripción</label>
                <textarea
                  rows={3}
                  value={settingsForm.description}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, description: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>Teléfono y WhatsApp</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <input
                    value={settingsForm.phone}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, phone: e.target.value })
                    }
                    placeholder="Teléfono"
                  />
                  <input
                    value={settingsForm.whatsapp}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, whatsapp: e.target.value })
                    }
                    placeholder="WhatsApp (+573005199637)"
                  />
                </div>
              </div>
              <div className="field">
                <label>Dirección y horario</label>
                <input
                  value={settingsForm.address}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, address: e.target.value })
                  }
                  placeholder="Dirección"
                />
                <input
                  value={settingsForm.hours}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, hours: e.target.value })
                  }
                  placeholder="Horario"
                />
              </div>
              <div className="field">
                <label>Costo de domicilio y moneda</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <input
                    type="number"
                    value={settingsForm.deliveryCost}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        deliveryCost: Number(e.target.value) || 0
                      })
                    }
                  />
                  <input
                    value={settingsForm.currency}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, currency: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="field">
                <label>Métodos de pago (separados por coma)</label>
                <input
                  value={paymentsText}
                  onChange={(e) => setPaymentsText(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Nuevo PIN administrativo</label>
                <input
                  type="password"
                  value={settingsForm.adminPin}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, adminPin: e.target.value })
                  }
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-gold">
                  Guardar configuración
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      <OrderDetailModal
        order={orders.find((o) => o.id === detailOrderId) ?? null}
        settings={settings}
        onClose={() => setDetailOrderId(null)}
        onStatusChange={async (orderId, nextStatus) => {
          const target = orders.find((o) => o.id === orderId);
          await updateOrderStatus(orderId, nextStatus, target);
          await onRefreshOrders?.();
          onNotify('Estado actualizado');
        }}
        onPrintTicket={(orderId) => setTicketOrderId(orderId)}
        onDeleteOrder={async (orderId) => {
          await deleteOrder(orderId);
          await onRefreshOrders?.();
          onNotify('Pedido eliminado');
        }}
      />

      <OrderTicketModal
        open={ticketOrderId !== null}
        orders={orders}
        selectedOrderId={ticketOrderId}
        settings={settings}
        onSelectOrder={(orderId) => setTicketOrderId(orderId)}
        onClose={() => setTicketOrderId(null)}
        onNotify={onNotify}
      />
    </section>
  );
}

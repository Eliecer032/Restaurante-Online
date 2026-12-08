import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellOff,
  BellRing,
  Calendar,
  Check,
  Clock,
  Eye,
  EyeOff,
  Lock,
  Mic,
  MicOff,
  Minus,
  Package,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Star,
  Store,
  Trash2,
  UserCheck,
  Utensils,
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
  fetchRestaurantAdminPin,
  fetchSuperAdminPin,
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
  type AdminSession,
  type Category,
  type DailyMenu,
  type Order,
  type OrderStatus,
  type Product,
  type RestaurantProfile,
  type RestaurantSettings
} from '../types/models';
import {
  detectStatusUpdatedOrders,
  filterOrdersByDateRange,
  formatLocalDateInput,
  getOrderCardStatusPulseClass,
  isHistoricalOrder,
  summarizePendingAttentionOrders,
  type OrderStatusPulseEntry
} from '../utils/orderFilters';
import { formatTicketDateTime } from '../utils/orderTicket';
import {
  getSoundAlertPreference,
  playNewOrderAlert,
  saveSoundAlertPreference,
  unlockAudioAlert
} from '../utils/soundAlert';
import {
  formatVoiceVolumePercent,
  getPendingReminderIntervalSeconds,
  getPendingReminderPreference,
  getPendingUnconfirmedOrders,
  getVoiceAlertPreference,
  getVoiceAlertVolume,
  isVoiceAlertSupported,
  normalizePendingReminderSeconds,
  normalizeVoiceVolume,
  savePendingReminderIntervalSeconds,
  savePendingReminderPreference,
  saveVoiceAlertPreference,
  saveVoiceAlertVolume,
  shouldTriggerPendingReminder,
  speakNewOrderVoiceAlert,
  speakPendingUnconfirmedVoiceAlert,
  speakVoiceMessage,
  stopVoiceAlert,
  unlockVoiceAlert
} from '../utils/voiceAlert';
import {
  disableAndUnsubscribeWebPush,
  formatAdminTabTitle,
  formatPushPermissionLabel,
  getNotificationPermission,
  getWebPushPreference,
  inspectServiceWorkerStatus,
  isServiceWorkerSupported,
  registerWebPushServiceWorker,
  requestWebPushPermission,
  saveWebPushPreference,
  triggerOrderWebPushNotification,
  triggerPendingReminderWebPushNotification,
  updateAndRefreshServiceWorker,
  type ServiceWorkerStatusSnapshot,
  type WebPushPermissionState
} from '../utils/webPushNotifications';
import {
  DEFAULT_LOW_STOCK_THRESHOLD,
  getProductStockStatus,
  normalizeLowStockThreshold,
  normalizeStock
} from '../utils/productStock';
import {
  isSuperAdminRole,
  normalizeRestaurantId,
  resolveManagedRestaurantSummary,
  selectIsolatedTenantItems,
  verifyPinMatch
} from '../utils/multiRestaurant';
import { formatMoney } from '../utils/whatsapp';
import { AdminProfile } from './AdminProfile';
import { AdminSchedulePanel } from './AdminSchedulePanel';
import { AdminWebPushSettingsSection } from './AdminWebPushSettingsSection';
import { ImageUploadField } from './ImageUploadField';
import { OrderDetailModal } from './OrderDetailModal';
import { OrderHistory } from './OrderHistory';
import { OrderTicketModal } from './OrderTicketModal';
import { SalesAnalyticsPanel } from './SalesAnalyticsPanel';
import { TableHeatmapPanel } from './TableHeatmapPanel';

interface AdminPinModalProps {
  open: boolean;
  restaurants: RestaurantProfile[];
  defaultRestaurantId: string;
  initialMode?: 'restaurant' | 'super_admin';
  onClose: () => void;
  onSuccess: (session: AdminSession) => void;
}

export function AdminPinModal({
  open,
  restaurants,
  defaultRestaurantId,
  initialMode = 'restaurant',
  onClose,
  onSuccess
}: AdminPinModalProps) {
  const [mode, setMode] = useState<'restaurant' | 'super_admin'>(initialMode);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string>(defaultRestaurantId);
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    const hasDefault = restaurants.some((r) => r.id === defaultRestaurantId);
    setSelectedRestaurantId(
      hasDefault ? defaultRestaurantId : (restaurants[0]?.id ?? defaultRestaurantId)
    );
    setPin('');
    setShowPin(false);
    setError(null);
    setVerifying(false);
  }, [open, initialMode, defaultRestaurantId, restaurants]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const selectedRestaurant = useMemo(
    () =>
      restaurants.find(
        (r) =>
          normalizeRestaurantId(r.id) === normalizeRestaurantId(selectedRestaurantId)
      ) ?? null,
    [restaurants, selectedRestaurantId]
  );

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setError('Ingresa tu contraseña de acceso');
      return;
    }

    setVerifying(true);
    setError(null);
    try {
      if (mode === 'super_admin') {
        const expectedSuper = await fetchSuperAdminPin();
        if (verifyPinMatch(pin, expectedSuper)) {
          void unlockAudioAlert();
          setPin('');
          onSuccess({ role: 'super_admin' });
        } else {
          setError('Contraseña maestra de Super Admin incorrecta');
        }
      } else {
        if (!selectedRestaurant) {
          setError('Selecciona un restaurante válido');
          return;
        }
        const targetRestaurantId = normalizeRestaurantId(selectedRestaurant.id);
        const expectedPin = await fetchRestaurantAdminPin(targetRestaurantId);
        if (verifyPinMatch(pin, expectedPin)) {
          void unlockAudioAlert();
          setPin('');
          onSuccess({ role: 'restaurant', restaurantId: targetRestaurantId });
        } else {
          setError(`Contraseña incorrecta para "${selectedRestaurant.name}"`);
        }
      }
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: '440px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Lock size={18} color="#ea580c" />
            <h3>Acceso Privado por Cuenta</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        <div className="pin-mode-tabs" role="tablist" aria-label="Tipo de acceso">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'restaurant'}
            className={`pin-mode-tab ${mode === 'restaurant' ? 'is-active' : ''}`}
            onClick={() => {
              setMode('restaurant');
              setError(null);
            }}
          >
            <Store size={15} />
            <span>Mi Restaurante</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'super_admin'}
            className={`pin-mode-tab ${mode === 'super_admin' ? 'is-active' : ''}`}
            onClick={() => {
              setMode('super_admin');
              setError(null);
            }}
          >
            <ShieldCheck size={15} />
            <span>Super Admin</span>
          </button>
        </div>

        <form className="form-grid" onSubmit={(e) => void handleSubmit(e)}>
          {mode === 'restaurant' ? (
            <div className="field">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  flexWrap: 'wrap'
                }}
              >
                <label htmlFor="admin-login-restaurant-select">Selecciona tu restaurante</label>
                {selectedRestaurant && (
                  <code className="multi-pin-code" style={{ fontSize: '0.72rem' }}>
                    ID: {selectedRestaurant.id}
                  </code>
                )}
              </div>
              <select
                id="admin-login-restaurant-select"
                value={selectedRestaurant?.id ?? selectedRestaurantId}
                onChange={(e) => {
                  setSelectedRestaurantId(normalizeRestaurantId(e.target.value));
                  setError(null);
                }}
              >
                {restaurants.map((rest) => (
                  <option key={rest.id} value={rest.id}>
                    {rest.name}
                    {!rest.active ? ' (Oculto)' : ''}
                  </option>
                ))}
              </select>
              <span style={{ fontSize: '0.76rem', color: '#6d5c50' }}>
                Autenticación exclusiva por restaurante: ingresarás únicamente a los pedidos,
                productos, menús e ingresos de{' '}
                <strong>{selectedRestaurant?.name || selectedRestaurantId}</strong>.
              </span>
            </div>
          ) : (
            <p style={{ margin: 0, fontSize: '0.82rem', color: '#6d5c50', lineHeight: 1.45 }}>
              Ingresa la contraseña maestra de plataforma para crear cuentas de nuevos restaurantes
              y entregar o restablecer sus contraseñas de acceso.
            </p>
          )}

          <div className="field">
            <label htmlFor="admin-pin-input">
              {mode === 'super_admin'
                ? 'Contraseña maestra de Super Admin'
                : 'Contraseña del restaurante'}
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="admin-pin-input"
                type={showPin ? 'text' : 'password'}
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  setError(null);
                }}
                placeholder={
                  mode === 'super_admin'
                    ? 'Contraseña maestra'
                    : 'Ingresa la contraseña asignada'
                }
                style={{ width: '100%', paddingRight: '40px' }}
              />
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                aria-label={showPin ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#6d5c50'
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
            <button type="submit" className="btn btn-emerald" disabled={verifying}>
              {verifying
                ? 'Verificando...'
                : mode === 'super_admin'
                ? 'Entrar como Super Admin'
                : 'Entrar a mi panel'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AdminPanelProps {
  restaurantId: string;
  adminRole?: AdminSession['role'];
  restaurants?: RestaurantProfile[];
  products: Product[];
  categories: Category[];
  dailyMenus: DailyMenu[];
  orders: Order[];
  settings: RestaurantSettings;
  ordersSyncError?: string | null;
  cloudOrdersArrival?: { seq: number; orders: Order[] } | null;
  onSelectRestaurant?: (restaurantId: string) => void;
  onOpenPlatformAdmin?: () => void;
  onRefreshOrders?: () => Promise<Order[]>;
  onNotify: (msg: string) => void;
  onExit: () => void;
}

export type AdminTab =
  | 'dashboard'
  | 'orders'
  | 'history'
  | 'tables'
  | 'products'
  | 'categories'
  | 'daily'
  | 'schedule'
  | 'settings'
  | 'profile';
type OrdersSyncStatus = 'ok' | 'syncing' | 'paused' | 'error';

const ORDERS_POLL_SECONDS = 60;

export function AdminPanel({
  restaurantId,
  adminRole = 'restaurant',
  restaurants = [],
  products: rawProducts,
  categories: rawCategories,
  dailyMenus: rawDailyMenus,
  orders: rawOrders,
  settings,
  ordersSyncError = null,
  cloudOrdersArrival = null,
  onSelectRestaurant,
  onOpenPlatformAdmin,
  onRefreshOrders,
  onNotify,
  onExit
}: AdminPanelProps) {
  const cleanRestaurantId = normalizeRestaurantId(restaurantId);
  const isSuperAdmin = isSuperAdminRole(adminRole);
  const managedSummary = useMemo(
    () => resolveManagedRestaurantSummary(restaurants, cleanRestaurantId, settings.name),
    [restaurants, cleanRestaurantId, settings.name]
  );
  const products = useMemo(
    () => selectIsolatedTenantItems(cleanRestaurantId, cleanRestaurantId, rawProducts),
    [cleanRestaurantId, rawProducts]
  );
  const categories = useMemo(
    () => selectIsolatedTenantItems(cleanRestaurantId, cleanRestaurantId, rawCategories),
    [cleanRestaurantId, rawCategories]
  );
  const dailyMenus = useMemo(
    () => selectIsolatedTenantItems(cleanRestaurantId, cleanRestaurantId, rawDailyMenus),
    [cleanRestaurantId, rawDailyMenus]
  );
  const orders = useMemo(
    () => selectIsolatedTenantItems(cleanRestaurantId, cleanRestaurantId, rawOrders),
    [cleanRestaurantId, rawOrders]
  );

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [detailOrderId, setDetailOrderId] = useState<string | null>(null);
  const [ticketOrderId, setTicketOrderId] = useState<string | null>(null);
  const [selectedPrintOrderId, setSelectedPrintOrderId] = useState<string>('');
  const [orderStartDate, setOrderStartDate] = useState<string>('');
  const [orderEndDate, setOrderEndDate] = useState<string>('');
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [pendingOnlyFilter, setPendingOnlyFilter] = useState<boolean>(false);
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState<boolean>(true);
  const [soundAlertEnabled, setSoundAlertEnabled] = useState<boolean>(() =>
    getSoundAlertPreference()
  );
  const [voiceAlertEnabled, setVoiceAlertEnabled] = useState<boolean>(() =>
    getVoiceAlertPreference()
  );
  const [voiceVolume, setVoiceVolume] = useState<number>(() => getVoiceAlertVolume());
  const [pendingReminderEnabled, setPendingReminderEnabled] = useState<boolean>(() =>
    getPendingReminderPreference()
  );
  const [pendingReminderSeconds, setPendingReminderSeconds] = useState<number>(() =>
    getPendingReminderIntervalSeconds()
  );
  const [pendingReminderPulseSeq, setPendingReminderPulseSeq] = useState<number>(0);
  const voiceSupported = isVoiceAlertSupported();
  const [webPushEnabled, setWebPushEnabled] = useState<boolean>(() => getWebPushPreference());
  const [pushPermission, setPushPermission] = useState<WebPushPermissionState>(() =>
    getNotificationPermission()
  );
  const [swReady, setSwReady] = useState<boolean>(false);
  const [hasPushSubscription, setHasPushSubscription] = useState<boolean>(false);
  const [isPushBusy, setIsPushBusy] = useState<boolean>(false);
  const [swSnapshot, setSwSnapshot] = useState<ServiceWorkerStatusSnapshot>(() => ({
    supported: isServiceWorkerSupported(),
    registered: false,
    state: isServiceWorkerSupported() ? 'unregistered' : 'unsupported',
    scope: './',
    hasPushSubscription: false,
    scriptUrl: ''
  }));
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
  const lastHandledArrivalSeqRef = useRef<number>(0);
  const soundAlertEnabledRef = useRef<boolean>(soundAlertEnabled);
  const voiceAlertEnabledRef = useRef<boolean>(voiceAlertEnabled);
  voiceAlertEnabledRef.current = voiceAlertEnabled;
  const voiceVolumeRef = useRef<number>(voiceVolume);
  voiceVolumeRef.current = voiceVolume;
  const pendingReminderEnabledRef = useRef<boolean>(pendingReminderEnabled);
  pendingReminderEnabledRef.current = pendingReminderEnabled;
  const pendingReminderSecondsRef = useRef<number>(pendingReminderSeconds);
  pendingReminderSecondsRef.current = pendingReminderSeconds;
  const lastPendingReminderAtRef = useRef<number>(0);
  const webPushEnabledRef = useRef<boolean>(webPushEnabled);
  webPushEnabledRef.current = webPushEnabled;
  const pushPermissionRef = useRef<WebPushPermissionState>(pushPermission);
  pushPermissionRef.current = pushPermission;
  const swRegistrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const baseTitleRef = useRef<string>(
    typeof document !== 'undefined' ? document.title : 'Panel Administrativo'
  );
  const latestBackgroundOrderCodeRef = useRef<string>('');
  const tabRef = useRef<AdminTab>(tab);
  tabRef.current = tab;
  const fadeTimersRef = useRef<number[]>([]);
  const previousOrderStatusesRef = useRef<Map<string, OrderStatus> | null>(null);
  const statusPulseTimersRef = useRef<Map<string, number>>(new Map());
  const [freshlyArrivedOrderIds, setFreshlyArrivedOrderIds] = useState<Set<string>>(
    () => new Set()
  );
  const [statusPulsesByOrderId, setStatusPulsesByOrderId] = useState<
    Record<string, OrderStatusPulseEntry>
  >({});
  const [unreadCloudOrdersCount, setUnreadCloudOrdersCount] = useState<number>(0);
  const [backgroundAlertsCount, setBackgroundAlertsCount] = useState<number>(0);
  const [visualOrderAlert, setVisualOrderAlert] = useState<{
    orders: Order[];
    receivedAt: number;
    pulseId: number;
    isTest?: boolean;
  } | null>(null);

  useEffect(() => {
    knownOrderIdsRef.current = null;
    alertedPendingOrderIdsRef.current = null;
    previousOrderStatusesRef.current = null;
    lastHandledArrivalSeqRef.current = 0;
    lastPendingReminderAtRef.current = 0;
    for (const timerId of statusPulseTimersRef.current.values()) {
      window.clearTimeout(timerId);
    }
    statusPulseTimersRef.current.clear();
    stopVoiceAlert();
    setVisualOrderAlert(null);
    setUnreadCloudOrdersCount(0);
    setFreshlyArrivedOrderIds(new Set());
    setStatusPulsesByOrderId({});
    setEditingProduct(null);
    setDetailOrderId(null);
    setTicketOrderId(null);
    setSelectedPrintOrderId('');
    setServiceFilter('all');
    setPendingOnlyFilter(false);
    setSettingsForm(settings);
    setPaymentsText(settings.payments.join(', '));
  }, [restaurantId]);

  useEffect(() => {
    if (dailyMenus[0]) {
      setDailyForm(dailyMenus[0]);
    } else {
      setDailyForm({
        id: `m_${restaurantId}`,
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
      });
    }
  }, [restaurantId, dailyMenus]);

  useEffect(() => {
    if (tab !== 'settings') {
      setSettingsForm(settings);
      setPaymentsText(settings.payments.join(', '));
    }
  }, [settings, tab]);

  useEffect(() => {
    return () => {
      for (const timerId of fadeTimersRef.current) {
        window.clearTimeout(timerId);
      }
      for (const timerId of statusPulseTimersRef.current.values()) {
        window.clearTimeout(timerId);
      }
      statusPulseTimersRef.current.clear();
      stopVoiceAlert();
    };
  }, []);

  const triggerOrderStatusPulse = useCallback(
    (updates: Array<{ id: string; status: OrderStatus }>, syncPreviousMap = false) => {
      if (updates.length === 0) return;

      if (syncPreviousMap && previousOrderStatusesRef.current) {
        for (const item of updates) {
          previousOrderStatusesRef.current.set(item.id, item.status);
        }
      }

      setStatusPulsesByOrderId((prev) => {
        const next = { ...prev };
        for (const item of updates) {
          const nextSeq = (prev[item.id]?.pulseSeq ?? 0) + 1;
          next[item.id] = { status: item.status, pulseSeq: nextSeq };

          const prevTimer = statusPulseTimersRef.current.get(item.id);
          if (prevTimer !== undefined) {
            window.clearTimeout(prevTimer);
          }

          const timerId = window.setTimeout(() => {
            statusPulseTimersRef.current.delete(item.id);
            setStatusPulsesByOrderId((current) => {
              if (current[item.id]?.pulseSeq !== nextSeq) {
                return current;
              }
              const trimmed = { ...current };
              delete trimmed[item.id];
              return trimmed;
            });
          }, 1900);

          statusPulseTimersRef.current.set(item.id, timerId);
        }
        return next;
      });
    },
    []
  );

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
    if (!soundAlertEnabled && !voiceAlertEnabled) return;

    const handleFirstInteraction = () => {
      if (soundAlertEnabled) {
        void unlockAudioAlert();
      }
      if (voiceAlertEnabled) {
        unlockVoiceAlert();
      }
    };
    window.addEventListener('pointerdown', handleFirstInteraction, { once: true });
    window.addEventListener('keydown', handleFirstInteraction, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };
  }, [soundAlertEnabled, voiceAlertEnabled]);

  const notifyAndAlertNewPendingOrders = useCallback(
    (candidates: Order[]) => {
      if (!alertedPendingOrderIdsRef.current) {
        alertedPendingOrderIdsRef.current = new Set();
      }
      const unalerted = candidates.filter(
        (o) => !alertedPendingOrderIdsRef.current?.has(o.id)
      );
      if (unalerted.length === 0) return;

      for (const order of unalerted) {
        alertedPendingOrderIdsRef.current.add(order.id);
      }
      markOrdersFadeIn(unalerted.map((o) => o.id));

      const pendingOnes = unalerted.filter((o) => o.status === 'PENDIENTE');
      const alertBatch = pendingOnes.length > 0 ? pendingOnes : unalerted;

      if (soundAlertEnabledRef.current && alertBatch.length > 0) {
        void playNewOrderAlert();
      }

      if (voiceAlertEnabledRef.current && voiceVolumeRef.current > 0 && alertBatch.length > 0) {
        void speakNewOrderVoiceAlert(alertBatch, {
          restaurantName: managedSummary.name,
          delayMs: soundAlertEnabledRef.current ? 320 : 0,
          volume: voiceVolumeRef.current
        });
      }

      if (webPushEnabledRef.current && pushPermissionRef.current === 'granted') {
        void triggerOrderWebPushNotification(alertBatch, settings.currency, {
          registration: swRegistrationRef.current
        });
      }

      const isBackgrounded =
        typeof document !== 'undefined' && (document.hidden || !document.hasFocus());
      if (isBackgrounded) {
        latestBackgroundOrderCodeRef.current = alertBatch[0]?.code || '';
        setBackgroundAlertsCount((prev) => prev + alertBatch.length);
      }

      const now = Date.now();
      lastPendingReminderAtRef.current = now;
      setVisualOrderAlert({
        orders: alertBatch,
        receivedAt: now,
        pulseId: now,
        isTest: false
      });

      if (tabRef.current !== 'orders') {
        setUnreadCloudOrdersCount((prev) => prev + alertBatch.length);
      }

      const latest = alertBatch[0];
      const serviceInfo =
        latest.deliveryType === 'mesa' && latest.tableNumber
          ? ` · Mesa #${latest.tableNumber}`
          : latest.deliveryType === 'recoger'
          ? ' · Recoger'
          : ' · Domicilio';
      onNotify(`Nuevo pedido #${latest.code} · ${latest.customer}${serviceInfo}`);
    },
    [managedSummary.name, markOrdersFadeIn, onNotify, settings.currency]
  );

  useEffect(() => {
    if (!cloudOrdersArrival || cloudOrdersArrival.seq <= lastHandledArrivalSeqRef.current) {
      return;
    }
    lastHandledArrivalSeqRef.current = cloudOrdersArrival.seq;
    if (!knownOrderIdsRef.current) {
      knownOrderIdsRef.current = new Set(ordersRef.current.map((o) => o.id));
    }
    for (const order of cloudOrdersArrival.orders) {
      knownOrderIdsRef.current.add(order.id);
    }
    setLastSyncedAt(Date.now());
    notifyAndAlertNewPendingOrders(cloudOrdersArrival.orders);
  }, [cloudOrdersArrival, notifyAndAlertNewPendingOrders]);

  useEffect(() => {
    if (previousOrderStatusesRef.current === null) {
      previousOrderStatusesRef.current = new Map(orders.map((o) => [o.id, o.status]));
    } else {
      const changedStatuses = detectStatusUpdatedOrders(
        previousOrderStatusesRef.current,
        orders
      );
      previousOrderStatusesRef.current = new Map(orders.map((o) => [o.id, o.status]));
      if (changedStatuses.length > 0) {
        triggerOrderStatusPulse(changedStatuses);
      }
    }

    if (knownOrderIdsRef.current === null) {
      knownOrderIdsRef.current = new Set(orders.map((o) => o.id));
      alertedPendingOrderIdsRef.current = new Set(orders.map((o) => o.id));
      return;
    }

    const newlyArrived = orders.filter((o) => !knownOrderIdsRef.current?.has(o.id));
    knownOrderIdsRef.current = new Set(orders.map((o) => o.id));
    setLastSyncedAt(Date.now());

    if (newlyArrived.length > 0) {
      notifyAndAlertNewPendingOrders(newlyArrived);
    }
  }, [orders, notifyAndAlertNewPendingOrders, triggerOrderStatusPulse]);

  const runOrdersRefresh = useCallback(
    async (manual = false) => {
      if (isRefreshingRef.current) return;
      isRefreshingRef.current = true;
      setIsRefreshingOrders(true);
      setSyncStatus('syncing');

      const prevKnownIds = new Set(knownOrderIdsRef.current ?? ordersRef.current.map((o) => o.id));

      try {
        const freshOrders = onRefreshOrders
          ? await onRefreshOrders()
          : await refreshOrdersOnce(restaurantId);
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
    [autoRefreshEnabled, notifyAndAlertNewPendingOrders, onNotify, onRefreshOrders, restaurantId]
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
          ? 'Alerta sonora activada para nuevos pedidos en Firestore'
          : 'Alerta sonora activada (verifica el volumen del navegador)'
      );
    } else {
      onNotify('Alerta sonora desactivada');
    }
  };

  const handleToggleVoiceAlert = async () => {
    if (!voiceSupported) {
      onNotify('Este navegador no soporta avisos por voz');
      return;
    }

    const next = !voiceAlertEnabled;
    setVoiceAlertEnabled(next);
    voiceAlertEnabledRef.current = next;
    saveVoiceAlertPreference(next);

    if (next) {
      let effectiveVol = voiceVolumeRef.current;
      if (effectiveVol <= 0) {
        effectiveVol = 0.8;
        setVoiceVolume(effectiveVol);
        voiceVolumeRef.current = effectiveVol;
        saveVoiceAlertVolume(effectiveVol);
      }
      unlockVoiceAlert();
      const spoken = await speakVoiceMessage(
        `Voz de aviso activada en ${managedSummary.name}. Te avisaré cada nuevo pedido entrante.`,
        { volume: effectiveVol }
      );
      onNotify(
        spoken
          ? 'Voz de aviso activada para nuevos pedidos entrantes'
          : 'Voz activada (verifica el volumen del dispositivo)'
      );
    } else {
      stopVoiceAlert();
      onNotify('Voz de aviso desactivada');
    }
  };

  const handleChangeVoiceVolume = (nextRawVolume: number) => {
    const normalized = normalizeVoiceVolume(nextRawVolume);
    setVoiceVolume(normalized);
    voiceVolumeRef.current = normalized;
    saveVoiceAlertVolume(normalized);

    if (normalized <= 0) {
      stopVoiceAlert();
      onNotify('Voz de notificación silenciada (0%)');
    } else if (!voiceAlertEnabledRef.current) {
      setVoiceAlertEnabled(true);
      voiceAlertEnabledRef.current = true;
      saveVoiceAlertPreference(true);
    }
  };

  const handleTestVoiceVolume = async () => {
    if (!voiceSupported) {
      onNotify('Este navegador no soporta avisos por voz');
      return;
    }
    if (voiceVolumeRef.current <= 0) {
      onNotify('La voz está silenciada (0%). Sube el control deslizante para probarla.');
      return;
    }
    unlockVoiceAlert();
    const pct = formatVoiceVolumePercent(voiceVolumeRef.current);
    const spoken = await speakVoiceMessage(
      `Prueba de volumen al ${pct} por ciento. Nuevo pedido entrante en ${managedSummary.name}.`,
      { volume: voiceVolumeRef.current }
    );
    onNotify(
      spoken
        ? `Probando voz al ${pct}%`
        : 'No se pudo reproducir la voz de prueba en este navegador'
    );
  };

  const pendingUnconfirmedOrders = useMemo(
    () => getPendingUnconfirmedOrders(orders),
    [orders]
  );
  const pendingUnconfirmedOrdersRef = useRef<Order[]>(pendingUnconfirmedOrders);
  pendingUnconfirmedOrdersRef.current = pendingUnconfirmedOrders;

  const dispatchPendingUnconfirmedAlert = useCallback(
    (batch: Order[], options: { isTest?: boolean } = {}) => {
      const { isTest = false } = options;
      if (!isTest && batch.length === 0) return;

      setPendingReminderPulseSeq((prev) => prev + 1);

      if (soundAlertEnabledRef.current) {
        void playNewOrderAlert();
      }

      if (voiceAlertEnabledRef.current && voiceVolumeRef.current > 0) {
        void speakPendingUnconfirmedVoiceAlert(batch, {
          restaurantName: managedSummary.name,
          isTest,
          delayMs: soundAlertEnabledRef.current ? 320 : 0,
          volume: voiceVolumeRef.current
        });
      }

      const isBackgrounded =
        typeof document !== 'undefined' && (document.hidden || !document.hasFocus());
      if (
        webPushEnabledRef.current &&
        pushPermissionRef.current === 'granted' &&
        (isTest || isBackgrounded)
      ) {
        void triggerPendingReminderWebPushNotification(batch, settings.currency, {
          registration: swRegistrationRef.current,
          isTest,
          force: isTest
        });
      }

      if (isTest) {
        onNotify(
          batch.length > 0
            ? `Recordatorio enviado: faltan ${batch.length} pedido(s) por confirmar`
            : 'Prueba de recordatorio de pedidos sin confirmar enviada'
        );
      } else {
        onNotify(
          batch.length === 1
            ? `Falta 1 pedido por confirmar (#${batch[0].code})`
            : `Faltan ${batch.length} pedidos por confirmar`
        );
      }
    },
    [managedSummary.name, onNotify, settings.currency]
  );

  useEffect(() => {
    if (pendingUnconfirmedOrders.length === 0) {
      lastPendingReminderAtRef.current = 0;
      return;
    }
    if (!pendingReminderEnabled) {
      return;
    }

    const checkAndRemind = () => {
      const currentPending = pendingUnconfirmedOrdersRef.current;
      const nowMs = Date.now();
      if (
        shouldTriggerPendingReminder({
          enabled: pendingReminderEnabledRef.current,
          pendingCount: currentPending.length,
          nowMs,
          lastReminderAtMs: lastPendingReminderAtRef.current,
          intervalSeconds: pendingReminderSecondsRef.current
        })
      ) {
        lastPendingReminderAtRef.current = nowMs;
        dispatchPendingUnconfirmedAlert(currentPending);
      }
    };

    const initialTimer =
      lastPendingReminderAtRef.current === 0
        ? window.setTimeout(checkAndRemind, 2500)
        : null;
    const intervalId = window.setInterval(checkAndRemind, 5000);

    return () => {
      if (initialTimer !== null) {
        window.clearTimeout(initialTimer);
      }
      window.clearInterval(intervalId);
    };
  }, [
    cleanRestaurantId,
    dispatchPendingUnconfirmedAlert,
    pendingReminderEnabled,
    pendingReminderSeconds,
    pendingUnconfirmedOrders.length
  ]);

  const handleTogglePendingReminder = async () => {
    const next = !pendingReminderEnabled;
    setPendingReminderEnabled(next);
    pendingReminderEnabledRef.current = next;
    savePendingReminderPreference(next);

    if (next) {
      if (soundAlertEnabledRef.current) {
        await unlockAudioAlert();
      }
      if (voiceAlertEnabledRef.current) {
        unlockVoiceAlert();
      }
      if (pendingUnconfirmedOrdersRef.current.length > 0) {
        lastPendingReminderAtRef.current = Date.now();
        dispatchPendingUnconfirmedAlert(pendingUnconfirmedOrdersRef.current);
      } else {
        onNotify(
          `Recordatorio activo cada ${pendingReminderSecondsRef.current}s cuando falten pedidos por confirmar`
        );
      }
    } else {
      onNotify('Recordatorio periódico de pedidos sin confirmar desactivado');
    }
  };

  const handleChangePendingReminderSeconds = (nextSeconds: number) => {
    const normalized = normalizePendingReminderSeconds(nextSeconds);
    setPendingReminderSeconds(normalized);
    pendingReminderSecondsRef.current = normalized;
    savePendingReminderIntervalSeconds(normalized);
    onNotify(
      `Frecuencia de recordatorio ajustada a cada ${
        normalized >= 60 ? `${Math.round(normalized / 60)} min` : `${normalized}s`
      }`
    );
  };

  const handleTestPendingReminder = async () => {
    if (soundAlertEnabledRef.current) {
      await unlockAudioAlert();
    }
    if (voiceAlertEnabledRef.current) {
      unlockVoiceAlert();
    }
    dispatchPendingUnconfirmedAlert(pendingUnconfirmedOrdersRef.current, { isTest: true });
  };

  const handleToggleWebPush = async () => {
    const currentPermission = getNotificationPermission();
    setPushPermission(currentPermission);

    if (currentPermission === 'unsupported') {
      onNotify('Este navegador no soporta notificaciones Web Push');
      return;
    }

    if (currentPermission === 'denied') {
      onNotify(
        'Las notificaciones están bloqueadas en el navegador; habilítalas en Configuración del sitio'
      );
      return;
    }

    if (currentPermission === 'default') {
      await unlockAudioAlert();
      const vapidKey = import.meta.env.VITE_WEB_PUSH_VAPID_KEY as string | undefined;
      const result = await requestWebPushPermission(vapidKey);
      setPushPermission(result.permission);
      if (result.registration) {
        swRegistrationRef.current = result.registration;
        setSwReady(true);
      }
      setHasPushSubscription(result.hasPushSubscription);
      void syncServiceWorkerSnapshot();

      if (result.permission === 'granted') {
        setWebPushEnabled(true);
        webPushEnabledRef.current = true;
        saveWebPushPreference(true);
        const previewOrder: Order = ordersRef.current[0] || {
          id: 'push_ready',
          code: '0000',
          customer: 'Sistema de pedidos',
          phone: settings.phone || '+573005199637',
          deliveryType: 'mesa',
          tableNumber: 1,
          address: 'Mesa #1',
          paymentMethod: 'Efectivo',
          notes: '',
          items: [],
          subtotal: 0,
          deliveryCost: 0,
          total: 0,
          status: 'PENDIENTE',
          createdAt: Date.now()
        };
        await triggerOrderWebPushNotification([previewOrder], settings.currency, {
          force: true,
          isTest: true,
          registration: result.registration
        });
        onNotify('Notificaciones Web Push activadas incluso en segundo plano');
      } else {
        onNotify('No se concedió el permiso de notificaciones del navegador');
      }
      return;
    }

    const next = !webPushEnabled;
    setWebPushEnabled(next);
    webPushEnabledRef.current = next;
    saveWebPushPreference(next);
    if (next) {
      await unlockAudioAlert();
      onNotify('Notificaciones Web Push activadas');
    } else {
      onNotify('Notificaciones Web Push pausadas');
    }
  };

  const handleTestWebPushAlert = async () => {
    await unlockAudioAlert();
    if (voiceAlertEnabledRef.current) {
      unlockVoiceAlert();
    }
    const played = await playNewOrderAlert();
    const previewOrder: Order = ordersRef.current[0] || {
      id: 'preview_order',
      code: '0000',
      customer: 'Cliente de prueba',
      phone: settings.phone || '+573005199637',
      deliveryType: 'mesa',
      tableNumber: 1,
      address: 'Mesa #1',
      paymentMethod: 'Efectivo',
      notes: '',
      items: [],
      subtotal: 0,
      deliveryCost: 0,
      total: 0,
      status: 'PENDIENTE',
      createdAt: Date.now()
    };

    const spoken =
      voiceAlertEnabledRef.current && voiceVolumeRef.current > 0
        ? await speakNewOrderVoiceAlert([previewOrder], {
            restaurantName: managedSummary.name,
            isTest: true,
            delayMs: played ? 320 : 0,
            volume: voiceVolumeRef.current
          })
        : false;

    const currentPermission = getNotificationPermission();
    setPushPermission(currentPermission);
    let pushSent = false;

    if (currentPermission === 'default') {
      const vapidKey = import.meta.env.VITE_WEB_PUSH_VAPID_KEY as string | undefined;
      const permResult = await requestWebPushPermission(vapidKey);
      setPushPermission(permResult.permission);
      if (permResult.registration) {
        swRegistrationRef.current = permResult.registration;
        setSwReady(true);
      }
      void syncServiceWorkerSnapshot();
      if (permResult.permission === 'granted') {
        const pushRes = await triggerOrderWebPushNotification([previewOrder], settings.currency, {
          force: true,
          isTest: true,
          registration: permResult.registration
        });
        pushSent = pushRes.sent;
      }
    } else if (currentPermission === 'granted') {
      const pushRes = await triggerOrderWebPushNotification([previewOrder], settings.currency, {
        force: true,
        isTest: true,
        registration: swRegistrationRef.current
      });
      pushSent = pushRes.sent;
    }

    const now = Date.now();
    setVisualOrderAlert({
      orders: [previewOrder],
      receivedAt: now,
      pulseId: now,
      isTest: true
    });

    if (pushSent && (played || spoken)) {
      onNotify(
        spoken
          ? 'Prueba Push, sonido y voz enviada'
          : 'Prueba Push visual y sonora enviada'
      );
    } else if (spoken && played) {
      onNotify('Prueba de timbre y aviso por voz reproducida');
    } else if (spoken) {
      onNotify('Prueba de aviso por voz reproducida');
    } else if (pushSent) {
      onNotify('Notificación Push enviada (revisa el volumen para el sonido)');
    } else if (!played) {
      onNotify('El navegador bloqueó el audio o Push; verifica los permisos del sitio');
    }
  };

  const syncServiceWorkerSnapshot = useCallback(async () => {
    const snap = await inspectServiceWorkerStatus();
    setSwSnapshot(snap);
    setSwReady(snap.registered);
    setHasPushSubscription(snap.hasPushSubscription);
    setPushPermission(getNotificationPermission());
    return snap;
  }, []);

  useEffect(() => {
    if (tab === 'settings') {
      void syncServiceWorkerSnapshot();
    }
  }, [tab, syncServiceWorkerSnapshot]);

  const handleSetWebPushEnabledFromSettings = async (nextEnabled: boolean) => {
    const currentPermission = getNotificationPermission();
    setPushPermission(currentPermission);

    if (currentPermission === 'unsupported') {
      onNotify('Este navegador no soporta notificaciones Web Push');
      return;
    }

    if (currentPermission === 'denied') {
      onNotify(
        'Las notificaciones están bloqueadas en el navegador; habilítalas en Configuración del sitio'
      );
      return;
    }

    if (nextEnabled && currentPermission === 'default') {
      await handleToggleWebPush();
      await syncServiceWorkerSnapshot();
      return;
    }

    setIsPushBusy(true);
    try {
      setWebPushEnabled(nextEnabled);
      webPushEnabledRef.current = nextEnabled;
      saveWebPushPreference(nextEnabled);

      if (nextEnabled) {
        await unlockAudioAlert();
        const vapidKey = import.meta.env.VITE_WEB_PUSH_VAPID_KEY as string | undefined;
        const regResult = await registerWebPushServiceWorker(vapidKey);
        swRegistrationRef.current = regResult.registration;
        await syncServiceWorkerSnapshot();
        onNotify('Notificaciones Push activadas para nuevos pedidos');
      } else {
        await syncServiceWorkerSnapshot();
        onNotify('Notificaciones Push desactivadas');
      }
    } finally {
      setIsPushBusy(false);
    }
  };

  const handleRefreshServiceWorker = async () => {
    setIsPushBusy(true);
    try {
      const vapidKey = import.meta.env.VITE_WEB_PUSH_VAPID_KEY as string | undefined;
      const result = await updateAndRefreshServiceWorker(vapidKey);
      swRegistrationRef.current = result.registration;
      setSwSnapshot(result.snapshot);
      setSwReady(result.snapshot.registered);
      setHasPushSubscription(result.snapshot.hasPushSubscription);
      setPushPermission(getNotificationPermission());
      onNotify(
        result.snapshot.registered
          ? 'Service Worker actualizado y activo en segundo plano'
          : result.error || 'No se pudo registrar el Service Worker'
      );
    } finally {
      setIsPushBusy(false);
    }
  };

  const handleResetPushSubscription = async () => {
    setIsPushBusy(true);
    try {
      setWebPushEnabled(false);
      webPushEnabledRef.current = false;
      const snap = await disableAndUnsubscribeWebPush();
      setSwSnapshot(snap);
      setSwReady(snap.registered);
      setHasPushSubscription(snap.hasPushSubscription);
      onNotify('Notificaciones Push desactivadas y suscripción desvinculada');
    } finally {
      setIsPushBusy(false);
    }
  };

  useEffect(() => {
    let active = true;
    const vapidKey = import.meta.env.VITE_WEB_PUSH_VAPID_KEY as string | undefined;

    void registerWebPushServiceWorker(vapidKey).then(async (res) => {
      if (!active) return;
      swRegistrationRef.current = res.registration;
      const snap = await inspectServiceWorkerStatus();
      if (!active) return;
      setSwSnapshot(snap);
      setSwReady(res.registered || snap.registered);
      setHasPushSubscription(res.hasPushSubscription || snap.hasPushSubscription);
      setPushPermission(getNotificationPermission());
    });

    const handleServiceWorkerMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'RO_FOCUS_ORDER') {
        window.focus();
        setTab('orders');
        setUnreadCloudOrdersCount(0);
        setBackgroundAlertsCount(0);
        if (typeof data.orderId === 'string' && data.orderId) {
          const exists = ordersRef.current.some((o) => o.id === data.orderId);
          if (exists) {
            setDetailOrderId(data.orderId);
          }
        }
      } else if (data.type === 'RO_PUSH_RECEIVED') {
        if (soundAlertEnabledRef.current) {
          void playNewOrderAlert();
        }
        void runOrdersRefresh(false);
      }
    };

    const handleVisibilityOrFocus = () => {
      void syncServiceWorkerSnapshot();
      if (!document.hidden) {
        setBackgroundAlertsCount(0);
        document.title = baseTitleRef.current;
      }
    };

    navigator.serviceWorker?.addEventListener('message', handleServiceWorkerMessage);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      active = false;
      navigator.serviceWorker?.removeEventListener('message', handleServiceWorkerMessage);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.title = baseTitleRef.current;
    };
  }, [runOrdersRefresh, syncServiceWorkerSnapshot]);

  useEffect(() => {
    if (backgroundAlertsCount <= 0) {
      document.title = baseTitleRef.current;
      return;
    }

    const alertTitle = formatAdminTabTitle(
      baseTitleRef.current,
      backgroundAlertsCount,
      latestBackgroundOrderCodeRef.current
    );
    document.title = alertTitle;

    let toggle = true;
    const flashTimer = window.setInterval(() => {
      toggle = !toggle;
      document.title = toggle ? alertTitle : baseTitleRef.current;
    }, 1200);

    return () => {
      window.clearInterval(flashTimer);
      document.title = baseTitleRef.current;
    };
  }, [backgroundAlertsCount]);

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

  const dateFilteredOrders = useMemo(
    () => filterOrdersByDateRange(orders, orderStartDate, orderEndDate),
    [orders, orderStartDate, orderEndDate]
  );

  const filteredOrders = useMemo(() => {
    let base = dateFilteredOrders;
    if (pendingOnlyFilter) {
      base = base.filter((o) => o.status === 'PENDIENTE');
    }
    if (serviceFilter === 'all') return base;
    if (serviceFilter === 'domicilio') {
      return base.filter((o) => o.deliveryType === 'domicilio');
    }
    if (serviceFilter === 'recoger') {
      return base.filter((o) => o.deliveryType === 'recoger');
    }
    if (serviceFilter === 'mesa') {
      return base.filter((o) => o.deliveryType === 'mesa');
    }
    if (serviceFilter.startsWith('mesa:')) {
      const targetTable = Number(serviceFilter.slice(5));
      return base.filter(
        (o) => o.deliveryType === 'mesa' && o.tableNumber === targetTable
      );
    }
    return base;
  }, [dateFilteredOrders, pendingOnlyFilter, serviceFilter]);

  const hasDateFilter = Boolean(orderStartDate || orderEndDate);
  const configuredTableCount = Math.max(0, Math.floor(settings.tableCount || 0));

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

  const pendingSummary = useMemo(
    () => summarizePendingAttentionOrders(orders),
    [orders]
  );
  const pendingOrders = pendingSummary.pendingCount;
  const previousPendingCountRef = useRef<number | null>(null);
  const [pendingCountIncreased, setPendingCountIncreased] = useState(false);

  useEffect(() => {
    previousPendingCountRef.current = null;
    setPendingCountIncreased(false);
  }, [cleanRestaurantId]);

  useEffect(() => {
    if (previousPendingCountRef.current === null) {
      previousPendingCountRef.current = pendingOrders;
      return;
    }
    if (pendingOrders > previousPendingCountRef.current) {
      setPendingCountIncreased(true);
      const timerId = window.setTimeout(() => setPendingCountIncreased(false), 1600);
      previousPendingCountRef.current = pendingOrders;
      return () => window.clearTimeout(timerId);
    }
    previousPendingCountRef.current = pendingOrders;
  }, [pendingOrders]);

  const historicalOrdersCount = useMemo(
    () => orders.filter(isHistoricalOrder).length,
    [orders]
  );
  const totalSales = orders
    .filter((o) => o.status !== 'CANCELADO')
    .reduce((sum, o) => sum + o.total, 0);

  const cloudSyncActive = isFirebaseConfigured();
  const effectiveSyncStatus: OrdersSyncStatus = ordersSyncError ? 'error' : syncStatus;

  const handleOpenPendingOrders = () => {
    setTab('orders');
    setUnreadCloudOrdersCount(0);
    if (pendingOrders > 0) {
      setPendingOnlyFilter(true);
      setOrderStartDate('');
      setOrderEndDate('');
      setServiceFilter('all');
    } else {
      setPendingOnlyFilter(false);
    }
    window.requestAnimationFrame(() => {
      document
        .getElementById('admin-orders-panel')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  return (
    <section className="section admin-panel-section">
      <div className="container">
        <header
          className="admin-panel-topbar admin-managed-header"
          data-testid="admin-panel-header"
        >
          <div className="admin-managed-brand">
            <div
              className={`admin-managed-avatar ${managedSummary.logo ? 'has-logo' : ''}`}
              aria-hidden="true"
            >
              {managedSummary.logo ? (
                <img src={managedSummary.logo} alt="" />
              ) : (
                <span>{managedSummary.name.slice(0, 1).toUpperCase() || 'R'}</span>
              )}
            </div>
            <div className="admin-managed-info">
              <div className="admin-managed-badges">
                <span className="admin-managed-eyebrow">
                  {isSuperAdmin
                    ? 'Super Admin · Modo Multitienda'
                    : 'Cuenta privada del restaurante'}
                </span>
                <code className="admin-managed-id-pill">
                  ID: {managedSummary.id}
                </code>
                {!managedSummary.active && (
                  <span className="multi-pill is-inactive">Oculto al público</span>
                )}
              </div>
              <h2 data-testid="admin-managed-restaurant-name">
                Gestionando: {managedSummary.name}
              </h2>
              <p className="admin-managed-subtitle">
                {isSuperAdmin
                  ? `Supervisión en vivo de "${managedSummary.name}". Cambia de restaurante en el selector superior para recargar sus datos.`
                  : `Panel independiente de "${managedSummary.name}": ventas, cálculos, pedidos y publicaciones aislados.`}
              </p>
            </div>
          </div>

          <div className="admin-panel-topbar-actions">
            {isSuperAdmin && restaurants.length > 0 && onSelectRestaurant && (
              <div
                className="admin-super-switcher"
                data-testid="super-admin-restaurant-switcher"
              >
                <label htmlFor="super-admin-restaurant-select">
                  <Store size={13} />
                  <span>Cambiar restaurante</span>
                </label>
                <select
                  id="super-admin-restaurant-select"
                  data-testid="super-admin-restaurant-select"
                  value={cleanRestaurantId}
                  onChange={(e) => {
                    const nextId = normalizeRestaurantId(e.target.value);
                    if (nextId !== cleanRestaurantId) {
                      onSelectRestaurant(nextId);
                    }
                  }}
                >
                  {restaurants.map((rest) => (
                    <option key={rest.id} value={rest.id}>
                      {rest.name}
                      {!rest.active ? ' (Oculto)' : ''} · {rest.id}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {isSuperAdmin && onOpenPlatformAdmin && (
              <button
                type="button"
                className="btn btn-gold btn-sm"
                onClick={onOpenPlatformAdmin}
                data-testid="open-platform-admin-btn"
              >
                <ShieldCheck size={14} />
                Cuentas y Plataforma
              </button>
            )}

            <button
              type="button"
              className={`btn btn-sm ${tab === 'profile' ? 'btn-emerald' : 'btn-ghost'}`}
              onClick={() => setTab('profile')}
              title="Ver datos de cuenta, contraseña e ID único de soporte técnico"
            >
              <UserCheck size={14} />
              Mi cuenta · ID: {cleanRestaurantId}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onExit}>
              Cerrar sesión
            </button>
          </div>
        </header>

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
                {' · '}
                Push Web: {formatPushPermissionLabel(pushPermission, webPushEnabled)}
                {swReady ? ' · SW listo' : ''}
                {hasPushSubscription ? ' · Suscripción VAPID' : ''}
              </span>
            </div>
          </div>

          <div className="orders-live-actions">
            <button
              type="button"
              className={`btn btn-sm ${
                pushPermission === 'granted' && webPushEnabled
                  ? 'btn-emerald'
                  : pushPermission === 'denied'
                  ? 'btn-danger-soft'
                  : 'btn-gold'
              }`}
              aria-pressed={pushPermission === 'granted' && webPushEnabled}
              onClick={() => void handleToggleWebPush()}
              title="Configurar notificaciones Push del navegador para alertas en segundo plano"
            >
              {pushPermission === 'granted' && webPushEnabled ? (
                <Bell size={14} />
              ) : (
                <BellOff size={14} />
              )}
              {pushPermission === 'default'
                ? 'Activar Push'
                : pushPermission === 'denied'
                ? 'Push bloqueado'
                : pushPermission === 'unsupported'
                ? 'Sin soporte Push'
                : webPushEnabled
                ? 'Push: ON'
                : 'Push: OFF'}
            </button>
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
            <button
              type="button"
              className={`btn btn-sm ${
                voiceSupported && voiceAlertEnabled && voiceVolume > 0
                  ? 'btn-gold'
                  : 'btn-ghost'
              }`}
              aria-pressed={voiceSupported ? voiceAlertEnabled && voiceVolume > 0 : false}
              onClick={() => void handleToggleVoiceAlert()}
              data-testid="toggle-voice-alert-btn"
              title={
                !voiceSupported
                  ? 'Este navegador no soporta síntesis de voz'
                  : voiceVolume <= 0
                  ? 'Voz silenciada al 0% · haz clic para activar'
                  : voiceAlertEnabled
                  ? `Voz activa al ${formatVoiceVolumePercent(voiceVolume)}% · haz clic para desactivar`
                  : 'Activar voz que anuncia cada nuevo pedido entrante'
              }
            >
              {voiceSupported && voiceAlertEnabled && voiceVolume > 0 ? (
                <Mic size={14} />
              ) : (
                <MicOff size={14} />
              )}
              {!voiceSupported
                ? 'Sin voz'
                : !voiceAlertEnabled
                ? 'Voz: OFF'
                : voiceVolume <= 0
                ? 'Voz: 0%'
                : `Voz: ${formatVoiceVolumePercent(voiceVolume)}%`}
            </button>
            <button
              type="button"
              className={`btn btn-sm ${pendingReminderEnabled ? 'btn-gold' : 'btn-ghost'}`}
              aria-pressed={pendingReminderEnabled}
              onClick={() => void handleTogglePendingReminder()}
              data-testid="toggle-pending-reminder-btn"
              title={
                pendingReminderEnabled
                  ? `Recordatorio activo cada ${pendingReminderSeconds}s si faltan pedidos por confirmar`
                  : 'Activar aviso periódico cuando falten pedidos por confirmar'
              }
            >
              <Clock size={14} />
              {pendingReminderEnabled
                ? `Sin confirmar: ${pendingReminderSeconds}s`
                : 'Sin confirmar: OFF'}
            </button>
            {(soundAlertEnabled ||
              (voiceSupported && voiceAlertEnabled) ||
              (pushPermission === 'granted' && webPushEnabled)) && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => void handleTestWebPushAlert()}
                title="Probar notificación Push, timbre y aviso por voz"
              >
                Probar aviso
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

        {pushPermission === 'default' && (
          <div className="admin-push-callout" role="region" aria-label="Activar notificaciones Push">
            <div className="admin-push-callout-copy">
              <BellRing size={18} color="#ea580c" />
              <div>
                <strong>Recibe alertas aunque cambies de pestaña o aplicación</strong>
                <span>
                  Activa las notificaciones Web Push del navegador para ver y escuchar nuevos pedidos
                  en tiempo real en segundo plano.
                </span>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-emerald btn-sm"
              onClick={() => void handleToggleWebPush()}
            >
              Permitir notificaciones Push
            </button>
          </div>
        )}

        {pushPermission === 'denied' && (
          <div className="admin-push-callout is-blocked" role="status">
            <div className="admin-push-callout-copy">
              <BellOff size={18} color="#b03a2e" />
              <div>
                <strong>Notificaciones Push bloqueadas por el navegador</strong>
                <span>
                  Haz clic en el icono de candado/permisos junto a la barra de direcciones y cambia
                  «Notificaciones» a «Permitir» para recibir alertas en segundo plano.
                </span>
              </div>
            </div>
          </div>
        )}

        {pendingUnconfirmedOrders.length > 0 && (() => {
          const oldestPending = pendingUnconfirmedOrders[0];
          const waitingMinutes = Math.max(
            0,
            Math.floor((Date.now() - oldestPending.createdAt) / 60000)
          );
          const waitingLabel =
            waitingMinutes < 1
              ? 'Recién recibido'
              : waitingMinutes === 1
              ? 'Esperando hace 1 min'
              : `Esperando hace ${waitingMinutes} min`;

          return (
            <div
              key={`pending-reminder-${pendingReminderPulseSeq}`}
              className={`admin-pending-reminder-banner ${
                pendingReminderPulseSeq > 0 ? 'is-pulsing' : ''
              }`}
              data-testid="pending-unconfirmed-reminder-banner"
              role="status"
              aria-live="polite"
            >
              <div className="admin-firestore-alert-main">
                <span className="admin-pending-reminder-icon" aria-hidden="true">
                  <AlertTriangle size={20} />
                </span>
                <div className="admin-firestore-alert-copy">
                  <div className="admin-firestore-alert-title-row">
                    <strong className="admin-pending-reminder-title">
                      {pendingUnconfirmedOrders.length === 1
                        ? '¡Falta 1 pedido por confirmar!'
                        : `¡Faltan ${pendingUnconfirmedOrders.length} pedidos por confirmar!`}
                    </strong>
                    <span className="admin-pending-reminder-badge">
                      <Clock size={12} />
                      {waitingLabel}
                    </span>
                  </div>
                  <p className="admin-pending-reminder-copy">
                    Más antiguo: Pedido #{oldestPending.code} · {oldestPending.customer} ·{' '}
                    {formatMoney(oldestPending.total, settings.currency)}
                    {pendingReminderEnabled
                      ? ` · Aviso automático cada ${
                          pendingReminderSeconds >= 60
                            ? `${Math.round(pendingReminderSeconds / 60)} min`
                            : `${pendingReminderSeconds}s`
                        }`
                      : ' · Recordatorio automático pausado'}
                  </p>
                </div>
              </div>

              <div className="admin-firestore-alert-actions">
                <button
                  type="button"
                  className="btn btn-emerald btn-sm"
                  onClick={handleOpenPendingOrders}
                  data-testid="reminder-view-pending-btn"
                >
                  Ver pendientes ({pendingUnconfirmedOrders.length})
                </button>
                <button
                  type="button"
                  className="btn btn-gold btn-sm"
                  onClick={async () => {
                    await updateOrderStatus(
                      oldestPending.id,
                      'CONFIRMADO',
                      oldestPending,
                      restaurantId
                    );
                    triggerOrderStatusPulse(
                      [{ id: oldestPending.id, status: 'CONFIRMADO' }],
                      true
                    );
                    await onRefreshOrders?.();
                    onNotify(`Pedido #${oldestPending.code} confirmado`);
                  }}
                  data-testid="reminder-confirm-oldest-btn"
                >
                  <Check size={14} />
                  Confirmar #{oldestPending.code}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    lastPendingReminderAtRef.current = Date.now();
                    dispatchPendingUnconfirmedAlert(pendingUnconfirmedOrders);
                  }}
                  title="Reproducir aviso ahora"
                >
                  <BellRing size={14} />
                  Avisar ahora
                </button>
              </div>
            </div>
          );
        })()}

        {visualOrderAlert && visualOrderAlert.orders.length > 0 && (() => {
          const primaryAlertOrder = visualOrderAlert.orders[0];
          const extraCount = visualOrderAlert.orders.length - 1;
          const alertTimeLabel = new Intl.DateTimeFormat('es-CO', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          }).format(new Date(visualOrderAlert.receivedAt));
          const serviceBadgeText =
            primaryAlertOrder.deliveryType === 'mesa' && primaryAlertOrder.tableNumber
              ? `Mesa #${primaryAlertOrder.tableNumber}`
              : primaryAlertOrder.deliveryType === 'recoger'
              ? 'Recoger en local'
              : 'Domicilio';

          return (
            <div
              key={visualOrderAlert.pulseId}
              className="admin-firestore-alert-banner"
              role="alert"
              aria-live="assertive"
            >
              <div className="admin-firestore-alert-main">
                <span className="admin-firestore-alert-icon" aria-hidden="true">
                  <BellRing size={20} />
                </span>
                <div className="admin-firestore-alert-copy">
                  <div className="admin-firestore-alert-title-row">
                    <strong>
                      {visualOrderAlert.isTest
                        ? 'Vista previa de notificación de pedido'
                        : extraCount > 0
                        ? `¡${visualOrderAlert.orders.length} nuevos pedidos recibidos en Firestore!`
                        : '¡Nuevo pedido recibido en Firestore!'}
                    </strong>
                    <span className="table-order-badge">{serviceBadgeText}</span>
                  </div>
                  <p>
                    Pedido #{primaryAlertOrder.code} · {primaryAlertOrder.customer}
                    {primaryAlertOrder.total > 0
                      ? ` · ${formatMoney(primaryAlertOrder.total, settings.currency)}`
                      : ''}
                    {extraCount > 0 ? ` (+${extraCount} más)` : ''} · {alertTimeLabel}
                  </p>
                </div>
              </div>
              <div className="admin-firestore-alert-actions">
                {!visualOrderAlert.isTest && (
                  <>
                    <button
                      type="button"
                      className="btn btn-emerald btn-sm"
                      onClick={() => {
                        setTab('orders');
                        setUnreadCloudOrdersCount(0);
                        setDetailOrderId(primaryAlertOrder.id);
                      }}
                    >
                      Ver pedido
                    </button>
                    {primaryAlertOrder.status === 'PENDIENTE' && (
                      <button
                        type="button"
                        className="btn btn-gold btn-sm"
                        onClick={async () => {
                          await updateOrderStatus(
                            primaryAlertOrder.id,
                            'CONFIRMADO',
                            primaryAlertOrder,
                            restaurantId
                          );
                          triggerOrderStatusPulse(
                            [{ id: primaryAlertOrder.id, status: 'CONFIRMADO' }],
                            true
                          );
                          await onRefreshOrders?.();
                          setVisualOrderAlert(null);
                          onNotify(`Pedido #${primaryAlertOrder.code} confirmado`);
                        }}
                      >
                        <Check size={14} />
                        Confirmar
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setVisualOrderAlert(null)}
                  aria-label="Cerrar notificación"
                >
                  <X size={14} />
                  Cerrar
                </button>
              </div>
            </div>
          );
        })()}

        <div className="admin-workspace">
          <aside className="admin-sidebar" aria-label="Barra lateral de administración">
            <button
              type="button"
              className={`admin-pending-float-card ${
                pendingOrders > 0 ? 'has-pending' : 'is-clear'
              } ${pendingCountIncreased ? 'is-count-pulse' : ''}`}
              onClick={handleOpenPendingOrders}
              data-testid="sidebar-pending-indicator"
              aria-live="polite"
              aria-label={`Pedidos pendientes de atención: ${pendingOrders}. Hacer clic para abrir pedidos.`}
            >
              <div className="admin-pending-float-top">
                <span className="admin-pending-sync-chip">
                  <span className={`live-dot ${effectiveSyncStatus}`} aria-hidden="true" />
                  <span>
                    {ordersSyncError
                      ? 'Sync con error'
                      : cloudSyncActive
                      ? 'Firestore en vivo'
                      : 'Modo local'}
                  </span>
                </span>
                <span
                  className={`admin-pending-count-badge ${
                    pendingOrders > 0 ? 'has-pending' : 'is-clear'
                  }`}
                  data-testid="sidebar-pending-count"
                >
                  {pendingOrders}
                </span>
              </div>

              <div className="admin-pending-float-body">
                <div className="admin-pending-float-title">
                  <Clock size={15} />
                  <strong>
                    {pendingOrders === 0
                      ? 'Sin pedidos pendientes'
                      : pendingOrders === 1
                      ? '1 pedido por atender'
                      : `${pendingOrders} pedidos por atender`}
                  </strong>
                </div>
                <p className="admin-pending-float-sub">
                  {pendingSummary.latestPendingOrder ? (
                    <>
                      Más reciente: <strong>#{pendingSummary.latestPendingOrder.code}</strong> ·{' '}
                      {pendingSummary.latestPendingOrder.customer}
                      {pendingSummary.latestPendingOrder.deliveryType === 'mesa' &&
                      pendingSummary.latestPendingOrder.tableNumber
                        ? ` · Mesa #${pendingSummary.latestPendingOrder.tableNumber}`
                        : ''}
                    </>
                  ) : pendingSummary.inProgressCount > 0 ? (
                    `${pendingSummary.inProgressCount} ${
                      pendingSummary.inProgressCount === 1
                        ? 'pedido en curso'
                        : 'pedidos en curso'
                    }`
                  ) : (
                    'Todos los pedidos están atendidos al día'
                  )}
                </p>
              </div>

              <div className="admin-pending-float-cta">
                <span>{pendingOrders > 0 ? 'Atender pendientes' : 'Ir a pedidos'}</span>
                <ArrowRight size={14} />
              </div>
            </button>

            <nav className="admin-tabs admin-sidebar-nav" aria-label="Secciones del panel">
              {(
                [
                  ['dashboard', 'Resumen'],
                  ['orders', `Pedidos (${orders.length})`],
                  ['history', `Historial (${historicalOrdersCount})`],
                  ['tables', `Mesas (${configuredTableCount})`],
                  ['products', `Carta (${products.length})`],
                  ['categories', 'Categorías'],
                  ['daily', 'Menú del día'],
                  ['schedule', 'Horarios'],
                  ['settings', 'Configuración'],
                  ['profile', 'Mi cuenta']
                ] as [AdminTab, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`chip ${tab === key ? 'active' : ''}`}
                  onClick={() => {
                    setTab(key);
                    if (key === 'orders') {
                      setUnreadCloudOrdersCount(0);
                    }
                  }}
                >
                  <span>{label}</span>
                  <span className="admin-sidebar-tab-badges">
                    {key === 'orders' && pendingOrders > 0 && (
                      <span
                        className="admin-sidebar-pending-pill"
                        title={`${pendingOrders} pendientes de atención`}
                      >
                        {pendingOrders} pend.
                      </span>
                    )}
                    {key === 'orders' && unreadCloudOrdersCount > 0 && (
                      <span className="admin-tab-unread-badge">+{unreadCloudOrdersCount}</span>
                    )}
                  </span>
                </button>
              ))}
            </nav>
          </aside>

          <div className="admin-workspace-main">

        {tab === 'dashboard' && (
          <div>
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-value">{orders.length}</div>
                <div className="admin-stat-label">Pedidos totales</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{pendingOrders}</div>
                <div className="admin-stat-label">Pendientes</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{products.length}</div>
                <div className="admin-stat-label">Platos en carta</div>
              </div>
              <button
                type="button"
                className="stat-card stat-card-action"
                onClick={() => setTab('tables')}
                title="Abrir mapa de calor de rotación y ocupación de mesas"
              >
                <div className="stat-value">{configuredTableCount}</div>
                <div className="admin-stat-label">
                  Mesas numeradas · Ver mapa →
                </div>
              </button>
              <div className="stat-card">
                <div className="stat-value">{formatMoney(totalSales, settings.currency)}</div>
                <div className="admin-stat-label">Ventas acumuladas</div>
              </div>
            </div>

            <SalesAnalyticsPanel
              orders={orders}
              currency={settings.currency}
              restaurantName={managedSummary.name}
            />
          </div>
        )}

        {tab === 'tables' && (
          <TableHeatmapPanel
            orders={orders}
            tableCount={configuredTableCount}
            currency={settings.currency}
            onInspectOrder={(orderId) => setDetailOrderId(orderId)}
            onFilterOrdersByTable={(tableNum) => {
              setServiceFilter(`mesa:${tableNum}`);
              setTab('orders');
              setUnreadCloudOrdersCount(0);
            }}
            onConfigureTables={() => setTab('settings')}
          />
        )}

        {tab === 'history' && (
          <OrderHistory
            restaurantId={cleanRestaurantId}
            restaurantName={managedSummary.name}
            orders={orders}
            currency={settings.currency}
            statusPulsesByOrderId={statusPulsesByOrderId}
            onInspectOrder={(orderId) => setDetailOrderId(orderId)}
            onPrintTicket={(orderId) => setTicketOrderId(orderId)}
          />
        )}

        {tab === 'orders' && (
          <div id="admin-orders-panel" style={{ display: 'grid', gap: '12px' }}>
            <div className="date-filter-card">
              <div className="date-filter-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Calendar size={17} color="#ea580c" />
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

              <div className="orders-service-filter-row">
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#ea580c' }}>
                    Modalidad / Mesa:
                  </span>
                  {(
                    [
                      ['all', 'Todas'],
                      ['domicilio', 'Domicilio'],
                      ['recoger', 'Recoger'],
                      ['mesa', 'En mesa']
                    ] as [string, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      className={`chip ${serviceFilter === val ? 'active' : ''}`}
                      onClick={() => setServiceFilter(val)}
                    >
                      {label}
                    </button>
                  ))}
                  {configuredTableCount > 0 && (
                    <select
                      aria-label="Filtrar por número de mesa"
                      value={serviceFilter.startsWith('mesa:') ? serviceFilter : ''}
                      onChange={(e) => setServiceFilter(e.target.value || 'all')}
                      className="table-filter-select"
                    >
                      <option value="">Elegir mesa (1 - {configuredTableCount})</option>
                      {Array.from({ length: configuredTableCount }, (_, idx) => idx + 1).map(
                        (num) => (
                          <option key={num} value={`mesa:${num}`}>
                            Mesa #{num}
                          </option>
                        )
                      )}
                    </select>
                  )}
                  <button
                    type="button"
                    className={`chip ${pendingOnlyFilter ? 'active' : ''}`}
                    onClick={() => setPendingOnlyFilter((prev) => !prev)}
                    data-testid="orders-pending-only-chip"
                  >
                    Solo pendientes ({pendingOrders})
                  </button>
                </div>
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
                <Calendar size={28} color="#ea580c" />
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
                const statusPulseClass = getOrderCardStatusPulseClass(
                  statusPulsesByOrderId[order.id]
                );
                return (
                  <div
                    key={order.id}
                    className={`order-card ${
                      isNewOrder ? 'is-new-order-fade-in' : ''
                    } ${statusPulseClass}`.trim()}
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
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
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
                        <div style={{ fontSize: '0.82rem', color: '#6d5c50' }}>
                          {formatTicketDateTime(order.createdAt)} · {order.phone} ·{' '}
                          {order.deliveryType === 'mesa'
                            ? order.tableNumber
                              ? `En mesa · Mesa #${order.tableNumber}`
                              : 'En mesa'
                            : order.deliveryType === 'recoger'
                            ? 'Recoger en local'
                            : order.address}{' '}
                          · {order.paymentMethod}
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
                      <strong className="font-serif" style={{ color: '#ea580c' }}>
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
                            const nextStatus = e.target.value as OrderStatus;
                            if (nextStatus === order.status) return;
                            await updateOrderStatus(
                              order.id,
                              nextStatus,
                              order,
                              restaurantId
                            );
                            triggerOrderStatusPulse(
                              [{ id: order.id, status: nextStatus }],
                              true
                            );
                            await onRefreshOrders?.();
                            onNotify('Estado actualizado');
                          }}
                          style={{
                            padding: '6px 10px',
                            borderRadius: '8px',
                            border: '1px solid #f2dfd0'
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
                            await deleteOrder(order.id, restaurantId);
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
            <div className="admin-space-note" role="note">
              <Store size={16} color="#ea580c" />
              <div>
                <strong>Publicación independiente de platos · {settings.name}</strong>
                <span>
                  Todos los platos activos que publiques aquí aparecen en el espacio propio de{' '}
                  <b>{settings.name}</b> y también en el espacio unido de todos los restaurantes.
                </span>
              </div>
            </div>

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
                    featured: false,
                    stock: null,
                    lowStockThreshold: DEFAULT_LOW_STOCK_THRESHOLD
                  })
                }
              >
                <Plus size={16} />
                Nuevo plato
              </button>
            </div>

            <div className="dishes-grid">
              {products.map((p) => {
                const stockStatus = getProductStockStatus(p);
                const normalizedStock = normalizeStock(p.stock);
                return (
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
                    {stockStatus === 'low' && normalizedStock !== null && (
                      <span className="badge-low-stock">
                        <AlertTriangle size={11} />
                        Stock bajo ({normalizedStock})
                      </span>
                    )}
                    {stockStatus === 'out' && normalizedStock === 0 && (
                      <span className="badge-out-of-stock">Sin stock (0)</span>
                    )}
                  </div>
                  <div className="dish-body">
                    <div>
                      <h3 className="dish-title" onClick={() => setEditingProduct(p)}>
                        {p.name}
                      </h3>
                      <p className="dish-desc">{p.description}</p>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                        <strong className="dish-price">
                          {formatMoney(p.price, settings.currency)}
                        </strong>
                        {normalizedStock !== null && (
                          <span className={`stock-status-pill is-${stockStatus}`}>
                            {stockStatus === 'low'
                              ? `Bajo: ${normalizedStock} un.`
                              : stockStatus === 'out'
                              ? 'Agotado (0 un.)'
                              : `Stock: ${normalizedStock} un.`}
                          </span>
                        )}
                      </div>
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
                          await toggleProductField(p.id, 'active', !p.active, restaurantId);
                          onNotify(p.active ? 'Marcado agotado' : 'Plato activo');
                        }}
                      >
                        {p.active ? 'Disponible' : 'Agotado'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={async () => {
                          await toggleProductField(p.id, 'featured', !p.featured, restaurantId);
                          onNotify(p.featured ? 'Quitado de destacados' : 'Plato destacado');
                        }}
                      >
                        <Star size={13} fill={p.featured ? '#f97316' : 'none'} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-soft btn-sm"
                        onClick={async () => {
                          await deleteProduct(p.id, restaurantId);
                          onNotify('Plato eliminado');
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
                );
              })}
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
                      await saveProduct(editingProduct, restaurantId);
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
                    {(() => {
                      const hasTrackedStock = normalizeStock(editingProduct.stock) !== null;
                      const currentStock = normalizeStock(editingProduct.stock) ?? 10;
                      const threshold = normalizeLowStockThreshold(
                        editingProduct.lowStockThreshold
                      );
                      const status = getProductStockStatus(editingProduct);

                      return (
                        <div className="stock-control-card">
                          <div className="stock-control-header">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <Package size={16} color="#ea580c" />
                              <div>
                                <strong>Control de inventario y stock</strong>
                                <div style={{ fontSize: '0.76rem', color: '#6d5c50' }}>
                                  Muestra alertas visuales cuando queden pocas unidades
                                </div>
                              </div>
                            </div>
                            <label className="stock-checkbox-label">
                              <input
                                type="checkbox"
                                checked={hasTrackedStock}
                                onChange={(e) =>
                                  setEditingProduct({
                                    ...editingProduct,
                                    stock: e.target.checked ? currentStock : null,
                                    lowStockThreshold: threshold
                                  })
                                }
                              />
                              <span>Limitar stock</span>
                            </label>
                          </div>

                          {hasTrackedStock && (
                            <div className="stock-control-body">
                              <div className="stock-inputs-row">
                                <div className="field">
                                  <label htmlFor="product-stock-input">Stock disponible</label>
                                  <div className="stepper-row">
                                    <button
                                      type="button"
                                      className="btn btn-ghost btn-sm"
                                      aria-label="Reducir stock"
                                      onClick={() =>
                                        setEditingProduct({
                                          ...editingProduct,
                                          stock: Math.max(0, currentStock - 1)
                                        })
                                      }
                                    >
                                      <Minus size={14} />
                                    </button>
                                    <input
                                      id="product-stock-input"
                                      type="number"
                                      min={0}
                                      value={currentStock}
                                      onChange={(e) =>
                                        setEditingProduct({
                                          ...editingProduct,
                                          stock: Math.max(0, Math.floor(Number(e.target.value) || 0))
                                        })
                                      }
                                      style={{ width: '90px', textAlign: 'center', fontWeight: 700 }}
                                    />
                                    <button
                                      type="button"
                                      className="btn btn-ghost btn-sm"
                                      aria-label="Aumentar stock"
                                      onClick={() =>
                                        setEditingProduct({
                                          ...editingProduct,
                                          stock: currentStock + 1
                                        })
                                      }
                                    >
                                      <Plus size={14} />
                                    </button>
                                  </div>
                                </div>

                                <div className="field">
                                  <label htmlFor="product-threshold-input">
                                    Alerta stock bajo (&le;)
                                  </label>
                                  <input
                                    id="product-threshold-input"
                                    type="number"
                                    min={1}
                                    value={threshold}
                                    onChange={(e) =>
                                      setEditingProduct({
                                        ...editingProduct,
                                        lowStockThreshold: Math.max(
                                          1,
                                          Math.floor(Number(e.target.value) || 1)
                                        )
                                      })
                                    }
                                    style={{ width: '110px' }}
                                  />
                                </div>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <span className={`stock-status-pill is-${status}`}>
                                  {status === 'out'
                                    ? 'Agotado (0 unidades disponibles)'
                                    : status === 'low'
                                    ? `Alerta: Nivel bajo de inventario (${currentStock} un.)`
                                    : `Stock saludable (${currentStock} un.)`}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}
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
                await saveCategory(
                  {
                    id: `cat_${Date.now()}`,
                    name: newCategoryName.trim(),
                    order: categories.length + 1
                  },
                  restaurantId
                );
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
                  border: '1px solid #f2dfd0',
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
                    border: '1px solid #f2dfd0',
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
                      await deleteCategory(cat.id, restaurantId);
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
          <div style={{ display: 'grid', gap: '14px', maxWidth: '640px' }}>
            <div className="admin-space-note" role="note">
              <Calendar size={16} color="#ea580c" />
              <div>
                <strong>Menú del día independiente · {settings.name}</strong>
                <span>
                  Este menú del día pertenece únicamente a <b>{settings.name}</b>. Cuando lo
                  marcas como publicado, se muestra en tu espacio y en el espacio unido global.
                </span>
              </div>
            </div>

            <div className="modal-card" style={{ maxWidth: '100%' }}>
              <form
                className="form-grid"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await saveDailyMenu(dailyForm, restaurantId);
                  onNotify(
                    dailyForm.available
                      ? 'Menú del día publicado en tu espacio y en la web'
                      : 'Menú del día guardado (oculto)'
                  );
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
                  <label>Ensalada</label>
                  <input
                    value={dailyForm.ensalada}
                    onChange={(e) =>
                      setDailyForm({ ...dailyForm, ensalada: e.target.value })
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
                <label
                  className="stock-checkbox-label"
                  style={{
                    padding: '10px 12px',
                    borderRadius: '12px',
                    border: '1px solid #f2dfd0',
                    background: '#fff7ef'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={dailyForm.available}
                    onChange={(e) =>
                      setDailyForm({ ...dailyForm, available: e.target.checked })
                    }
                  />
                  <span>
                    {dailyForm.available
                      ? 'Publicado hoy (visible en tu espacio y en el espacio unido)'
                      : 'Oculto (borrador privado, no visible al público)'}
                  </span>
                </label>
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                  {dailyMenus[0] && (
                    <button
                      type="button"
                      className="btn btn-danger-soft"
                      onClick={async () => {
                        await deleteDailyMenu(dailyMenus[0].id, restaurantId);
                        onNotify('Menú del día eliminado');
                      }}
                    >
                      Eliminar
                    </button>
                  )}
                  <button type="submit" className="btn btn-gold">
                    Guardar y publicar menú del día
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {tab === 'schedule' && (
          <AdminSchedulePanel
            restaurantId={restaurantId}
            settings={settings}
            onNotify={onNotify}
          />
        )}

        {tab === 'profile' && (
          <AdminProfile
            restaurantId={restaurantId}
            settings={settings}
            cloudSynced={cloudSyncActive}
            productsCount={products.length}
            ordersCount={orders.length}
            onNotify={onNotify}
            onOpenSettings={() => setTab('settings')}
          />
        )}

        {tab === 'settings' && (
          <div className="admin-settings-stack">
            <AdminWebPushSettingsSection
              webPushEnabled={webPushEnabled}
              soundAlertEnabled={soundAlertEnabled}
              voiceAlertEnabled={voiceAlertEnabled}
              voiceAlertVolume={voiceVolume}
              voiceSupported={voiceSupported}
              pendingReminderEnabled={pendingReminderEnabled}
              pendingReminderSeconds={pendingReminderSeconds}
              pushPermission={pushPermission}
              swSnapshot={swSnapshot}
              isBusy={isPushBusy}
              onToggleWebPushEnabled={handleSetWebPushEnabledFromSettings}
              onToggleSoundAlert={handleToggleSoundAlert}
              onToggleVoiceAlert={handleToggleVoiceAlert}
              onChangeVoiceAlertVolume={handleChangeVoiceVolume}
              onTestVoiceAlertVolume={handleTestVoiceVolume}
              onTogglePendingReminder={handleTogglePendingReminder}
              onChangePendingReminderSeconds={handleChangePendingReminderSeconds}
              onTestPendingReminder={handleTestPendingReminder}
              onRequestPermission={async () => {
                await handleToggleWebPush();
                await syncServiceWorkerSnapshot();
              }}
              onRefreshServiceWorker={handleRefreshServiceWorker}
              onTestPushNotification={handleTestWebPushAlert}
              onResetPushSubscription={handleResetPushSubscription}
            />

            <div className="modal-card" style={{ maxWidth: '100%' }}>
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
                await saveSettings(updated, restaurantId);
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
              <ImageUploadField
                label="Logo del restaurante (reemplaza el badge de texto)"
                inputId="settings-logo-url"
                value={settingsForm.logo}
                onChange={(nextLogo) =>
                  setSettingsForm({ ...settingsForm, logo: nextLogo })
                }
                previewShape="circle"
                preserveTransparency
                isLogo
                maxDimension={512}
                fallbackText={settingsForm.name.slice(0, 1).toUpperCase() || 'R'}
                uploadLabel={
                  settingsForm.logo.trim()
                    ? 'Cambiar logotipo'
                    : 'Subir logotipo desde dispositivo'
                }
                hintText="Sube el logotipo desde tu dispositivo (PNG transparente, JPG, WebP o SVG) para mostrarlo en la barra, portada, directorio y tickets."
                placeholder="https://... (o sube tu logo desde tu dispositivo)"
              />
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                <ImageUploadField
                  label="Imagen de portada (Hero)"
                  inputId="settings-hero-image-url"
                  value={settingsForm.heroImage}
                  onChange={(nextHero) =>
                    setSettingsForm({ ...settingsForm, heroImage: nextHero })
                  }
                  maxDimension={1200}
                  hintText="Foto principal de fondo en la parte superior de tu página."
                  placeholder="https://... (o sube una foto desde tu dispositivo)"
                />
                <ImageUploadField
                  label="Foto de ambiente / Nosotros"
                  inputId="settings-about-image-url"
                  value={settingsForm.aboutImage}
                  onChange={(nextAbout) =>
                    setSettingsForm({ ...settingsForm, aboutImage: nextAbout })
                  }
                  maxDimension={1000}
                  hintText="Fotografía del local visible en la galería de ambiente."
                  placeholder="https://... (o sube una foto desde tu dispositivo)"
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
                <label>Correo electrónico</label>
                <input
                  type="email"
                  value={settingsForm.email}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, email: e.target.value })
                  }
                  placeholder="contacto@turestaurante.com"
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
                <label htmlFor="settings-table-count">Cantidad de mesas numeradas</label>
                <div className="stepper-row">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label="Disminuir cantidad de mesas"
                    onClick={() =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        tableCount: Math.max(0, (prev.tableCount || 0) - 1)
                      }))
                    }
                  >
                    <Minus size={15} />
                  </button>
                  <input
                    id="settings-table-count"
                    type="number"
                    min={0}
                    max={200}
                    value={settingsForm.tableCount}
                    onChange={(e) => {
                      const parsed = Math.max(
                        0,
                        Math.min(200, Math.floor(Number(e.target.value) || 0))
                      );
                      setSettingsForm({ ...settingsForm, tableCount: parsed });
                    }}
                    style={{ maxWidth: '110px', textAlign: 'center', fontWeight: 700 }}
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label="Aumentar cantidad de mesas"
                    onClick={() =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        tableCount: Math.min(200, (prev.tableCount || 0) + 1)
                      }))
                    }
                  >
                    <Plus size={15} />
                  </button>
                  <span style={{ fontSize: '0.8rem', color: '#6d5c50' }}>
                    {settingsForm.tableCount > 0
                      ? `Mesas habilitadas: 1 a ${settingsForm.tableCount}`
                      : 'Servicio en mesa deshabilitado'}
                  </span>
                </div>
                {settingsForm.tableCount > 0 && (
                  <>
                    <div className="tables-preview-chips" aria-label="Vista previa de mesas numeradas">
                      {Array.from(
                        { length: Math.min(settingsForm.tableCount, 24) },
                        (_, idx) => idx + 1
                      ).map((num) => (
                        <span key={num} className="table-order-badge">
                          Mesa #{num}
                        </span>
                      ))}
                      {settingsForm.tableCount > 24 && (
                        <span className="table-order-badge">
                          +{settingsForm.tableCount - 24} mesas más
                        </span>
                      )}
                    </div>
                    <div style={{ marginTop: '6px' }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setTab('tables')}
                      >
                        Abrir mapa de calor de mesas →
                      </button>
                    </div>
                  </>
                )}
              </div>
              <div className="field">
                <label>Métodos de pago (separados por coma)</label>
                <input
                  value={paymentsText}
                  onChange={(e) => setPaymentsText(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Redes sociales (opcional)</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '8px' }}>
                  <input
                    value={settingsForm.instagram}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, instagram: e.target.value })
                    }
                    placeholder="Instagram URL"
                  />
                  <input
                    value={settingsForm.facebook}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, facebook: e.target.value })
                    }
                    placeholder="Facebook URL"
                  />
                  <input
                    value={settingsForm.tiktok}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, tiktok: e.target.value })
                    }
                    placeholder="TikTok URL"
                  />
                </div>
              </div>
              <div className="field">
                <label>Contraseña / PIN de acceso de este restaurante</label>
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
        </div>
        )}
          </div>
        </div>
      </div>

      <button
        type="button"
        className={`admin-floating-side-pill ${
          pendingOrders > 0 ? 'has-pending' : 'is-clear'
        } ${pendingCountIncreased ? 'is-count-pulse' : ''}`}
        onClick={handleOpenPendingOrders}
        data-testid="mobile-floating-pending-indicator"
        aria-live="polite"
        aria-label={`Pedidos pendientes de atención: ${pendingOrders}. Abrir pedidos.`}
      >
        <span className={`live-dot ${effectiveSyncStatus}`} aria-hidden="true" />
        <Clock size={15} />
        <span className="admin-floating-side-pill-text">
          {pendingOrders === 1 ? '1 pendiente' : `${pendingOrders} pendientes`}
        </span>
      </button>

      <OrderDetailModal
        order={orders.find((o) => o.id === detailOrderId) ?? null}
        settings={settings}
        onClose={() => setDetailOrderId(null)}
        onStatusChange={async (orderId, nextStatus) => {
          const target = orders.find((o) => o.id === orderId);
          await updateOrderStatus(orderId, nextStatus, target, restaurantId);
          if (target && target.status !== nextStatus) {
            triggerOrderStatusPulse([{ id: orderId, status: nextStatus }], true);
          }
          await onRefreshOrders?.();
          onNotify('Estado actualizado');
        }}
        onPrintTicket={(orderId) => setTicketOrderId(orderId)}
        onDeleteOrder={async (orderId) => {
          await deleteOrder(orderId, restaurantId);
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

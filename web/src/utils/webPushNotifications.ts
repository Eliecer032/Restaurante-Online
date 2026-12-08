import type { Order } from '../types/models';

const WEB_PUSH_ENABLED_KEY = 'ro_admin_web_push_enabled';

export type WebPushPermissionState = NotificationPermission | 'unsupported';

export interface OrderNotificationPayload {
  title: string;
  body: string;
  tag: string;
  orderId: string;
  orderCode: string;
}

export type ServiceWorkerLifecycleState =
  | 'active'
  | 'waiting'
  | 'installing'
  | 'unregistered'
  | 'unsupported';

export interface ServiceWorkerStatusSnapshot {
  supported: boolean;
  registered: boolean;
  state: ServiceWorkerLifecycleState;
  scope: string;
  hasPushSubscription: boolean;
  scriptUrl: string;
}

export interface PushConfigurationSummary {
  ready: boolean;
  badgeTone: 'active' | 'paused' | 'pending' | 'blocked' | 'unsupported';
  badgeLabel: string;
  headline: string;
  detail: string;
}

export interface WebPushRegistrationResult {
  supported: boolean;
  registered: boolean;
  hasPushSubscription: boolean;
  registration: ServiceWorkerRegistration | null;
  error?: string;
}

export interface TriggerWebPushResult {
  sent: boolean;
  channel: 'service-worker' | 'notification-api' | 'disabled' | 'blocked' | 'unsupported';
}

function formatSimpleCurrency(amount: number, currency: string): string {
  const rounded = Math.round(amount || 0);
  return `${currency}${rounded.toLocaleString('es-CO')}`;
}

export function isNotificationApiSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function isServiceWorkerSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
}

export function isWebPushSupported(): boolean {
  return isNotificationApiSupported();
}

export function getNotificationPermission(): WebPushPermissionState {
  if (!isNotificationApiSupported()) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function getWebPushPreference(): boolean {
  try {
    const raw = window.localStorage.getItem(WEB_PUSH_ENABLED_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function saveWebPushPreference(enabled: boolean): void {
  try {
    window.localStorage.setItem(WEB_PUSH_ENABLED_KEY, String(enabled));
  } catch {
    // Ignore storage restrictions
  }
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function buildOrderNotificationPayload(
  orders: Order[],
  currency = '$'
): OrderNotificationPayload {
  if (orders.length === 0) {
    return {
      title: '¡Nuevo pedido recibido!',
      body: 'Revisa el panel administrativo para gestionar el pedido.',
      tag: 'ro-admin-order-empty',
      orderId: '',
      orderCode: ''
    };
  }

  const primary = orders[0];
  const serviceLabel =
    primary.deliveryType === 'mesa' && primary.tableNumber
      ? `Mesa #${primary.tableNumber}`
      : primary.deliveryType === 'recoger'
      ? 'Recoger en local'
      : 'Domicilio';

  const itemsPreview =
    primary.items.length > 0
      ? primary.items
          .slice(0, 2)
          .map((item) => `${item.quantity}x ${item.name}`)
          .join(', ')
      : '';

  const totalText = primary.total > 0 ? ` · ${formatSimpleCurrency(primary.total, currency)}` : '';

  if (orders.length === 1) {
    const bodyParts = [`${primary.customer} · ${serviceLabel}${totalText}`];
    if (itemsPreview) {
      bodyParts.push(itemsPreview);
    }
    return {
      title: `¡Nuevo pedido #${primary.code}!`,
      body: bodyParts.join(' — '),
      tag: `ro-order-${primary.id || primary.code}`,
      orderId: primary.id,
      orderCode: primary.code
    };
  }

  return {
    title: `¡${orders.length} nuevos pedidos recibidos!`,
    body: `Último: #${primary.code} (${primary.customer} · ${serviceLabel}${totalText}) y ${
      orders.length - 1
    } más.`,
    tag: `ro-orders-batch-${primary.id || Date.now()}`,
    orderId: primary.id,
    orderCode: primary.code
  };
}

export function formatAdminTabTitle(
  baseTitle: string,
  unreadCount: number,
  latestOrderCode?: string
): string {
  const cleanBase = baseTitle.trim() || 'Panel Administrativo';
  if (unreadCount <= 0) {
    return cleanBase;
  }
  const codePart = latestOrderCode ? ` #${latestOrderCode}` : '';
  return `(${unreadCount}) ¡Nuevo pedido${codePart}! · ${cleanBase}`;
}

export function formatPushPermissionLabel(
  permission: WebPushPermissionState,
  enabled: boolean
): string {
  if (permission === 'unsupported') return 'No compatible';
  if (permission === 'denied') return 'Bloqueadas en navegador';
  if (permission === 'default') return 'Permiso pendiente';
  return enabled ? 'Activas (2.º plano)' : 'Pausadas';
}

export function formatServiceWorkerStateLabel(state: ServiceWorkerLifecycleState): string {
  switch (state) {
    case 'active':
      return 'Activo en segundo plano';
    case 'waiting':
      return 'Pendiente de activación';
    case 'installing':
      return 'Instalando...';
    case 'unregistered':
      return 'Sin registrar';
    case 'unsupported':
      return 'No compatible';
  }
}

export function canReceiveBackgroundPush(
  permission: WebPushPermissionState,
  enabled: boolean,
  swRegistered: boolean
): boolean {
  return permission === 'granted' && enabled && swRegistered;
}

export function describePushConfigurationSummary(
  snapshot: ServiceWorkerStatusSnapshot,
  permission: WebPushPermissionState,
  enabled: boolean
): PushConfigurationSummary {
  if (permission === 'unsupported' || !snapshot.supported) {
    return {
      ready: false,
      badgeTone: 'unsupported',
      badgeLabel: 'No compatible',
      headline: 'Navegador sin soporte completo para Service Workers o Web Push',
      detail:
        'Usa una versión reciente de Chrome, Edge, Firefox o Safari en contexto seguro (HTTPS) para recibir alertas en segundo plano.'
    };
  }

  if (permission === 'denied') {
    return {
      ready: false,
      badgeTone: 'blocked',
      badgeLabel: 'Bloqueadas',
      headline: 'El navegador tiene bloqueadas las notificaciones para este sitio',
      detail:
        'Habilita «Notificaciones -> Permitir» en la configuración del sitio junto a la barra de direcciones y vuelve a intentarlo.'
    };
  }

  if (permission === 'default') {
    return {
      ready: false,
      badgeTone: 'pending',
      badgeLabel: 'Permiso pendiente',
      headline: 'Activa el permiso para recibir alertas cuando llegue un pedido',
      detail:
        'Al activarlo, el navegador registrará el Service Worker para mostrar notificaciones incluso si cambias de pestaña.'
    };
  }

  if (!enabled) {
    return {
      ready: false,
      badgeTone: 'paused',
      badgeLabel: 'Desactivadas',
      headline: 'Las notificaciones push por pedido están desactivadas',
      detail:
        'El permiso del navegador sigue concedido, pero no se enviarán notificaciones automáticas hasta que actives el interruptor.'
    };
  }

  if (!snapshot.registered || snapshot.state === 'unregistered') {
    return {
      ready: false,
      badgeTone: 'pending',
      badgeLabel: 'Service Worker pendiente',
      headline: 'Permiso concedido, falta registrar el Service Worker',
      detail:
        'Pulsa «Actualizar Service Worker» para completar el enlace de notificaciones en segundo plano.'
    };
  }

  return {
    ready: true,
    badgeTone: 'active',
    badgeLabel: 'Activas en 2.º plano',
    headline: 'Recibirás alertas push inmediatas ante cada pedido nuevo',
    detail: snapshot.hasPushSubscription
      ? 'Service Worker activo con suscripción PushManager lista para notificaciones en segundo plano.'
      : 'Service Worker activo para mostrar notificaciones de pedidos nuevos en segundo plano.'
  };
}

function resolveServiceWorkerUrl(): string {
  if (typeof window === 'undefined') return './sw.js';
  try {
    return new URL('./sw.js', window.location.href).toString();
  } catch {
    return './sw.js';
  }
}

export async function inspectServiceWorkerStatus(): Promise<ServiceWorkerStatusSnapshot> {
  if (!isServiceWorkerSupported()) {
    return {
      supported: false,
      registered: false,
      state: 'unsupported',
      scope: './',
      hasPushSubscription: false,
      scriptUrl: ''
    };
  }

  try {
    const registration =
      (await navigator.serviceWorker.getRegistration('./')) ||
      (await navigator.serviceWorker.getRegistration());

    if (!registration) {
      return {
        supported: true,
        registered: false,
        state: 'unregistered',
        scope: './',
        hasPushSubscription: false,
        scriptUrl: ''
      };
    }

    const worker = registration.active || registration.waiting || registration.installing;
    const state: ServiceWorkerLifecycleState = registration.active
      ? 'active'
      : registration.waiting
      ? 'waiting'
      : registration.installing
      ? 'installing'
      : 'unregistered';

    let hasPushSubscription = false;
    if ('pushManager' in registration) {
      const sub = await registration.pushManager.getSubscription().catch(() => null);
      hasPushSubscription = Boolean(sub);
    }

    return {
      supported: true,
      registered: Boolean(worker),
      state,
      scope: registration.scope || './',
      hasPushSubscription,
      scriptUrl: worker?.scriptURL || ''
    };
  } catch {
    return {
      supported: true,
      registered: false,
      state: 'unregistered',
      scope: './',
      hasPushSubscription: false,
      scriptUrl: ''
    };
  }
}

export async function ensureOptionalPushSubscription(
  registration: ServiceWorkerRegistration,
  vapidPublicKey?: string
): Promise<boolean> {
  try {
    if (!('pushManager' in registration)) {
      return false;
    }
    const existing = await registration.pushManager.getSubscription();
    if (existing) {
      return true;
    }

    const trimmedKey = vapidPublicKey?.trim();
    if (!trimmedKey || getNotificationPermission() !== 'granted') {
      return false;
    }

    const applicationServerKey = urlBase64ToUint8Array(trimmedKey);
    const created = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey.buffer as ArrayBuffer
    });
    return Boolean(created);
  } catch {
    return false;
  }
}

export async function registerWebPushServiceWorker(
  vapidPublicKey?: string
): Promise<WebPushRegistrationResult> {
  if (!isServiceWorkerSupported()) {
    return {
      supported: false,
      registered: false,
      hasPushSubscription: false,
      registration: null
    };
  }

  try {
    const swUrl = resolveServiceWorkerUrl();
    const registration = await navigator.serviceWorker.register(swUrl, {
      scope: './'
    });
    const readyRegistration = await navigator.serviceWorker.ready.catch(() => registration);
    const hasPushSubscription = await ensureOptionalPushSubscription(
      readyRegistration,
      vapidPublicKey
    );

    return {
      supported: true,
      registered: true,
      hasPushSubscription,
      registration: readyRegistration
    };
  } catch (err) {
    return {
      supported: true,
      registered: false,
      hasPushSubscription: false,
      registration: null,
      error: err instanceof Error ? err.message : 'No se pudo registrar el Service Worker'
    };
  }
}

export async function updateAndRefreshServiceWorker(
  vapidPublicKey?: string
): Promise<WebPushRegistrationResult & { snapshot: ServiceWorkerStatusSnapshot }> {
  const regResult = await registerWebPushServiceWorker(vapidPublicKey);
  if (regResult.registration) {
    await regResult.registration.update().catch(() => undefined);
    if (regResult.registration.waiting) {
      regResult.registration.waiting.postMessage({ type: 'RO_SKIP_WAITING' });
    }
  }
  const snapshot = await inspectServiceWorkerStatus();
  return {
    ...regResult,
    snapshot
  };
}

export async function disableAndUnsubscribeWebPush(): Promise<ServiceWorkerStatusSnapshot> {
  saveWebPushPreference(false);
  if (isServiceWorkerSupported()) {
    try {
      const registration =
        (await navigator.serviceWorker.getRegistration('./')) ||
        (await navigator.serviceWorker.getRegistration());
      if (registration && 'pushManager' in registration) {
        const sub = await registration.pushManager.getSubscription();
        if (sub) {
          await sub.unsubscribe();
        }
      }
    } catch {
      // Ignore unsubscribe failures
    }
  }
  return inspectServiceWorkerStatus();
}

export async function requestWebPushPermission(
  vapidPublicKey?: string
): Promise<{
  permission: WebPushPermissionState;
  registration: ServiceWorkerRegistration | null;
  hasPushSubscription: boolean;
}> {
  if (!isNotificationApiSupported()) {
    return {
      permission: 'unsupported',
      registration: null,
      hasPushSubscription: false
    };
  }

  const permission = await Notification.requestPermission();
  if (permission === 'granted') {
    saveWebPushPreference(true);
    const regResult = await registerWebPushServiceWorker(vapidPublicKey);
    return {
      permission,
      registration: regResult.registration,
      hasPushSubscription: regResult.hasPushSubscription
    };
  }

  return {
    permission,
    registration: null,
    hasPushSubscription: false
  };
}

export async function triggerOrderWebPushNotification(
  orders: Order[],
  currency = '$',
  options: {
    force?: boolean;
    registration?: ServiceWorkerRegistration | null;
    isTest?: boolean;
  } = {}
): Promise<TriggerWebPushResult> {
  const permission = getNotificationPermission();
  if (permission === 'unsupported') {
    return { sent: false, channel: 'unsupported' };
  }
  if (permission !== 'granted') {
    return { sent: false, channel: 'blocked' };
  }
  if (!options.force && !getWebPushPreference()) {
    return { sent: false, channel: 'disabled' };
  }

  const basePayload = buildOrderNotificationPayload(orders, currency);
  const payload: OrderNotificationPayload = options.isTest
    ? {
        ...basePayload,
        title: `Prueba Push · ${basePayload.title}`,
        tag: `ro-order-test-${Date.now()}`
      }
    : basePayload;

  if (isServiceWorkerSupported()) {
    try {
      const registration =
        options.registration ||
        (await navigator.serviceWorker.getRegistration('./')) ||
        (await navigator.serviceWorker.ready.catch(() => undefined));

      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(payload.title, {
          body: payload.body,
          icon: './push-icon.svg',
          badge: './push-icon.svg',
          tag: payload.tag,
          requireInteraction: true,
          silent: false,
          data: {
            orderId: payload.orderId,
            orderCode: payload.orderCode,
            url: './'
          }
        });
        return { sent: true, channel: 'service-worker' };
      }

      if (navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({
          type: 'RO_SHOW_ORDER_NOTIFICATION',
          payload
        });
        return { sent: true, channel: 'service-worker' };
      }
    } catch {
      // Fallback to Notification constructor below
    }
  }

  try {
    const notification = new Notification(payload.title, {
      body: payload.body,
      icon: './push-icon.svg',
      tag: payload.tag,
      requireInteraction: true,
      silent: false
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
    return { sent: true, channel: 'notification-api' };
  } catch {
    return { sent: false, channel: 'blocked' };
  }
}

export function buildPendingReminderNotificationPayload(
  pendingOrders: Order[],
  currency = '$'
): OrderNotificationPayload {
  if (pendingOrders.length === 0) {
    return {
      title: 'Faltan pedidos por confirmar',
      body: 'Revisa el panel administrativo para confirmar los pedidos pendientes.',
      tag: 'ro-pending-unconfirmed-reminder',
      orderId: '',
      orderCode: ''
    };
  }

  const oldest = pendingOrders[0];
  const serviceLabel =
    oldest.deliveryType === 'mesa' && oldest.tableNumber
      ? `Mesa #${oldest.tableNumber}`
      : oldest.deliveryType === 'recoger'
      ? 'Recoger en local'
      : 'Domicilio';
  const totalText = oldest.total > 0 ? ` · ${formatSimpleCurrency(oldest.total, currency)}` : '';

  if (pendingOrders.length === 1) {
    return {
      title: '¡Falta 1 pedido por confirmar!',
      body: `Pedido #${oldest.code} · ${oldest.customer} · ${serviceLabel}${totalText}`,
      tag: 'ro-pending-unconfirmed-reminder',
      orderId: oldest.id,
      orderCode: oldest.code
    };
  }

  return {
    title: `¡Faltan ${pendingOrders.length} pedidos por confirmar!`,
    body: `Más antiguo: #${oldest.code} (${oldest.customer} · ${serviceLabel}${totalText}).`,
    tag: 'ro-pending-unconfirmed-reminder',
    orderId: oldest.id,
    orderCode: oldest.code
  };
}

export async function triggerPendingReminderWebPushNotification(
  pendingOrders: Order[],
  currency = '$',
  options: {
    force?: boolean;
    registration?: ServiceWorkerRegistration | null;
    isTest?: boolean;
  } = {}
): Promise<TriggerWebPushResult> {
  const permission = getNotificationPermission();
  if (permission === 'unsupported') {
    return { sent: false, channel: 'unsupported' };
  }
  if (permission !== 'granted') {
    return { sent: false, channel: 'blocked' };
  }
  if (!options.force && !getWebPushPreference()) {
    return { sent: false, channel: 'disabled' };
  }

  const basePayload = buildPendingReminderNotificationPayload(pendingOrders, currency);
  const payload: OrderNotificationPayload = options.isTest
    ? {
        ...basePayload,
        title: `Prueba · ${basePayload.title}`,
        tag: `ro-pending-reminder-test-${Date.now()}`
      }
    : basePayload;

  if (isServiceWorkerSupported()) {
    try {
      const registration =
        options.registration ||
        (await navigator.serviceWorker.getRegistration('./')) ||
        (await navigator.serviceWorker.ready.catch(() => undefined));

      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(payload.title, {
          body: payload.body,
          icon: './push-icon.svg',
          badge: './push-icon.svg',
          tag: payload.tag,
          requireInteraction: true,
          silent: false,
          data: {
            orderId: payload.orderId,
            orderCode: payload.orderCode,
            url: './'
          }
        });
        return { sent: true, channel: 'service-worker' };
      }

      if (navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({
          type: 'RO_SHOW_ORDER_NOTIFICATION',
          payload
        });
        return { sent: true, channel: 'service-worker' };
      }
    } catch {
      // Fallback to Notification constructor below
    }
  }

  try {
    const notification = new Notification(payload.title, {
      body: payload.body,
      icon: './push-icon.svg',
      tag: payload.tag,
      requireInteraction: true,
      silent: false
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
    return { sent: true, channel: 'notification-api' };
  } catch {
    return { sent: false, channel: 'blocked' };
  }
}


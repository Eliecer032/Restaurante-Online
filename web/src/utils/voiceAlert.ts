import type { Order } from '../types/models';

const VOICE_ALERT_STORAGE_KEY = 'ro_admin_voice_alert';
const VOICE_VOLUME_STORAGE_KEY = 'ro_admin_voice_volume';
const PENDING_REMINDER_ENABLED_KEY = 'ro_admin_pending_reminder';
const PENDING_REMINDER_INTERVAL_KEY = 'ro_admin_pending_reminder_sec';
export const DEFAULT_VOICE_VOLUME = 1;
export const DEFAULT_PENDING_REMINDER_SECONDS = 45;
export const PENDING_REMINDER_INTERVAL_OPTIONS = [30, 45, 60, 120] as const;

let pendingSpeakTimerId: number | null = null;

export interface VoiceAlertOptions {
  restaurantName?: string;
  isTest?: boolean;
  delayMs?: number;
  volume?: number;
}

export function normalizeVoiceVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_VOICE_VOLUME;
  const clamped = Math.max(0, Math.min(1, value));
  return Math.round(clamped * 100) / 100;
}

export function formatVoiceVolumePercent(volume: number): number {
  return Math.round(normalizeVoiceVolume(volume) * 100);
}

export function isVoiceAlertSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function getVoiceAlertPreference(): boolean {
  try {
    const raw = window.localStorage.getItem(VOICE_ALERT_STORAGE_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function saveVoiceAlertPreference(enabled: boolean): void {
  try {
    window.localStorage.setItem(VOICE_ALERT_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

export function getVoiceAlertVolume(): number {
  try {
    const raw = window.localStorage.getItem(VOICE_VOLUME_STORAGE_KEY);
    if (raw === null) return DEFAULT_VOICE_VOLUME;
    return normalizeVoiceVolume(Number(raw));
  } catch {
    return DEFAULT_VOICE_VOLUME;
  }
}

export function saveVoiceAlertVolume(volume: number): void {
  const normalized = normalizeVoiceVolume(volume);
  try {
    window.localStorage.setItem(VOICE_VOLUME_STORAGE_KEY, String(normalized));
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

export function normalizePendingReminderSeconds(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_PENDING_REMINDER_SECONDS;
  const rounded = Math.round(value);
  return Math.max(15, Math.min(300, rounded));
}

export function getPendingReminderPreference(): boolean {
  try {
    const raw = window.localStorage.getItem(PENDING_REMINDER_ENABLED_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function savePendingReminderPreference(enabled: boolean): void {
  try {
    window.localStorage.setItem(PENDING_REMINDER_ENABLED_KEY, String(enabled));
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

export function getPendingReminderIntervalSeconds(): number {
  try {
    const raw = window.localStorage.getItem(PENDING_REMINDER_INTERVAL_KEY);
    if (raw === null) return DEFAULT_PENDING_REMINDER_SECONDS;
    return normalizePendingReminderSeconds(Number(raw));
  } catch {
    return DEFAULT_PENDING_REMINDER_SECONDS;
  }
}

export function savePendingReminderIntervalSeconds(seconds: number): void {
  const normalized = normalizePendingReminderSeconds(seconds);
  try {
    window.localStorage.setItem(PENDING_REMINDER_INTERVAL_KEY, String(normalized));
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

export function getPendingUnconfirmedOrders(orders: readonly Order[]): Order[] {
  return orders
    .filter((order) => order.status === 'PENDIENTE')
    .sort((a, b) => a.createdAt - b.createdAt);
}

export function shouldTriggerPendingReminder(params: {
  enabled: boolean;
  pendingCount: number;
  nowMs: number;
  lastReminderAtMs: number;
  intervalSeconds: number;
}): boolean {
  if (!params.enabled || params.pendingCount <= 0) {
    return false;
  }
  if (params.lastReminderAtMs <= 0) {
    return true;
  }
  const intervalMs = normalizePendingReminderSeconds(params.intervalSeconds) * 1000;
  return params.nowMs - params.lastReminderAtMs >= intervalMs;
}

function formatDeliveryPhrase(order: Pick<Order, 'deliveryType' | 'tableNumber'>): string {
  if (order.deliveryType === 'mesa') {
    return order.tableNumber ? `para la mesa ${order.tableNumber}` : 'para consumo en mesa';
  }
  if (order.deliveryType === 'recoger') {
    return 'para recoger en local';
  }
  return 'a domicilio';
}

function formatSpokenCode(code: string): string {
  const cleaned = code.trim().replace(/^#/, '');
  if (!cleaned) return '';
  return cleaned;
}

export function buildNewOrderVoiceMessage(
  orders: readonly Order[],
  options: Pick<VoiceAlertOptions, 'restaurantName' | 'isTest'> = {}
): string {
  const { restaurantName, isTest = false } = options;
  const cleanRestaurant = restaurantName?.trim();
  const restaurantPrefix = cleanRestaurant ? ` en ${cleanRestaurant}` : '';

  if (orders.length === 0) {
    return isTest
      ? `Prueba de aviso por voz${restaurantPrefix}. Tienes un nuevo pedido entrante.`
      : `Nuevo pedido entrante${restaurantPrefix}.`;
  }

  const latest = orders[0];
  const code = formatSpokenCode(latest.code);
  const customer = latest.customer.trim();
  const deliveryPhrase = formatDeliveryPhrase(latest);
  const testPrefix = isTest ? 'Prueba de aviso por voz. ' : '';

  if (orders.length === 1) {
    const codePart = code ? ` Pedido número ${code}` : '';
    const customerPart = customer ? `, de ${customer}` : '';
    return `${testPrefix}¡Nuevo pedido entrante${restaurantPrefix}!${codePart}${customerPart}, ${deliveryPhrase}.`;
  }

  const codePart = code ? ` número ${code}` : '';
  const customerPart = customer ? ` de ${customer}` : '';
  return `${testPrefix}¡Atención! Han llegado ${orders.length} nuevos pedidos entrantes${restaurantPrefix}. El más reciente es el pedido${codePart}${customerPart}, ${deliveryPhrase}.`;
}

export function selectSpanishVoice<T extends Pick<SpeechSynthesisVoice, 'lang' | 'name' | 'localService'>>(
  voices: readonly T[]
): T | null {
  if (voices.length === 0) return null;

  const preferredLangOrder = ['es-co', 'es-419', 'es-mx', 'es-es'];
  const spanishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('es'));
  if (spanishVoices.length === 0) return null;

  for (const targetLang of preferredLangOrder) {
    const exactMatches = spanishVoices.filter(
      (v) => v.lang.toLowerCase() === targetLang
    );
    if (exactMatches.length > 0) {
      return exactMatches.find((v) => v.localService) ?? exactMatches[0];
    }
  }

  return spanishVoices.find((v) => v.localService) ?? spanishVoices[0];
}

export function unlockVoiceAlert(): void {
  if (!isVoiceAlertSupported()) return;
  try {
    const synth = window.speechSynthesis;
    synth.getVoices();
    if (synth.paused) {
      synth.resume();
    }
  } catch {
    // Ignore speech synthesis unlock errors
  }
}

export function stopVoiceAlert(): void {
  if (pendingSpeakTimerId !== null && typeof window !== 'undefined') {
    window.clearTimeout(pendingSpeakTimerId);
    pendingSpeakTimerId = null;
  }
  if (!isVoiceAlertSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cancellation errors
  }
}

export function speakVoiceMessage(
  message: string,
  optionsOrDelay: number | { delayMs?: number; volume?: number } = 0
): Promise<boolean> {
  const cleanMessage = message.trim();
  const delayMs =
    typeof optionsOrDelay === 'number' ? optionsOrDelay : (optionsOrDelay.delayMs ?? 0);
  const requestedVolume =
    typeof optionsOrDelay === 'number' ? undefined : optionsOrDelay.volume;
  const effectiveVolume = normalizeVoiceVolume(
    requestedVolume ?? getVoiceAlertVolume()
  );

  if (!cleanMessage || effectiveVolume <= 0 || !isVoiceAlertSupported()) {
    return Promise.resolve(false);
  }

  if (pendingSpeakTimerId !== null) {
    window.clearTimeout(pendingSpeakTimerId);
    pendingSpeakTimerId = null;
  }

  const dispatchSpeech = (): boolean => {
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      if (synth.paused) {
        synth.resume();
      }

      const utterance = new SpeechSynthesisUtterance(cleanMessage);
      const chosenVoice = selectSpanishVoice(synth.getVoices());
      if (chosenVoice) {
        utterance.voice = chosenVoice;
        utterance.lang = chosenVoice.lang;
      } else {
        utterance.lang = 'es-CO';
      }
      utterance.rate = 1.0;
      utterance.pitch = 1.02;
      utterance.volume = effectiveVolume;

      synth.speak(utterance);
      return true;
    } catch {
      return false;
    }
  };

  if (delayMs <= 0) {
    return Promise.resolve(dispatchSpeech());
  }

  return new Promise((resolve) => {
    pendingSpeakTimerId = window.setTimeout(() => {
      pendingSpeakTimerId = null;
      resolve(dispatchSpeech());
    }, delayMs);
  });
}

export function speakNewOrderVoiceAlert(
  orders: readonly Order[],
  options: VoiceAlertOptions = {}
): Promise<boolean> {
  const { delayMs = 0, restaurantName, isTest = false, volume } = options;
  const message = buildNewOrderVoiceMessage(orders, { restaurantName, isTest });
  return speakVoiceMessage(message, { delayMs, volume });
}

export function buildPendingUnconfirmedVoiceMessage(
  pendingOrders: readonly Order[],
  options: Pick<VoiceAlertOptions, 'restaurantName' | 'isTest'> = {}
): string {
  const { restaurantName, isTest = false } = options;
  const cleanRestaurant = restaurantName?.trim();
  const restaurantPrefix = cleanRestaurant ? ` en ${cleanRestaurant}` : '';
  const testPrefix = isTest ? 'Prueba de recordatorio. ' : '';

  if (pendingOrders.length === 0) {
    return isTest
      ? `${testPrefix}Atención${restaurantPrefix}: faltan pedidos por confirmar.`
      : `Atención${restaurantPrefix}: faltan pedidos por confirmar.`;
  }

  const oldest = pendingOrders[0];
  const code = formatSpokenCode(oldest.code);
  const customer = oldest.customer.trim();
  const deliveryPhrase = formatDeliveryPhrase(oldest);
  const codePart = code ? ` número ${code}` : '';
  const customerPart = customer ? `, de ${customer}` : '';

  if (pendingOrders.length === 1) {
    return `${testPrefix}Recordatorio${restaurantPrefix}: falta 1 pedido por confirmar. Pedido${codePart}${customerPart}, ${deliveryPhrase}.`;
  }

  return `${testPrefix}¡Atención${restaurantPrefix}! Faltan ${pendingOrders.length} pedidos por confirmar. El más antiguo es el pedido${codePart}${customerPart}, ${deliveryPhrase}.`;
}

export function speakPendingUnconfirmedVoiceAlert(
  pendingOrders: readonly Order[],
  options: VoiceAlertOptions = {}
): Promise<boolean> {
  const { delayMs = 0, restaurantName, isTest = false, volume } = options;
  const message = buildPendingUnconfirmedVoiceMessage(pendingOrders, {
    restaurantName,
    isTest
  });
  return speakVoiceMessage(message, { delayMs, volume });
}


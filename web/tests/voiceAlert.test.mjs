import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_PENDING_REMINDER_SECONDS,
  DEFAULT_VOICE_VOLUME,
  buildNewOrderVoiceMessage,
  buildPendingUnconfirmedVoiceMessage,
  formatVoiceVolumePercent,
  getPendingUnconfirmedOrders,
  isVoiceAlertSupported,
  normalizePendingReminderSeconds,
  normalizeVoiceVolume,
  selectSpanishVoice,
  shouldTriggerPendingReminder,
  speakNewOrderVoiceAlert,
  speakVoiceMessage
} from '../src/utils/voiceAlert.ts';

const baseOrder = {
  id: 'ord_v1',
  code: '0042',
  customer: 'Camila Torres',
  phone: '3001234567',
  deliveryType: 'mesa',
  tableNumber: 7,
  address: 'Mesa #7',
  paymentMethod: 'Efectivo',
  notes: '',
  items: [{ id: 'p1', name: 'Bandeja', price: 32000, quantity: 1 }],
  subtotal: 32000,
  deliveryCost: 0,
  total: 32000,
  status: 'PENDIENTE',
  createdAt: 1000
};

test('isVoiceAlertSupported returns false outside browser environments safely', () => {
  assert.equal(isVoiceAlertSupported(), false);
});

test('buildNewOrderVoiceMessage formats single mesa, pickup, and delivery orders in Spanish', () => {
  const mesaMsg = buildNewOrderVoiceMessage([baseOrder], {
    restaurantName: 'Casa Sabores'
  });
  assert.match(mesaMsg, /Nuevo pedido entrante en Casa Sabores/i);
  assert.match(mesaMsg, /Pedido número 0042/i);
  assert.match(mesaMsg, /Camila Torres/i);
  assert.match(mesaMsg, /mesa 7/i);

  const recogerMsg = buildNewOrderVoiceMessage([
    { ...baseOrder, deliveryType: 'recoger', tableNumber: null }
  ]);
  assert.match(recogerMsg, /para recoger en local/i);

  const deliveryMsg = buildNewOrderVoiceMessage([
    { ...baseOrder, deliveryType: 'domicilio', tableNumber: null }
  ]);
  assert.match(deliveryMsg, /a domicilio/i);
});

test('buildNewOrderVoiceMessage handles multiple orders and test announcements cleanly', () => {
  const batchMsg = buildNewOrderVoiceMessage(
    [
      baseOrder,
      { ...baseOrder, id: 'ord_v2', code: '0043', customer: 'Luis Mora' }
    ],
    { isTest: true }
  );
  assert.match(batchMsg, /^Prueba de aviso por voz/i);
  assert.match(batchMsg, /2 nuevos pedidos entrantes/i);
  assert.match(batchMsg, /número 0042/i);

  const emptyMsg = buildNewOrderVoiceMessage([], { isTest: true });
  assert.match(emptyMsg, /Prueba de aviso por voz/i);
  assert.match(emptyMsg, /nuevo pedido entrante/i);
});

test('selectSpanishVoice prioritizes es-CO / Latin American Spanish local voices', () => {
  const voices = [
    { lang: 'en-US', name: 'English US', localService: true },
    { lang: 'es-ES', name: 'Spanish Spain', localService: true },
    { lang: 'es-MX', name: 'Spanish Mexico', localService: false },
    { lang: 'es-CO', name: 'Spanish Colombia', localService: true }
  ];
  const chosen = selectSpanishVoice(voices);
  assert.equal(chosen?.lang, 'es-CO');

  const fallbackSpanish = selectSpanishVoice([
    { lang: 'en-GB', name: 'English UK', localService: true },
    { lang: 'es-AR', name: 'Spanish Argentina', localService: true }
  ]);
  assert.equal(fallbackSpanish?.lang, 'es-AR');

  const none = selectSpanishVoice([
    { lang: 'en-US', name: 'English US', localService: true }
  ]);
  assert.equal(none, null);
});

test('normalizeVoiceVolume clamps, rounds, and falls back on non-finite values', () => {
  assert.equal(normalizeVoiceVolume(-0.4), 0);
  assert.equal(normalizeVoiceVolume(1.8), 1);
  assert.equal(normalizeVoiceVolume(0.356), 0.36);
  assert.equal(normalizeVoiceVolume(0.75), 0.75);
  assert.equal(normalizeVoiceVolume(Number.NaN), DEFAULT_VOICE_VOLUME);
  assert.equal(normalizeVoiceVolume(Number.POSITIVE_INFINITY), DEFAULT_VOICE_VOLUME);
});

test('formatVoiceVolumePercent converts normalized volumes to 0-100 integer percentages', () => {
  assert.equal(formatVoiceVolumePercent(0), 0);
  assert.equal(formatVoiceVolumePercent(0.45), 45);
  assert.equal(formatVoiceVolumePercent(1), 100);
  assert.equal(formatVoiceVolumePercent(-2), 0);
  assert.equal(formatVoiceVolumePercent(4), 100);
});

test('speakVoiceMessage respects volume=0 mute and passes independent utterance volume', async () => {
  const originalWindow = globalThis.window;
  const originalUtterance = globalThis.SpeechSynthesisUtterance;
  const spokenUtterances = [];

  class MockSpeechSynthesisUtterance {
    text;
    lang = '';
    rate = 1;
    pitch = 1;
    volume = 1;
    voice = null;
    constructor(text) {
      this.text = text;
    }
  }

  try {
    globalThis.SpeechSynthesisUtterance = MockSpeechSynthesisUtterance;
    globalThis.window = {
      speechSynthesis: {
        paused: false,
        cancel() {},
        resume() {},
        getVoices() {
          return [{ lang: 'es-CO', name: 'Colombian', localService: true }];
        },
        speak(utterance) {
          spokenUtterances.push(utterance);
        }
      },
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout
    };

    const mutedResult = await speakVoiceMessage('Pedido nuevo', { volume: 0 });
    assert.equal(mutedResult, false);
    assert.equal(spokenUtterances.length, 0);

    const mutedOrderAlert = await speakNewOrderVoiceAlert([baseOrder], { volume: 0 });
    assert.equal(mutedOrderAlert, false);
    assert.equal(spokenUtterances.length, 0);

    const audibleResult = await speakVoiceMessage('Pedido nuevo', { volume: 0.35 });
    assert.equal(audibleResult, true);
    assert.equal(spokenUtterances.length, 1);
    assert.equal(spokenUtterances[0].volume, 0.35);
    assert.equal(spokenUtterances[0].lang, 'es-CO');
  } finally {
    if (originalWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = originalWindow;
    }
    if (originalUtterance === undefined) {
      delete globalThis.SpeechSynthesisUtterance;
    } else {
      globalThis.SpeechSynthesisUtterance = originalUtterance;
    }
  }
});

test('getPendingUnconfirmedOrders filters PENDIENTE orders sorted oldest first', () => {
  const mixed = [
    { ...baseOrder, id: 'o_new', code: '0045', status: 'PENDIENTE', createdAt: 3000 },
    { ...baseOrder, id: 'o_conf', code: '0044', status: 'CONFIRMADO', createdAt: 1500 },
    { ...baseOrder, id: 'o_old', code: '0042', status: 'PENDIENTE', createdAt: 1000 },
    { ...baseOrder, id: 'o_canc', code: '0041', status: 'CANCELADO', createdAt: 500 }
  ];

  const pending = getPendingUnconfirmedOrders(mixed);
  assert.equal(pending.length, 2);
  assert.equal(pending[0].id, 'o_old');
  assert.equal(pending[1].id, 'o_new');
});

test('normalizePendingReminderSeconds and shouldTriggerPendingReminder enforce cadence rules', () => {
  assert.equal(normalizePendingReminderSeconds(5), 15);
  assert.equal(normalizePendingReminderSeconds(999), 300);
  assert.equal(normalizePendingReminderSeconds(Number.NaN), DEFAULT_PENDING_REMINDER_SECONDS);
  assert.equal(normalizePendingReminderSeconds(60), 60);

  assert.equal(
    shouldTriggerPendingReminder({
      enabled: false,
      pendingCount: 2,
      nowMs: 100_000,
      lastReminderAtMs: 0,
      intervalSeconds: 45
    }),
    false
  );
  assert.equal(
    shouldTriggerPendingReminder({
      enabled: true,
      pendingCount: 0,
      nowMs: 100_000,
      lastReminderAtMs: 0,
      intervalSeconds: 45
    }),
    false
  );
  assert.equal(
    shouldTriggerPendingReminder({
      enabled: true,
      pendingCount: 1,
      nowMs: 100_000,
      lastReminderAtMs: 0,
      intervalSeconds: 45
    }),
    true
  );
  assert.equal(
    shouldTriggerPendingReminder({
      enabled: true,
      pendingCount: 2,
      nowMs: 120_000,
      lastReminderAtMs: 100_000,
      intervalSeconds: 45
    }),
    false
  );
  assert.equal(
    shouldTriggerPendingReminder({
      enabled: true,
      pendingCount: 2,
      nowMs: 145_000,
      lastReminderAtMs: 100_000,
      intervalSeconds: 45
    }),
    true
  );
});

test('buildPendingUnconfirmedVoiceMessage announces single and multiple unconfirmed orders clearly', () => {
  const single = buildPendingUnconfirmedVoiceMessage([baseOrder], {
    restaurantName: 'Casa Sabores'
  });
  assert.match(single, /falta 1 pedido por confirmar/i);
  assert.match(single, /0042/);
  assert.match(single, /Camila Torres/);

  const multi = buildPendingUnconfirmedVoiceMessage(
    [
      baseOrder,
      { ...baseOrder, id: 'ord_v2', code: '0043', customer: 'Luis Mora', createdAt: 2000 }
    ],
    { isTest: true }
  );
  assert.match(multi, /^Prueba de recordatorio/i);
  assert.match(multi, /Faltan 2 pedidos por confirmar/i);
  assert.match(multi, /más antiguo/i);
});


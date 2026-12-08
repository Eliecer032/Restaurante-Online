import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_VOICE_VOLUME,
  buildNewOrderVoiceMessage,
  formatVoiceVolumePercent,
  isVoiceAlertSupported,
  normalizeVoiceVolume,
  selectSpanishVoice,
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

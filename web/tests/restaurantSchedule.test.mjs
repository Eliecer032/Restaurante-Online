import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createDefaultWeeklySchedule,
  formatWeeklyScheduleSummary,
  getRestaurantOpenStatus,
  isOvernightSchedule,
  normalizeWeeklySchedule
} from '../src/utils/restaurantSchedule.ts';

function localDate(year, month1, day, hour, minute) {
  return new Date(year, month1 - 1, day, hour, minute, 0, 0);
}

test('createDefaultWeeklySchedule creates 7 enabled days Monday through Sunday', () => {
  const schedule = createDefaultWeeklySchedule();
  assert.equal(schedule.length, 7);
  assert.deepEqual(
    schedule.map((d) => d.dayOfWeek),
    [1, 2, 3, 4, 5, 6, 0]
  );
  assert.ok(schedule.every((d) => d.enabled && d.openTime === '12:00' && d.closeTime === '22:00'));
});

test('getRestaurantOpenStatus returns Abierto inside regular hours and Cerrado outside', () => {
  // 2026-11-30 is a Monday (dayOfWeek = 1)
  const settings = {
    weeklySchedule: createDefaultWeeklySchedule()
  };

  const beforeOpen = getRestaurantOpenStatus(settings, localDate(2026, 11, 30, 11, 59));
  assert.equal(beforeOpen.isOpen, false);
  assert.equal(beforeOpen.badgeLabel, 'Cerrado');
  assert.equal(beforeOpen.detailText, 'Abre hoy 12:00');

  const atOpen = getRestaurantOpenStatus(settings, localDate(2026, 11, 30, 12, 0));
  assert.equal(atOpen.isOpen, true);
  assert.equal(atOpen.badgeLabel, 'Abierto');
  assert.equal(atOpen.detailText, 'Cierra 22:00');

  const atClose = getRestaurantOpenStatus(settings, localDate(2026, 11, 30, 22, 0));
  assert.equal(atClose.isOpen, false);
  assert.equal(atClose.badgeLabel, 'Cerrado');
  assert.equal(atClose.detailText, 'Abre mañana 12:00');
});

test('getRestaurantOpenStatus respects disabled days and finds next open day', () => {
  const schedule = createDefaultWeeklySchedule().map((d) =>
    d.dayOfWeek === 1 || d.dayOfWeek === 2 ? { ...d, enabled: false } : d
  );

  // Monday disabled, Tuesday disabled, Wednesday (day 3) opens at 12:00
  const status = getRestaurantOpenStatus(
    { weeklySchedule: schedule },
    localDate(2026, 11, 30, 14, 0)
  );
  assert.equal(status.isOpen, false);
  assert.equal(status.badgeLabel, 'Cerrado');
  assert.equal(status.detailText, 'Abre Mié 12:00');
});

test('getRestaurantOpenStatus supports overnight shifts after midnight', () => {
  const schedule = createDefaultWeeklySchedule().map((d) =>
    d.dayOfWeek === 5
      ? { ...d, enabled: true, openTime: '18:00', closeTime: '02:00' }
      : d.dayOfWeek === 6
      ? { ...d, enabled: true, openTime: '13:00', closeTime: '23:00' }
      : d
  );

  const fridayDay = schedule.find((d) => d.dayOfWeek === 5);
  assert.equal(isOvernightSchedule(fridayDay), true);

  // Saturday 01:15 AM -> still inside Friday's 18:00-02:00 shift
  const saturdayEarly = getRestaurantOpenStatus(
    { weeklySchedule: schedule },
    localDate(2026, 12, 5, 1, 15)
  );
  assert.equal(saturdayEarly.isOpen, true);
  assert.equal(saturdayEarly.badgeLabel, 'Abierto');
  assert.equal(saturdayEarly.detailText, 'Cierra 02:00');

  // Saturday 02:30 AM -> closed until Saturday 13:00
  const saturdayMorning = getRestaurantOpenStatus(
    { weeklySchedule: schedule },
    localDate(2026, 12, 5, 2, 30)
  );
  assert.equal(saturdayMorning.isOpen, false);
  assert.equal(saturdayMorning.badgeLabel, 'Cerrado');
  assert.equal(saturdayMorning.detailText, 'Abre hoy 13:00');
});

test('normalizeWeeklySchedule sanitizes malformed inputs and formatWeeklyScheduleSummary groups ranges', () => {
  const normalized = normalizeWeeklySchedule([
    { dayOfWeek: 1, enabled: false, openTime: 'bad', closeTime: '21:00' },
    { dayOfWeek: 6, enabled: true, openTime: '11:00', closeTime: '23:30' }
  ]);
  assert.equal(normalized.length, 7);
  const monday = normalized.find((d) => d.dayOfWeek === 1);
  assert.equal(monday.enabled, false);
  assert.equal(monday.openTime, '12:00');
  assert.equal(monday.closeTime, '21:00');

  const summary = formatWeeklyScheduleSummary(normalized);
  assert.ok(summary.includes('Lun: Cerrado'));
  assert.ok(summary.includes('Mar–Vie: 12:00 - 22:00'));
  assert.ok(summary.includes('Sáb: 11:00 - 23:30'));
});

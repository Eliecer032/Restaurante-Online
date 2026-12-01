import type { DaySchedule, RestaurantSettings } from '../types/models';

export const ORDERED_WEEKDAYS = [1, 2, 3, 4, 5, 6, 0] as const;

export const WEEKDAY_LABELS: Record<number, string> = {
  0: 'Domingo',
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado'
};

export const WEEKDAY_SHORT_LABELS: Record<number, string> = {
  0: 'Dom',
  1: 'Lun',
  2: 'Mar',
  3: 'Mié',
  4: 'Jue',
  5: 'Vie',
  6: 'Sáb'
};

export const DEFAULT_OPEN_TIME = '12:00';
export const DEFAULT_CLOSE_TIME = '22:00';

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function normalizeTimeString(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!TIME_PATTERN.test(trimmed)) return fallback;
  return trimmed;
}

export function parseTimeToMinutes(timeStr: string): number | null {
  const match = TIME_PATTERN.exec(timeStr.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
}

export function createDefaultWeeklySchedule(): DaySchedule[] {
  return ORDERED_WEEKDAYS.map((dayOfWeek) => ({
    dayOfWeek,
    enabled: true,
    openTime: DEFAULT_OPEN_TIME,
    closeTime: DEFAULT_CLOSE_TIME
  }));
}

export function normalizeWeeklySchedule(raw?: unknown): DaySchedule[] {
  const defaults = createDefaultWeeklySchedule();
  if (!Array.isArray(raw) || raw.length === 0) {
    return defaults;
  }

  const byDay = new Map<number, DaySchedule>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const day = Number(obj.dayOfWeek);
    if (!Number.isInteger(day) || day < 0 || day > 6) continue;
    byDay.set(day, {
      dayOfWeek: day,
      enabled: obj.enabled !== false,
      openTime: normalizeTimeString(obj.openTime, DEFAULT_OPEN_TIME),
      closeTime: normalizeTimeString(obj.closeTime, DEFAULT_CLOSE_TIME)
    });
  }

  return ORDERED_WEEKDAYS.map(
    (dayOfWeek) =>
      byDay.get(dayOfWeek) ?? {
        dayOfWeek,
        enabled: true,
        openTime: DEFAULT_OPEN_TIME,
        closeTime: DEFAULT_CLOSE_TIME
      }
  );
}

export function isOvernightSchedule(day: DaySchedule): boolean {
  const openMin = parseTimeToMinutes(day.openTime);
  const closeMin = parseTimeToMinutes(day.closeTime);
  if (openMin === null || closeMin === null) return false;
  return closeMin < openMin;
}

export interface RestaurantOpenStatus {
  isOpen: boolean;
  badgeLabel: 'Abierto' | 'Cerrado';
  detailText: string;
  todaySchedule: DaySchedule;
}

export function getRestaurantOpenStatus(
  settings: Pick<RestaurantSettings, 'weeklySchedule'>,
  now: Date = new Date()
): RestaurantOpenStatus {
  const schedule = normalizeWeeklySchedule(settings.weeklySchedule);
  const byDay = new Map<number, DaySchedule>(schedule.map((d) => [d.dayOfWeek, d]));

  const currentDay = now.getDay();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const todaySchedule = byDay.get(currentDay) ?? {
    dayOfWeek: currentDay,
    enabled: true,
    openTime: DEFAULT_OPEN_TIME,
    closeTime: DEFAULT_CLOSE_TIME
  };

  // 1. Check overnight shift carried over from yesterday
  const yesterdayDay = (currentDay + 6) % 7;
  const yesterdaySchedule = byDay.get(yesterdayDay);
  if (yesterdaySchedule?.enabled) {
    const yOpen = parseTimeToMinutes(yesterdaySchedule.openTime);
    const yClose = parseTimeToMinutes(yesterdaySchedule.closeTime);
    if (yOpen !== null && yClose !== null && yClose < yOpen && currentMinutes < yClose) {
      return {
        isOpen: true,
        badgeLabel: 'Abierto',
        detailText: `Cierra ${yesterdaySchedule.closeTime}`,
        todaySchedule
      };
    }
  }

  // 2. Check today's regular or overnight opening window
  if (todaySchedule.enabled) {
    const tOpen = parseTimeToMinutes(todaySchedule.openTime);
    const tClose = parseTimeToMinutes(todaySchedule.closeTime);
    if (tOpen !== null && tClose !== null) {
      if (tClose === tOpen) {
        return {
          isOpen: true,
          badgeLabel: 'Abierto',
          detailText: 'Abierto 24 horas',
          todaySchedule
        };
      }
      if (tClose > tOpen) {
        if (currentMinutes >= tOpen && currentMinutes < tClose) {
          return {
            isOpen: true,
            badgeLabel: 'Abierto',
            detailText: `Cierra ${todaySchedule.closeTime}`,
            todaySchedule
          };
        }
        if (currentMinutes < tOpen) {
          return {
            isOpen: false,
            badgeLabel: 'Cerrado',
            detailText: `Abre hoy ${todaySchedule.openTime}`,
            todaySchedule
          };
        }
      } else {
        // Overnight shift starting today
        if (currentMinutes >= tOpen) {
          return {
            isOpen: true,
            badgeLabel: 'Abierto',
            detailText: `Cierra ${todaySchedule.closeTime}`,
            todaySchedule
          };
        }
        return {
          isOpen: false,
          badgeLabel: 'Cerrado',
          detailText: `Abre hoy ${todaySchedule.openTime}`,
          todaySchedule
        };
      }
    }
  }

  // 3. Closed now; find next open day
  for (let offset = 1; offset <= 7; offset += 1) {
    const nextDay = (currentDay + offset) % 7;
    const nextSchedule = byDay.get(nextDay);
    if (nextSchedule?.enabled) {
      const prefix = offset === 1 ? 'mañana' : WEEKDAY_SHORT_LABELS[nextDay];
      return {
        isOpen: false,
        badgeLabel: 'Cerrado',
        detailText: `Abre ${prefix} ${nextSchedule.openTime}`,
        todaySchedule
      };
    }
  }

  return {
    isOpen: false,
    badgeLabel: 'Cerrado',
    detailText: 'Cerrado temporalmente',
    todaySchedule
  };
}

export function formatWeeklyScheduleSummary(raw?: DaySchedule[]): string {
  const schedule = normalizeWeeklySchedule(raw);
  const allEnabled = schedule.every((d) => d.enabled);
  const first = schedule[0];
  if (
    allEnabled &&
    schedule.every((d) => d.openTime === first.openTime && d.closeTime === first.closeTime)
  ) {
    return `Domingo a domingo: ${first.openTime} - ${first.closeTime}`;
  }

  const groups: { startIdx: number; endIdx: number; key: string; label: string }[] = [];
  for (let i = 0; i < schedule.length; i += 1) {
    const item = schedule[i];
    const valueText = item.enabled ? `${item.openTime} - ${item.closeTime}` : 'Cerrado';
    const last = groups[groups.length - 1];
    if (last && last.key === valueText) {
      last.endIdx = i;
    } else {
      groups.push({ startIdx: i, endIdx: i, key: valueText, label: valueText });
    }
  }

  return groups
    .map((group) => {
      const startDay = WEEKDAY_SHORT_LABELS[schedule[group.startIdx].dayOfWeek];
      const endDay = WEEKDAY_SHORT_LABELS[schedule[group.endIdx].dayOfWeek];
      const dayRange = group.startIdx === group.endIdx ? startDay : `${startDay}–${endDay}`;
      return `${dayRange}: ${group.label}`;
    })
    .join(' · ');
}

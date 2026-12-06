import { Clock, Copy, RotateCcw, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { saveSettings } from '../services/firestoreService';
import type { DaySchedule, RestaurantSettings } from '../types/models';
import {
  createDefaultWeeklySchedule,
  formatWeeklyScheduleSummary,
  getRestaurantOpenStatus,
  isOvernightSchedule,
  normalizeWeeklySchedule,
  WEEKDAY_LABELS
} from '../utils/restaurantSchedule';

interface AdminSchedulePanelProps {
  restaurantId: string;
  settings: RestaurantSettings;
  onNotify: (msg: string) => void;
}

export function AdminSchedulePanel({
  restaurantId,
  settings,
  onNotify
}: AdminSchedulePanelProps) {
  const [schedule, setSchedule] = useState<DaySchedule[]>(() =>
    normalizeWeeklySchedule(settings.weeklySchedule)
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSchedule(normalizeWeeklySchedule(settings.weeklySchedule));
  }, [settings.weeklySchedule]);

  const previewStatus = getRestaurantOpenStatus({ weeklySchedule: schedule });
  const summaryPreview = formatWeeklyScheduleSummary(schedule);

  const updateDay = (dayOfWeek: number, patch: Partial<DaySchedule>) => {
    setSchedule((prev) =>
      prev.map((item) => (item.dayOfWeek === dayOfWeek ? { ...item, ...patch } : item))
    );
  };

  const applyFirstDayToAll = () => {
    const source = schedule.find((d) => d.dayOfWeek === 1) ?? schedule[0];
    setSchedule((prev) =>
      prev.map((item) => ({
        ...item,
        enabled: source.enabled,
        openTime: source.openTime,
        closeTime: source.closeTime
      }))
    );
    onNotify('Horario del lunes aplicado a toda la semana (recuerda guardar)');
  };

  const applyWeekdaysWeekendPreset = () => {
    setSchedule((prev) =>
      prev.map((item) => {
        const isWeekend = item.dayOfWeek === 0 || item.dayOfWeek === 6;
        return {
          ...item,
          enabled: true,
          openTime: '12:00',
          closeTime: isWeekend ? '23:00' : '22:00'
        };
      })
    );
    onNotify('Plantilla aplicada: Lun–Vie 12:00–22:00 y Sáb–Dom 12:00–23:00');
  };

  const resetDefaults = () => {
    setSchedule(createDefaultWeeklySchedule());
    onNotify('Horario restablecido a valores estándar (recuerda guardar)');
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const normalized = normalizeWeeklySchedule(schedule);
      const nextHours = formatWeeklyScheduleSummary(normalized);
      await saveSettings(
        {
          ...settings,
          weeklySchedule: normalized,
          hours: nextHours
        },
        restaurantId
      );
      onNotify('Horarios de apertura y cierre guardados');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="schedule-admin-section">
      <div className="modal-card schedule-admin-card">
        <div className="schedule-admin-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <Clock size={18} color="#ea580c" />
              <h3 style={{ margin: 0 }}>Horarios de atención por día</h3>
            </div>
            <p className="schedule-admin-subtitle">
              Configura la hora de apertura y cierre para cada día de la semana. El badge del
              encabezado se actualiza automáticamente según la hora actual.
            </p>
          </div>

          <div
            className={`open-status-badge ${previewStatus.isOpen ? 'is-open' : 'is-closed'}`}
            aria-label={`Vista previa: ${previewStatus.badgeLabel}`}
          >
            <span className="open-status-dot" aria-hidden="true" />
            <span>{previewStatus.badgeLabel}</span>
            <span className="open-status-detail">· {previewStatus.detailText}</span>
          </div>
        </div>

        <div className="schedule-presets-row">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={applyFirstDayToAll}
          >
            <Copy size={14} />
            Aplicar lunes a toda la semana
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={applyWeekdaysWeekendPreset}
          >
            Lun–Vie 22:00 / Fin de semana 23:00
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={resetDefaults}
          >
            <RotateCcw size={14} />
            Restablecer
          </button>
        </div>

        <div className="schedule-days-grid">
          {schedule.map((day) => {
            const label = WEEKDAY_LABELS[day.dayOfWeek] ?? `Día ${day.dayOfWeek}`;
            const overnight = day.enabled && isOvernightSchedule(day);
            const openId = `schedule-open-${day.dayOfWeek}`;
            const closeId = `schedule-close-${day.dayOfWeek}`;

            return (
              <div
                key={day.dayOfWeek}
                className={`schedule-day-row ${day.enabled ? 'is-enabled' : 'is-disabled'}`}
              >
                <div className="schedule-day-toggle">
                  <label className="schedule-switch-label">
                    <input
                      type="checkbox"
                      checked={day.enabled}
                      onChange={(e) => updateDay(day.dayOfWeek, { enabled: e.target.checked })}
                      aria-label={`${label} abierto`}
                    />
                    <span className="schedule-day-name">{label}</span>
                  </label>
                  <span className={`schedule-day-pill ${day.enabled ? 'is-open' : 'is-closed'}`}>
                    {day.enabled ? 'Abierto' : 'Cerrado'}
                  </span>
                </div>

                {day.enabled ? (
                  <div className="schedule-time-inputs">
                    <div className="schedule-time-field">
                      <label htmlFor={openId}>Apertura</label>
                      <input
                        id={openId}
                        type="time"
                        value={day.openTime}
                        onChange={(e) =>
                          updateDay(day.dayOfWeek, { openTime: e.target.value || '12:00' })
                        }
                      />
                    </div>
                    <span className="schedule-time-separator" aria-hidden="true">
                      —
                    </span>
                    <div className="schedule-time-field">
                      <label htmlFor={closeId}>Cierre</label>
                      <input
                        id={closeId}
                        type="time"
                        value={day.closeTime}
                        onChange={(e) =>
                          updateDay(day.dayOfWeek, { closeTime: e.target.value || '22:00' })
                        }
                      />
                    </div>
                    {overnight && (
                      <span className="schedule-overnight-tag" title="Cierra después de medianoche">
                        +1 día
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="schedule-closed-note">Cerrado todo el día</div>
                )}
              </div>
            );
          })}
        </div>

        <div className="schedule-summary-bar">
          <div>
            <span className="schedule-summary-label">Resumen visible en información pública:</span>
            <p className="schedule-summary-text">{summaryPreview}</p>
          </div>
          <button
            type="button"
            className="btn btn-gold"
            disabled={saving}
            onClick={() => void handleSave()}
          >
            <Save size={15} />
            {saving ? 'Guardando...' : 'Guardar horarios'}
          </button>
        </div>
      </div>
    </div>
  );
}

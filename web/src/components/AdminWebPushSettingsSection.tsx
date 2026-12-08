import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Clock,
  Mic,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Volume1,
  Volume2,
  VolumeX
} from 'lucide-react';
import type { CSSProperties } from 'react';
import {
  DEFAULT_PENDING_REMINDER_SECONDS,
  PENDING_REMINDER_INTERVAL_OPTIONS,
  formatVoiceVolumePercent,
  normalizePendingReminderSeconds,
  normalizeVoiceVolume
} from '../utils/voiceAlert';
import {
  canReceiveBackgroundPush,
  describePushConfigurationSummary,
  formatServiceWorkerStateLabel,
  type ServiceWorkerStatusSnapshot,
  type WebPushPermissionState
} from '../utils/webPushNotifications';

interface AdminWebPushSettingsSectionProps {
  webPushEnabled: boolean;
  soundAlertEnabled: boolean;
  voiceAlertEnabled?: boolean;
  voiceAlertVolume?: number;
  voiceSupported?: boolean;
  pendingReminderEnabled?: boolean;
  pendingReminderSeconds?: number;
  pushPermission: WebPushPermissionState;
  swSnapshot: ServiceWorkerStatusSnapshot;
  isBusy?: boolean;
  onToggleWebPushEnabled: (nextEnabled: boolean) => void | Promise<void>;
  onToggleSoundAlert: () => void | Promise<void>;
  onToggleVoiceAlert?: () => void | Promise<void>;
  onChangeVoiceAlertVolume?: (nextVolume: number) => void;
  onTestVoiceAlertVolume?: () => void | Promise<void>;
  onTogglePendingReminder?: () => void | Promise<void>;
  onChangePendingReminderSeconds?: (seconds: number) => void;
  onTestPendingReminder?: () => void | Promise<void>;
  onRequestPermission: () => void | Promise<void>;
  onRefreshServiceWorker: () => void | Promise<void>;
  onTestPushNotification: () => void | Promise<void>;
  onResetPushSubscription: () => void | Promise<void>;
}

function getPermissionLabel(permission: WebPushPermissionState): string {
  switch (permission) {
    case 'granted':
      return 'Concedido';
    case 'denied':
      return 'Bloqueado en navegador';
    case 'default':
      return 'Sin solicitar';
    case 'unsupported':
      return 'No compatible';
  }
}

export function AdminWebPushSettingsSection({
  webPushEnabled,
  soundAlertEnabled,
  voiceAlertEnabled = false,
  voiceAlertVolume = 1,
  voiceSupported = true,
  pendingReminderEnabled = true,
  pendingReminderSeconds = DEFAULT_PENDING_REMINDER_SECONDS,
  pushPermission,
  swSnapshot,
  isBusy = false,
  onToggleWebPushEnabled,
  onToggleSoundAlert,
  onToggleVoiceAlert,
  onChangeVoiceAlertVolume,
  onTestVoiceAlertVolume,
  onTogglePendingReminder,
  onChangePendingReminderSeconds,
  onTestPendingReminder,
  onRequestPermission,
  onRefreshServiceWorker,
  onTestPushNotification,
  onResetPushSubscription
}: AdminWebPushSettingsSectionProps) {
  const normalizedVolume = normalizeVoiceVolume(voiceAlertVolume);
  const volumePercent = formatVoiceVolumePercent(normalizedVolume);
  const isVoiceMuted = !voiceAlertEnabled || normalizedVolume <= 0;
  const normalizedReminderSeconds = normalizePendingReminderSeconds(pendingReminderSeconds);
  const summary = describePushConfigurationSummary(swSnapshot, pushPermission, webPushEnabled);
  const backgroundReady = canReceiveBackgroundPush(
    pushPermission,
    webPushEnabled,
    swSnapshot.registered
  );
  const isSwitchChecked =
    pushPermission === 'granted' ? webPushEnabled : pushPermission === 'default' ? false : false;

  return (
    <section
      className="modal-card push-settings-card"
      aria-labelledby="admin-push-settings-title"
    >
      <div className="push-settings-header">
        <div className="push-settings-title-group">
          <div className="push-settings-icon" aria-hidden="true">
            {summary.ready ? <BellRing size={20} /> : <Bell size={20} />}
          </div>
          <div>
            <span className="eyebrow">Service Workers · Web Push</span>
            <h3 id="admin-push-settings-title">Notificaciones Push en el navegador</h3>
            <p className="push-settings-subtitle">
              Configura si deseas recibir alertas visuales y en segundo plano mediante Service
              Workers cada vez que entre un nuevo pedido.
            </p>
          </div>
        </div>

        <span className={`push-settings-badge tone-${summary.badgeTone}`}>
          {summary.badgeTone === 'active' ? (
            <CheckCircle2 size={13} />
          ) : summary.badgeTone === 'blocked' || summary.badgeTone === 'unsupported' ? (
            <ShieldAlert size={13} />
          ) : (
            <Bell size={13} />
          )}
          {summary.badgeLabel}
        </span>
      </div>

      <div className="push-settings-switches">
        <label
          htmlFor="settings-web-push-toggle"
          className={`push-settings-switch-row ${
            pushPermission === 'denied' || !swSnapshot.supported ? 'is-disabled' : ''
          }`}
        >
          <div className="push-settings-switch-copy">
            <strong>Recibir notificaciones push cuando entra un pedido</strong>
            <span>
              {pushPermission === 'default'
                ? 'Al activar este interruptor, el navegador solicitará permiso y registrará el Service Worker.'
                : pushPermission === 'denied'
                ? 'Permiso bloqueado en el navegador. Habilítalo desde la configuración del sitio.'
                : webPushEnabled
                ? 'Activo: el Service Worker mostrará notificaciones de nuevos pedidos aunque estés en otra pestaña.'
                : 'Desactivado: no se enviarán notificaciones push al navegador cuando entren pedidos.'}
            </span>
          </div>

          <span className="push-toggle-control">
            <input
              id="settings-web-push-toggle"
              type="checkbox"
              checked={isSwitchChecked}
              disabled={isBusy || pushPermission === 'unsupported'}
              onChange={(e) => void onToggleWebPushEnabled(e.target.checked)}
            />
            <span className="push-toggle-track" aria-hidden="true">
              <span className="push-toggle-thumb" />
            </span>
          </span>
        </label>

        <label htmlFor="settings-sound-alert-toggle" className="push-settings-switch-row">
          <div className="push-settings-switch-copy">
            <strong>
              <Volume2 size={15} style={{ verticalAlign: 'text-bottom', marginRight: '6px' }} />
              Alerta sonora en el panel administrativo
            </strong>
            <span>
              Reproduce un timbre de aviso al recibir nuevos pedidos mientras la pestaña esté
              abierta.
            </span>
          </div>

          <span className="push-toggle-control">
            <input
              id="settings-sound-alert-toggle"
              type="checkbox"
              checked={soundAlertEnabled}
              disabled={isBusy}
              onChange={() => void onToggleSoundAlert()}
            />
            <span className="push-toggle-track" aria-hidden="true">
              <span className="push-toggle-thumb" />
            </span>
          </span>
        </label>

        {onToggleVoiceAlert && (
          <label
            htmlFor="settings-voice-alert-toggle"
            className={`push-settings-switch-row ${!voiceSupported ? 'is-disabled' : ''}`}
          >
            <div className="push-settings-switch-copy">
              <strong>
                <Mic size={15} style={{ verticalAlign: 'text-bottom', marginRight: '6px' }} />
                Voz que avisa nuevo pedido entrante
              </strong>
              <span>
                {voiceSupported
                  ? 'Anuncia en voz alta el número de pedido, el cliente y la modalidad cuando llega un pedido nuevo.'
                  : 'Tu navegador no incluye síntesis de voz (Web Speech API).'}
              </span>
            </div>

            <span className="push-toggle-control">
              <input
                id="settings-voice-alert-toggle"
                type="checkbox"
                checked={voiceSupported ? voiceAlertEnabled : false}
                disabled={isBusy || !voiceSupported}
                onChange={() => void onToggleVoiceAlert()}
              />
              <span className="push-toggle-track" aria-hidden="true">
                <span className="push-toggle-thumb" />
              </span>
            </span>
          </label>
        )}

        {onChangeVoiceAlertVolume && (
          <div
            className={`push-voice-volume-row ${!voiceSupported ? 'is-disabled' : ''}`}
            data-testid="voice-volume-control"
          >
            <div className="push-voice-volume-header">
              <div className="push-settings-switch-copy">
                <label htmlFor="settings-voice-volume-slider">
                  <strong>Volumen de la voz de notificación</strong>
                </label>
                <span>
                  Ajusta la intensidad de la voz o llévala a 0% para silenciarla sin modificar el
                  volumen general del navegador.
                </span>
              </div>
              <span
                className={`push-voice-volume-badge ${
                  isVoiceMuted ? 'is-muted' : 'is-audible'
                }`}
                data-testid="voice-volume-percent"
              >
                {!voiceSupported
                  ? 'No compatible'
                  : normalizedVolume <= 0
                  ? 'Silenciada · 0%'
                  : !voiceAlertEnabled
                  ? `Pausada · ${volumePercent}%`
                  : `${volumePercent}%`}
              </span>
            </div>

            <div className="push-voice-volume-controls">
              <button
                type="button"
                className="btn btn-ghost btn-sm push-voice-mute-btn"
                disabled={isBusy || !voiceSupported}
                onClick={() =>
                  onChangeVoiceAlertVolume(normalizedVolume > 0 ? 0 : 0.8)
                }
                aria-label={
                  normalizedVolume > 0
                    ? 'Silenciar voz de notificación'
                    : 'Restaurar volumen de la voz de notificación'
                }
                data-testid="voice-volume-mute-btn"
              >
                {normalizedVolume <= 0 ? (
                  <VolumeX size={15} />
                ) : normalizedVolume <= 0.55 ? (
                  <Volume1 size={15} />
                ) : (
                  <Volume2 size={15} />
                )}
              </button>

              <input
                id="settings-voice-volume-slider"
                data-testid="voice-volume-slider"
                type="range"
                min={0}
                max={100}
                step={5}
                value={volumePercent}
                disabled={isBusy || !voiceSupported}
                aria-label="Volumen de la voz de notificación"
                aria-valuetext={`${volumePercent}%`}
                className="push-voice-volume-range"
                style={{ '--voice-pct': `${volumePercent}%` } as CSSProperties}
                onChange={(e) => {
                  const pct = Number(e.target.value);
                  onChangeVoiceAlertVolume(normalizeVoiceVolume(pct / 100));
                }}
              />

              {onTestVoiceAlertVolume && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={isBusy || !voiceSupported || normalizedVolume <= 0}
                  onClick={() => void onTestVoiceAlertVolume()}
                  data-testid="voice-volume-test-btn"
                >
                  <Mic size={14} />
                  Probar voz
                </button>
              )}
            </div>
          </div>
        )}

        {onTogglePendingReminder && (
          <div className="push-reminder-block" data-testid="pending-reminder-settings">
            <label
              htmlFor="settings-pending-reminder-toggle"
              className="push-settings-switch-row"
            >
              <div className="push-settings-switch-copy">
                <strong>
                  <Clock size={15} style={{ verticalAlign: 'text-bottom', marginRight: '6px' }} />
                  Avisar cuando faltan pedidos por confirmar
                </strong>
                <span>
                  {pendingReminderEnabled
                    ? `Activo: recuerda cada ${
                        normalizedReminderSeconds >= 60
                          ? `${Math.round(normalizedReminderSeconds / 60)} min`
                          : `${normalizedReminderSeconds}s`
                      } con aviso visual, timbre, voz y push en segundo plano si quedan pedidos en estado Pendiente.`
                    : 'Desactivado: solo se avisará una vez cuando llegue un pedido nuevo.'}
                </span>
              </div>

              <span className="push-toggle-control">
                <input
                  id="settings-pending-reminder-toggle"
                  type="checkbox"
                  checked={pendingReminderEnabled}
                  disabled={isBusy}
                  onChange={() => void onTogglePendingReminder()}
                />
                <span className="push-toggle-track" aria-hidden="true">
                  <span className="push-toggle-thumb" />
                </span>
              </span>
            </label>

            {pendingReminderEnabled && onChangePendingReminderSeconds && (
              <div className="push-reminder-interval-row">
                <span className="push-reminder-interval-label">Frecuencia del aviso:</span>
                <div className="push-reminder-interval-pills">
                  {PENDING_REMINDER_INTERVAL_OPTIONS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      className={`chip ${normalizedReminderSeconds === sec ? 'active' : ''}`}
                      disabled={isBusy}
                      onClick={() => onChangePendingReminderSeconds(sec)}
                    >
                      {sec >= 60 ? `${sec / 60} min` : `${sec} seg`}
                    </button>
                  ))}
                </div>
                {onTestPendingReminder && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={isBusy}
                    onClick={() => void onTestPendingReminder()}
                    data-testid="test-pending-reminder-btn"
                  >
                    <BellRing size={14} />
                    Probar recordatorio
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div
        className={`push-settings-status-banner tone-${summary.badgeTone}`}
        role="status"
        aria-live="polite"
      >
        <div className="push-settings-status-icon" aria-hidden="true">
          {summary.ready ? (
            <ShieldCheck size={18} />
          ) : summary.badgeTone === 'blocked' ? (
            <BellOff size={18} />
          ) : (
            <BellRing size={18} />
          )}
        </div>
        <div>
          <strong>{summary.headline}</strong>
          <p>{summary.detail}</p>
        </div>
      </div>

      <div className="push-diagnostics-grid" aria-label="Estado técnico de Service Worker y Web Push">
        <div className="push-diagnostic-item">
          <span className="push-diagnostic-label">Permiso del navegador</span>
          <strong className="push-diagnostic-value">{getPermissionLabel(pushPermission)}</strong>
        </div>
        <div className="push-diagnostic-item">
          <span className="push-diagnostic-label">API Service Worker</span>
          <strong className="push-diagnostic-value">
            {formatServiceWorkerStateLabel(swSnapshot.state)}
          </strong>
        </div>
        <div className="push-diagnostic-item">
          <span className="push-diagnostic-label">Ámbito (Scope)</span>
          <strong className="push-diagnostic-value push-diagnostic-mono">
            {swSnapshot.registered ? swSnapshot.scope : './sw.js'}
          </strong>
        </div>
        <div className="push-diagnostic-item">
          <span className="push-diagnostic-label">Envío en 2.º plano</span>
          <strong className="push-diagnostic-value">
            {backgroundReady
              ? swSnapshot.hasPushSubscription
                ? 'Listo (PushManager + SW)'
                : 'Listo (vía Service Worker)'
              : 'En espera'}
          </strong>
        </div>
      </div>

      <div className="push-settings-actions">
        {pushPermission === 'default' && (
          <button
            type="button"
            className="btn btn-emerald btn-sm"
            disabled={isBusy}
            onClick={() => void onRequestPermission()}
          >
            <BellRing size={15} />
            Solicitar permiso y activar Push
          </button>
        )}

        <button
          type="button"
          className="btn btn-gold btn-sm"
          disabled={isBusy || pushPermission === 'unsupported' || pushPermission === 'denied'}
          onClick={() => void onTestPushNotification()}
        >
          <Bell size={15} />
          Probar notificación en 2.º plano
        </button>

        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={isBusy || !swSnapshot.supported}
          onClick={() => void onRefreshServiceWorker()}
        >
          <RefreshCw size={14} className={isBusy ? 'spin-icon' : ''} />
          Actualizar Service Worker
        </button>

        {(webPushEnabled || swSnapshot.hasPushSubscription) && pushPermission === 'granted' && (
          <button
            type="button"
            className="btn btn-danger-soft btn-sm"
            disabled={isBusy}
            onClick={() => void onResetPushSubscription()}
          >
            <BellOff size={14} />
            Desactivar y desvincular Push
          </button>
        )}
      </div>
    </section>
  );
}

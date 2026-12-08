import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  KeyRound,
  LifeBuoy,
  Link2,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
  Store,
  UserCheck
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  fetchRestaurantAdminPin,
  saveSettings,
  updateRestaurantAdminPin,
  updateRestaurantLogo
} from '../services/firestoreService';
import type { RestaurantSettings } from '../types/models';
import { ImageUploadField } from './ImageUploadField';
import {
  buildRestaurantAdminLoginUrl,
  buildRestaurantShareUrl,
  buildSupportDiagnosticsText,
  normalizeRestaurantId,
  validateAdminPasswordChange
} from '../utils/multiRestaurant';

interface AdminProfileProps {
  restaurantId: string;
  settings: RestaurantSettings;
  cloudSynced: boolean;
  productsCount: number;
  ordersCount: number;
  onNotify: (msg: string) => void;
  onOpenSettings?: () => void;
}

type CopyTarget = 'id' | 'diagnostics' | 'storefront' | 'adminLink' | null;

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    if (typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', 'true');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    }
  } catch {
    return false;
  }
  return false;
}

export function AdminProfile({
  restaurantId,
  settings,
  cloudSynced,
  productsCount,
  ordersCount,
  onNotify,
  onOpenSettings
}: AdminProfileProps) {
  const cleanRestaurantId = normalizeRestaurantId(restaurantId);

  const [copiedTarget, setCopiedTarget] = useState<CopyTarget>(null);

  // Account info form state
  const [accountName, setAccountName] = useState(settings.name);
  const [accountEmail, setAccountEmail] = useState(settings.email);
  const [accountPhone, setAccountPhone] = useState(settings.phone);
  const [accountWhatsapp, setAccountWhatsapp] = useState(settings.whatsapp);
  const [accountAddress, setAccountAddress] = useState(settings.address);
  const [logoDraft, setLogoDraft] = useState(settings.logo);
  const [savingLogo, setSavingLogo] = useState(false);
  const [savingAccount, setSavingAccount] = useState(false);

  // Password change state
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showCurrentPin, setShowCurrentPin] = useState(false);
  const [showNewPin, setShowNewPin] = useState(false);
  const [showConfirmPin, setShowConfirmPin] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  useEffect(() => {
    setAccountName(settings.name);
    setAccountEmail(settings.email);
    setAccountPhone(settings.phone);
    setAccountWhatsapp(settings.whatsapp);
    setAccountAddress(settings.address);
    setLogoDraft(settings.logo);
  }, [
    cleanRestaurantId,
    settings.name,
    settings.email,
    settings.phone,
    settings.whatsapp,
    settings.address,
    settings.logo
  ]);

  useEffect(() => {
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setPasswordError(null);
    setPasswordSuccess(null);
  }, [cleanRestaurantId]);

  const { storefrontUrl, adminLoginUrl } = useMemo(() => {
    const baseHref =
      typeof window !== 'undefined' ? window.location.href : 'https://restaurante.local/';
    return {
      storefrontUrl: buildRestaurantShareUrl(baseHref, cleanRestaurantId),
      adminLoginUrl: buildRestaurantAdminLoginUrl(baseHref, cleanRestaurantId)
    };
  }, [cleanRestaurantId]);

  const diagnosticsText = useMemo(
    () =>
      buildSupportDiagnosticsText({
        restaurantId: cleanRestaurantId,
        restaurantName: settings.name,
        email: accountEmail || settings.email,
        storefrontUrl,
        adminLoginUrl,
        cloudSynced
      }),
    [cleanRestaurantId, settings.name, accountEmail, settings.email, storefrontUrl, adminLoginUrl, cloudSynced]
  );

  const handleCopy = async (target: Exclude<CopyTarget, null>, value: string, message: string) => {
    const ok = await copyTextSafe(value);
    if (ok) {
      setCopiedTarget(target);
      onNotify(message);
      window.setTimeout(() => {
        setCopiedTarget((prev) => (prev === target ? null : prev));
      }, 2200);
    } else {
      onNotify('No se pudo copiar automáticamente; selecciona el texto manualmente');
    }
  };

  const handleSaveAccount = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = accountName.trim();
    if (!trimmedName) {
      onNotify('El nombre del restaurante no puede quedar vacío');
      return;
    }

    setSavingAccount(true);
    try {
      const updated: RestaurantSettings = {
        ...settings,
        name: trimmedName,
        email: accountEmail.trim(),
        phone: accountPhone.trim(),
        whatsapp: accountWhatsapp.trim() || settings.whatsapp,
        address: accountAddress.trim() || settings.address
      };
      await saveSettings(updated, cleanRestaurantId);
      onNotify('Datos de tu cuenta actualizados correctamente');
    } catch {
      onNotify('No se pudieron guardar los datos de la cuenta');
    } finally {
      setSavingAccount(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);
    setSavingPassword(true);

    try {
      const expectedCurrent = await fetchRestaurantAdminPin(cleanRestaurantId);
      const validation = validateAdminPasswordChange({
        currentEntered: currentPin,
        expectedCurrent,
        newPin,
        confirmPin
      });

      if (!validation.valid) {
        setPasswordError(validation.error);
        return;
      }

      await updateRestaurantAdminPin(cleanRestaurantId, newPin.trim(), settings);
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setPasswordSuccess('Contraseña actualizada. Úsala en tu próximo inicio de sesión.');
      onNotify('Contraseña de acceso actualizada');
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : 'No se pudo actualizar la contraseña'
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const initialLetter = settings.name.trim().slice(0, 1).toUpperCase() || 'R';

  return (
    <div className="admin-profile-stack" data-testid="admin-profile">
      {/* Banner superior con resumen de identidad e ID único para soporte técnico */}
      <section className="modal-card admin-profile-hero-card" aria-labelledby="admin-profile-title">
        <div className="admin-profile-hero-top">
          <div className="admin-profile-identity">
            <div
              className={`admin-profile-avatar ${settings.logo ? 'has-logo' : ''}`}
              aria-hidden="true"
            >
              {settings.logo ? (
                <img src={settings.logo} alt="" />
              ) : (
                <span>{initialLetter}</span>
              )}
            </div>
            <div>
              <div className="admin-profile-badges">
                <span className="admin-profile-role-pill">
                  <UserCheck size={13} />
                  Cuenta de Administrador
                </span>
                <span className={`admin-profile-sync-pill ${cloudSynced ? 'is-cloud' : 'is-local'}`}>
                  {cloudSynced ? 'Firestore Nube activo' : 'Modo Local'}
                </span>
              </div>
              <h3 id="admin-profile-title" className="admin-profile-heading">
                {settings.name}
              </h3>
              <p className="admin-profile-sub">
                Gestiona los datos de tu cuenta, tu contraseña de acceso y comparte el ID único de
                tu restaurante si necesitas soporte técnico.
              </p>
            </div>
          </div>

          <div className="admin-profile-quick-metrics">
            <div className="admin-profile-metric">
              <strong>{productsCount}</strong>
              <span>Platos</span>
            </div>
            <div className="admin-profile-metric">
              <strong>{ordersCount}</strong>
              <span>Pedidos</span>
            </div>
          </div>
        </div>

        {/* Tarjeta destacada del ID Único para Soporte Técnico */}
        <div className="admin-support-id-box" role="region" aria-label="ID único para soporte técnico">
          <div className="admin-support-id-header">
            <div className="admin-support-id-label">
              <LifeBuoy size={18} color="#ea580c" />
              <div>
                <strong>ID único de tu restaurante (Soporte técnico)</strong>
                <span>
                  Comparte este identificador con soporte para ubicar tu espacio y tus datos al
                  instante.
                </span>
              </div>
            </div>
            <div className="admin-support-id-actions">
              <code
                className="multi-pin-code admin-unique-id-code"
                data-testid="admin-profile-restaurant-id"
              >
                {cleanRestaurantId}
              </code>
              <button
                type="button"
                className="btn btn-emerald btn-sm"
                data-testid="copy-restaurant-id-btn"
                onClick={() =>
                  void handleCopy(
                    'id',
                    cleanRestaurantId,
                    `ID "${cleanRestaurantId}" copiado al portapapeles`
                  )
                }
              >
                {copiedTarget === 'id' ? <Check size={14} /> : <Copy size={14} />}
                {copiedTarget === 'id' ? 'ID copiado' : 'Copiar ID'}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                data-testid="copy-support-bundle-btn"
                onClick={() =>
                  void handleCopy(
                    'diagnostics',
                    diagnosticsText,
                    'Resumen de soporte técnico copiado'
                  )
                }
              >
                {copiedTarget === 'diagnostics' ? <Check size={14} /> : <LifeBuoy size={14} />}
                {copiedTarget === 'diagnostics' ? 'Resumen copiado' : 'Copiar para soporte'}
              </button>
            </div>
          </div>

          <div className="admin-support-links-grid">
            <div className="admin-support-link-item">
              <span className="admin-support-link-title">
                <Store size={13} />
                Espacio público del restaurante
              </span>
              <div className="admin-support-link-row">
                <code title={storefrontUrl}>{storefrontUrl}</code>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    void handleCopy('storefront', storefrontUrl, 'Enlace público copiado')
                  }
                >
                  {copiedTarget === 'storefront' ? <Check size={13} /> : <Copy size={13} />}
                  {copiedTarget === 'storefront' ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            </div>

            <div className="admin-support-link-item">
              <span className="admin-support-link-title">
                <Link2 size={13} />
                Enlace directo de acceso administrador
              </span>
              <div className="admin-support-link-row">
                <code title={adminLoginUrl}>{adminLoginUrl}</code>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    void handleCopy('adminLink', adminLoginUrl, 'Enlace de acceso admin copiado')
                  }
                >
                  {copiedTarget === 'adminLink' ? <Check size={13} /> : <Copy size={13} />}
                  {copiedTarget === 'adminLink' ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Tarjeta dedicada para subir el logotipo del restaurante desde el dispositivo */}
      <section
        className="modal-card admin-profile-card admin-profile-logo-card"
        aria-labelledby="admin-profile-logo-title"
        data-testid="admin-profile-logo-section"
      >
        <div className="admin-profile-card-head">
          <div className="admin-profile-card-icon" aria-hidden="true">
            <ImageIcon size={18} />
          </div>
          <div>
            <span className="eyebrow">Identidad visual del local</span>
            <h3 id="admin-profile-logo-title">Logotipo de {settings.name}</h3>
          </div>
        </div>

        <p className="admin-profile-security-copy">
          Sube el logotipo desde tu celular o computador (PNG transparente, JPG, WebP o SVG). Se
          mostrará en la barra superior, portada, directorio de restaurantes y tickets impresos.
        </p>

        <div className="admin-profile-logo-form">
          <ImageUploadField
            label="Archivo de logotipo desde tu dispositivo"
            inputId="profile-restaurant-logo-url"
            value={logoDraft}
            onChange={setLogoDraft}
            previewShape="circle"
            preserveTransparency
            isLogo
            maxDimension={512}
            fallbackText={initialLetter}
            uploadLabel={logoDraft.trim() ? 'Cambiar logotipo' : 'Subir logotipo del dispositivo'}
            placeholder="https://... (o sube tu logo desde tu dispositivo)"
          />

          <div className="admin-profile-card-actions">
            {logoDraft !== settings.logo && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setLogoDraft(settings.logo)}
              >
                Deshacer cambio
              </button>
            )}
            <button
              type="button"
              className="btn btn-emerald"
              disabled={savingLogo || logoDraft === settings.logo}
              data-testid="save-restaurant-logo-btn"
              onClick={async () => {
                setSavingLogo(true);
                try {
                  await updateRestaurantLogo(cleanRestaurantId, logoDraft);
                  onNotify(
                    logoDraft.trim()
                      ? `Logotipo de "${settings.name}" actualizado en toda la web`
                      : `Logotipo de "${settings.name}" eliminado`
                  );
                } catch {
                  onNotify('No se pudo guardar el logotipo. Intenta con una imagen más liviana.');
                } finally {
                  setSavingLogo(false);
                }
              }}
            >
              <Save size={15} />
              {savingLogo ? 'Guardando logotipo...' : 'Guardar logotipo'}
            </button>
          </div>
        </div>
      </section>

      {/* Grid de 2 columnas: Datos de cuenta + Cambio de contraseña */}
      <div className="admin-profile-two-col">
        <section className="modal-card admin-profile-card" aria-labelledby="admin-account-data-title">
          <div className="admin-profile-card-head">
            <div className="admin-profile-card-icon" aria-hidden="true">
              <Store size={18} />
            </div>
            <div>
              <span className="eyebrow">Perfil del administrador</span>
              <h3 id="admin-account-data-title">Datos de cuenta</h3>
            </div>
          </div>

          <form className="form-grid" onSubmit={(e) => void handleSaveAccount(e)}>
            <div className="field">
              <label htmlFor="profile-account-name">Nombre del restaurante</label>
              <input
                id="profile-account-name"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="profile-account-email">
                <Mail size={13} style={{ verticalAlign: 'middle', marginRight: '5px' }} />
                Correo electrónico de la cuenta
              </label>
              <input
                id="profile-account-email"
                type="email"
                value={accountEmail}
                onChange={(e) => setAccountEmail(e.target.value)}
                placeholder="admin@turestaurante.com"
              />
            </div>

            <div className="admin-profile-inline-fields">
              <div className="field">
                <label htmlFor="profile-account-phone">
                  <Phone size={13} style={{ verticalAlign: 'middle', marginRight: '5px' }} />
                  Teléfono
                </label>
                <input
                  id="profile-account-phone"
                  value={accountPhone}
                  onChange={(e) => setAccountPhone(e.target.value)}
                  placeholder="+57 ..."
                />
              </div>

              <div className="field">
                <label htmlFor="profile-account-whatsapp">WhatsApp de pedidos</label>
                <input
                  id="profile-account-whatsapp"
                  value={accountWhatsapp}
                  onChange={(e) => setAccountWhatsapp(e.target.value)}
                  placeholder="+57300..."
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="profile-account-address">
                <MapPin size={13} style={{ verticalAlign: 'middle', marginRight: '5px' }} />
                Dirección registrada
              </label>
              <input
                id="profile-account-address"
                value={accountAddress}
                onChange={(e) => setAccountAddress(e.target.value)}
                placeholder="Dirección del local"
              />
            </div>

            <div className="admin-profile-card-actions">
              {onOpenSettings && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={onOpenSettings}
                >
                  Configuración avanzada
                </button>
              )}
              <button
                type="submit"
                className="btn btn-gold"
                disabled={savingAccount}
                data-testid="save-account-profile-btn"
              >
                {savingAccount ? 'Guardando...' : 'Guardar datos de cuenta'}
              </button>
            </div>
          </form>
        </section>

        <section className="modal-card admin-profile-card" aria-labelledby="admin-password-title">
          <div className="admin-profile-card-head">
            <div className="admin-profile-card-icon" aria-hidden="true">
              <KeyRound size={18} />
            </div>
            <div>
              <span className="eyebrow">Seguridad privada</span>
              <h3 id="admin-password-title">Cambiar contraseña</h3>
            </div>
          </div>

          <p className="admin-profile-security-copy">
            Tu contraseña es exclusiva para el restaurante{' '}
            <strong>{settings.name}</strong> (ID: <code>{cleanRestaurantId}</code>). Cámbiala cuando
            lo necesites sin afectar a otros restaurantes.
          </p>

          <form className="form-grid" onSubmit={(e) => void handleChangePassword(e)}>
            <div className="field">
              <label htmlFor="profile-current-pin">Contraseña actual</label>
              <div className="admin-password-input-wrap">
                <input
                  id="profile-current-pin"
                  type={showCurrentPin ? 'text' : 'password'}
                  value={currentPin}
                  onChange={(e) => {
                    setCurrentPin(e.target.value);
                    setPasswordError(null);
                    setPasswordSuccess(null);
                  }}
                  placeholder="Ingresa tu contraseña actual"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="admin-password-eye-btn"
                  onClick={() => setShowCurrentPin((v) => !v)}
                  aria-label={showCurrentPin ? 'Ocultar contraseña actual' : 'Mostrar contraseña actual'}
                >
                  {showCurrentPin ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="field">
              <label htmlFor="profile-new-pin">Nueva contraseña (mín. 4 caracteres)</label>
              <div className="admin-password-input-wrap">
                <input
                  id="profile-new-pin"
                  type={showNewPin ? 'text' : 'password'}
                  value={newPin}
                  onChange={(e) => {
                    setNewPin(e.target.value);
                    setPasswordError(null);
                    setPasswordSuccess(null);
                  }}
                  placeholder="Nueva contraseña segura"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="admin-password-eye-btn"
                  onClick={() => setShowNewPin((v) => !v)}
                  aria-label={showNewPin ? 'Ocultar nueva contraseña' : 'Mostrar nueva contraseña'}
                >
                  {showNewPin ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="field">
              <label htmlFor="profile-confirm-pin">Confirmar nueva contraseña</label>
              <div className="admin-password-input-wrap">
                <input
                  id="profile-confirm-pin"
                  type={showConfirmPin ? 'text' : 'password'}
                  value={confirmPin}
                  onChange={(e) => {
                    setConfirmPin(e.target.value);
                    setPasswordError(null);
                    setPasswordSuccess(null);
                  }}
                  placeholder="Repite la nueva contraseña"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="admin-password-eye-btn"
                  onClick={() => setShowConfirmPin((v) => !v)}
                  aria-label={
                    showConfirmPin ? 'Ocultar confirmación' : 'Mostrar confirmación'
                  }
                >
                  {showConfirmPin ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {passwordError && (
              <div className="admin-profile-feedback is-error" role="alert">
                {passwordError}
              </div>
            )}

            {passwordSuccess && (
              <div className="admin-profile-feedback is-success" role="status">
                <ShieldCheck size={15} />
                <span>{passwordSuccess}</span>
              </div>
            )}

            <div className="admin-profile-card-actions">
              <button
                type="submit"
                className="btn btn-emerald"
                disabled={savingPassword}
                data-testid="update-admin-password-btn"
              >
                <KeyRound size={15} />
                {savingPassword ? 'Actualizando...' : 'Actualizar contraseña'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}

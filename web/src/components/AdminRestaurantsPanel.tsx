import {
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  Link2,
  MapPin,
  PauseCircle,
  PlayCircle,
  Plus,
  Save,
  Store,
  Trash2
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  createRestaurantProfile,
  deleteRestaurantProfile,
  fetchRestaurantAdminPin,
  toggleRestaurantActive,
  updateRestaurantAdminPin,
  updateRestaurantLogo
} from '../services/firestoreService';
import type { RestaurantProfile } from '../types/models';
import {
  buildRestaurantAdminLoginUrl,
  buildRestaurantShareUrl,
  DEFAULT_RESTAURANT_ID,
  slugifyRestaurantName
} from '../utils/multiRestaurant';
import { getRestaurantOpenStatus } from '../utils/restaurantSchedule';
import { formatMoney } from '../utils/whatsapp';
import { ImageUploadField } from './ImageUploadField';

interface AdminRestaurantsPanelProps {
  restaurants: RestaurantProfile[];
  onPreviewStorefront: (restaurantId: string) => void;
  onManageRestaurant?: (restaurantId: string) => void;
  onNotify: (msg: string) => void;
}

export function AdminRestaurantsPanel({
  restaurants,
  onPreviewStorefront,
  onManageRestaurant,
  onNotify
}: AdminRestaurantsPanelProps) {
  const [name, setName] = useState('');
  const [cuisineType, setCuisineType] = useState('Cocina de autor');
  const [tagline, setTagline] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('+573005199637');
  const [deliveryCost, setDeliveryCost] = useState(6000);
  const [currency, setCurrency] = useState('$');
  const [tableCount, setTableCount] = useState(8);
  const [adminPin, setAdminPin] = useState('');
  const [logo, setLogo] = useState('');
  const [coverImage, setCoverImage] = useState('./gallery/salon-principal.jpg');
  const [includeStarterCatalog, setIncludeStarterCatalog] = useState(true);
  const [creating, setCreating] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [pinsByRestaurant, setPinsByRestaurant] = useState<Record<string, string>>({});
  const [visiblePinIds, setVisiblePinIds] = useState<Record<string, boolean>>({});
  const [editingPinId, setEditingPinId] = useState<string | null>(null);
  const [editingPinValue, setEditingPinValue] = useState('');
  const [editingLogoId, setEditingLogoId] = useState<string | null>(null);
  const [editingLogoValue, setEditingLogoValue] = useState('');

  useEffect(() => {
    let cancelled = false;
    void Promise.all(
      restaurants.map(async (rest) => {
        const pin = await fetchRestaurantAdminPin(rest.id);
        return [rest.id, pin] as const;
      })
    ).then((entries) => {
      if (cancelled) return;
      const map: Record<string, string> = {};
      for (const [id, pin] of entries) {
        map[id] = pin;
      }
      setPinsByRestaurant(map);
    });
    return () => {
      cancelled = true;
    };
  }, [restaurants]);

  const activeCount = useMemo(
    () => restaurants.filter((r) => r.active).length,
    [restaurants]
  );

  const previewSlug = useMemo(
    () => slugifyRestaurantName(name || 'mi-restaurante'),
    [name]
  );

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(label);
    } catch {
      onNotify(text);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      onNotify('Ingresa el nombre del nuevo restaurante');
      return;
    }
    if (adminPin.trim().length < 4) {
      onNotify('Asigna una contraseña de al menos 4 caracteres para ese restaurante');
      return;
    }

    setCreating(true);
    try {
      const created = await createRestaurantProfile(
        {
          name,
          cuisineType,
          tagline,
          address,
          phone,
          whatsapp,
          deliveryCost,
          currency,
          tableCount,
          adminPin: adminPin.trim(),
          logo,
          coverImage,
          includeStarterCatalog
        },
        restaurants
      );
      setPinsByRestaurant((prev) => ({
        ...prev,
        [created.id]: adminPin.trim()
      }));
      setName('');
      setTagline('');
      setAddress('');
      setPhone('');
      setAdminPin('');
      setLogo('');
      onNotify(
        `Restaurante "${created.name}" creado con su propia contraseña e independencia`
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'No se pudo crear el restaurante'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleSavePin = async (restaurant: RestaurantProfile) => {
    const clean = editingPinValue.trim();
    if (clean.length < 4) {
      onNotify('La contraseña debe tener al menos 4 caracteres');
      return;
    }
    setBusyId(restaurant.id);
    try {
      await updateRestaurantAdminPin(restaurant.id, clean);
      setPinsByRestaurant((prev) => ({ ...prev, [restaurant.id]: clean }));
      setEditingPinId(null);
      setEditingPinValue('');
      onNotify(`Contraseña actualizada para "${restaurant.name}"`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Error al actualizar la contraseña'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveLogo = async (restaurant: RestaurantProfile) => {
    setBusyId(restaurant.id);
    try {
      await updateRestaurantLogo(restaurant.id, editingLogoValue);
      setEditingLogoId(null);
      setEditingLogoValue('');
      onNotify(
        editingLogoValue.trim()
          ? `Logotipo actualizado para "${restaurant.name}"`
          : `Logotipo eliminado de "${restaurant.name}"`
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'No se pudo actualizar el logotipo'
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="multi-admin-grid" data-testid="admin-restaurants-panel">
      <div className="stats-grid">
        <div className="stat-card">
          <span style={{ fontSize: '0.78rem', color: '#6d5c50' }}>
            Restaurantes en plataforma
          </span>
          <div className="stat-value">{restaurants.length}</div>
        </div>
        <div className="stat-card">
          <span style={{ fontSize: '0.78rem', color: '#6d5c50' }}>
            Publicados al público
          </span>
          <div className="stat-value">{activeCount}</div>
        </div>
        <div className="stat-card">
          <span style={{ fontSize: '0.78rem', color: '#6d5c50' }}>
            Cuentas independientes
          </span>
          <div className="stat-value">{restaurants.length}</div>
        </div>
      </div>

      <div className="multi-admin-layout">
        <div className="multi-admin-list-col">
          <div className="section-header" style={{ marginBottom: '10px' }}>
            <span className="eyebrow">Cuentas Independientes</span>
            <h3 style={{ fontSize: '1.25rem' }}>Restaurantes y contraseñas</h3>
            <p>
              Cada restaurante inicia sesión por separado con su contraseña y enlace propio.
              Sus ventas y cálculos son privados, mientras sus platos y menús se muestran a
              todo el público en la web.
            </p>
          </div>

          <div className="multi-restaurant-cards">
            {restaurants.map((rest) => {
              const isDefault = rest.id === DEFAULT_RESTAURANT_ID || Boolean(rest.isDefault);
              const openStatus = getRestaurantOpenStatus({
                weeklySchedule: rest.weeklySchedule
              });
              const isBusy = busyId === rest.id;
              const currentPin = pinsByRestaurant[rest.id] ?? '••••';
              const showPin = Boolean(visiblePinIds[rest.id]);
              const isEditingThisPin = editingPinId === rest.id;

              const storefrontUrl =
                typeof window !== 'undefined'
                  ? buildRestaurantShareUrl(window.location.href, rest.slug || rest.id)
                  : `?r=${rest.slug || rest.id}`;
              const adminLoginUrl =
                typeof window !== 'undefined'
                  ? buildRestaurantAdminLoginUrl(window.location.href, rest.slug || rest.id)
                  : `?r=${rest.slug || rest.id}&admin=1`;

              return (
                <article
                  key={rest.id}
                  className={`multi-restaurant-card ${!rest.active ? 'is-paused' : ''}`}
                >
                  <div className="multi-restaurant-card-head">
                    <div className="multi-restaurant-brand">
                      <div
                        className={`restaurant-directory-logo ${rest.logo ? 'has-logo' : ''}`}
                      >
                        {rest.logo ? (
                          <img src={rest.logo} alt={rest.name} />
                        ) : (
                          <span>{rest.name.slice(0, 1).toUpperCase() || 'R'}</span>
                        )}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div className="multi-restaurant-title-row">
                          <strong>{rest.name}</strong>
                          {isDefault && (
                            <span className="multi-pill is-default">Principal</span>
                          )}
                          {!rest.active && (
                            <span className="multi-pill is-inactive">Oculto</span>
                          )}
                        </div>
                        <small className="multi-restaurant-meta-line">
                          {rest.cuisineType} · Tienda: <code>?r={rest.slug}</code>
                        </small>
                      </div>
                    </div>

                    <span
                      className={`open-status-badge ${
                        openStatus.isOpen ? 'is-open' : 'is-closed'
                      }`}
                    >
                      <span className="open-status-dot" aria-hidden="true" />
                      <span>{openStatus.badgeLabel}</span>
                    </span>
                  </div>

                  <div className="multi-restaurant-details">
                    <span>
                      <MapPin size={13} />
                      {rest.address || 'Sin dirección'}
                    </span>
                    <span>
                      Domicilio: {formatMoney(rest.deliveryCost, rest.currency)}
                    </span>
                  </div>

                  <div className="multi-credential-box">
                    <div className="multi-credential-row">
                      <span className="multi-credential-label">
                        <KeyRound size={14} />
                        Contraseña de acceso:
                      </span>

                      {isEditingThisPin ? (
                        <div className="multi-credential-edit">
                          <input
                            type="text"
                            value={editingPinValue}
                            onChange={(e) => setEditingPinValue(e.target.value)}
                            placeholder="Mín. 4 caracteres"
                            aria-label={`Nueva contraseña para ${rest.name}`}
                          />
                          <button
                            type="button"
                            className="btn btn-emerald btn-sm"
                            disabled={isBusy}
                            onClick={() => void handleSavePin(rest)}
                          >
                            <Save size={13} />
                            Guardar
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                              setEditingPinId(null);
                              setEditingPinValue('');
                            }}
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <div className="multi-credential-display">
                          <code className="multi-pin-code">
                            {showPin ? currentPin : '••••••'}
                          </code>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() =>
                              setVisiblePinIds((prev) => ({
                                ...prev,
                                [rest.id]: !prev[rest.id]
                              }))
                            }
                            aria-label={showPin ? 'Ocultar contraseña' : 'Ver contraseña'}
                          >
                            {showPin ? <EyeOff size={14} /> : <Eye size={14} />}
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() =>
                              void handleCopyText(
                                `Restaurante: ${rest.name}\nAcceso Admin: ${adminLoginUrl}\nContraseña: ${currentPin}`,
                                `Credenciales de "${rest.name}" copiadas`
                              )
                            }
                          >
                            <Copy size={13} />
                            Copiar acceso
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                              setEditingPinId(rest.id);
                              setEditingPinValue(
                                currentPin === '••••' ? '' : currentPin
                              );
                            }}
                          >
                            Cambiar clave
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {editingLogoId === rest.id && (
                    <div className="multi-logo-editor">
                      <ImageUploadField
                        label={`Logotipo de ${rest.name}`}
                        inputId={`edit-rest-logo-${rest.id}`}
                        value={editingLogoValue}
                        onChange={setEditingLogoValue}
                        previewShape="circle"
                        preserveTransparency
                        isLogo
                        maxDimension={512}
                        fallbackText={rest.name.slice(0, 1).toUpperCase() || 'R'}
                      />
                      <div className="multi-logo-editor-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            setEditingLogoId(null);
                            setEditingLogoValue('');
                          }}
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          className="btn btn-emerald btn-sm"
                          disabled={isBusy}
                          onClick={() => void handleSaveLogo(rest)}
                        >
                          <Save size={13} />
                          Guardar logo
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="multi-restaurant-actions">
                    {onManageRestaurant && (
                      <button
                        type="button"
                        className="btn btn-emerald btn-sm"
                        onClick={() => onManageRestaurant(rest.id)}
                      >
                        <Store size={14} />
                        <span>Gestionar panel</span>
                      </button>
                    )}

                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        if (editingLogoId === rest.id) {
                          setEditingLogoId(null);
                          setEditingLogoValue('');
                        } else {
                          setEditingLogoId(rest.id);
                          setEditingLogoValue(rest.logo || '');
                        }
                      }}
                    >
                      <ImagePlus size={14} />
                      <span>{rest.logo ? 'Cambiar logo' : 'Subir logo'}</span>
                    </button>

                    <button
                      type="button"
                      className="btn btn-gold btn-sm"
                      onClick={() => onPreviewStorefront(rest.id)}
                    >
                      <ExternalLink size={14} />
                      <span>Ver vitrina pública</span>
                    </button>

                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() =>
                        void handleCopyText(
                          storefrontUrl,
                          `Enlace público de "${rest.name}" copiado`
                        )
                      }
                    >
                      <Link2 size={14} />
                      <span>URL tienda</span>
                    </button>

                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() =>
                        void handleCopyText(
                          adminLoginUrl,
                          `Enlace de ingreso admin de "${rest.name}" copiado`
                        )
                      }
                    >
                      <KeyRound size={14} />
                      <span>URL admin</span>
                    </button>

                    {!isDefault && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyId(rest.id);
                          try {
                            await toggleRestaurantActive(rest.id, !rest.active);
                            onNotify(
                              rest.active
                                ? `"${rest.name}" ocultado de la web pública`
                                : `"${rest.name}" publicado en la web`
                            );
                          } finally {
                            setBusyId(null);
                          }
                        }}
                      >
                        {rest.active ? (
                          <>
                            <PauseCircle size={14} />
                            <span>Ocultar</span>
                          </>
                        ) : (
                          <>
                            <PlayCircle size={14} />
                            <span>Publicar</span>
                          </>
                        )}
                      </button>
                    )}

                    {!isDefault &&
                      (confirmDeleteId === rest.id ? (
                        <div style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
                          <button
                            type="button"
                            className="btn btn-danger-soft btn-sm"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyId(rest.id);
                              try {
                                await deleteRestaurantProfile(rest.id);
                                setConfirmDeleteId(null);
                                onNotify(`Restaurante "${rest.name}" eliminado`);
                              } finally {
                                setBusyId(null);
                              }
                            }}
                          >
                            Confirmar eliminar
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-danger-soft btn-sm"
                          onClick={() => setConfirmDeleteId(rest.id)}
                        >
                          <Trash2 size={14} />
                          <span>Eliminar</span>
                        </button>
                      ))}
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        <div className="modal-card multi-create-card" style={{ maxWidth: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <Store size={19} color="#ea580c" />
            <h3 style={{ margin: 0 }}>Crear cuenta de restaurante</h3>
          </div>

          <form className="form-grid" onSubmit={handleCreate}>
            <div className="field">
              <label htmlFor="new-rest-name">Nombre del restaurante *</label>
              <input
                id="new-rest-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Cevichería Costa Brava"
                required
              />
              <small style={{ fontSize: '0.74rem', color: '#6d5c50' }}>
                Enlace público: <code>?r={previewSlug}</code>
              </small>
            </div>

            <div className="field">
              <label htmlFor="new-rest-pin">
                Contraseña exclusiva del administrador *
              </label>
              <input
                id="new-rest-pin"
                type="text"
                value={adminPin}
                onChange={(e) => setAdminPin(e.target.value)}
                placeholder="Ej. 7845 (mín. 4 caracteres)"
                required
              />
              <small style={{ fontSize: '0.74rem', color: '#6d5c50' }}>
                Con esta contraseña el restaurante entra solo a su propio panel e ingresos.
              </small>
            </div>

            <div className="field">
              <label htmlFor="new-rest-cuisine">Especialidad / Tipo de cocina</label>
              <input
                id="new-rest-cuisine"
                value={cuisineType}
                onChange={(e) => setCuisineType(e.target.value)}
                placeholder="Ej. Mariscos, Parrilla, Italiana, Hamburguesas..."
              />
            </div>

            <div className="field">
              <label htmlFor="new-rest-tagline">Eslogan</label>
              <input
                id="new-rest-tagline"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Ej. Frescura del mar en cada plato"
              />
            </div>

            <div className="field">
              <label htmlFor="new-rest-address">Dirección</label>
              <input
                id="new-rest-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Calle 00 #00-00, Barrio"
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div className="field">
                <label htmlFor="new-rest-phone">Teléfono</label>
                <input
                  id="new-rest-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+57 601 555 0100"
                />
              </div>
              <div className="field">
                <label htmlFor="new-rest-whatsapp">WhatsApp</label>
                <input
                  id="new-rest-whatsapp"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="+573005199637"
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
              <div className="field">
                <label htmlFor="new-rest-delivery">Domicilio</label>
                <input
                  id="new-rest-delivery"
                  type="number"
                  min={0}
                  value={deliveryCost}
                  onChange={(e) => setDeliveryCost(Number(e.target.value) || 0)}
                />
              </div>
              <div className="field">
                <label htmlFor="new-rest-currency">Moneda</label>
                <input
                  id="new-rest-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="new-rest-tables">Mesas</label>
                <input
                  id="new-rest-tables"
                  type="number"
                  min={0}
                  max={200}
                  value={tableCount}
                  onChange={(e) => setTableCount(Number(e.target.value) || 0)}
                />
              </div>
            </div>

            <ImageUploadField
              label="Logo del restaurante (opcional)"
              inputId="new-rest-logo"
              value={logo}
              onChange={setLogo}
              previewShape="circle"
              preserveTransparency
              isLogo
              maxDimension={512}
              fallbackText={name.slice(0, 1).toUpperCase() || 'R'}
              uploadLabel="Subir logotipo del dispositivo"
            />

            <ImageUploadField
              label="Foto de portada"
              inputId="new-rest-cover"
              value={coverImage}
              onChange={setCoverImage}
            />

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '0.84rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <input
                type="checkbox"
                checked={includeStarterCatalog}
                onChange={(e) => setIncludeStarterCatalog(e.target.checked)}
              />
              <span>Incluir categorías y platos de ejemplo para empezar rápido</span>
            </label>

            <button
              type="submit"
              className="btn btn-gold"
              disabled={creating}
              style={{ width: '100%' }}
            >
              <Plus size={16} />
              <span>
                {creating ? 'Creando cuenta...' : 'Crear restaurante y contraseña'}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

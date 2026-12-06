import {
  Building2,
  Check,
  Copy,
  ExternalLink,
  MapPin,
  PauseCircle,
  PlayCircle,
  Plus,
  Store,
  Trash2
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import {
  createRestaurantProfile,
  deleteRestaurantProfile,
  toggleRestaurantActive
} from '../services/firestoreService';
import type { RestaurantProfile } from '../types/models';
import {
  buildRestaurantShareUrl,
  DEFAULT_RESTAURANT_ID,
  slugifyRestaurantName
} from '../utils/multiRestaurant';
import { getRestaurantOpenStatus } from '../utils/restaurantSchedule';
import { formatMoney } from '../utils/whatsapp';
import { ImageUploadField } from './ImageUploadField';

interface AdminRestaurantsPanelProps {
  restaurants: RestaurantProfile[];
  activeRestaurantId: string;
  onSelectRestaurant: (restaurantId: string) => void;
  onPreviewStorefront: (restaurantId: string) => void;
  onNotify: (msg: string) => void;
}

export function AdminRestaurantsPanel({
  restaurants,
  activeRestaurantId,
  onSelectRestaurant,
  onPreviewStorefront,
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
  const [adminPin, setAdminPin] = useState('2398');
  const [logo, setLogo] = useState('');
  const [coverImage, setCoverImage] = useState('./gallery/salon-principal.jpg');
  const [includeStarterCatalog, setIncludeStarterCatalog] = useState(true);
  const [creating, setCreating] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const activeCount = useMemo(
    () => restaurants.filter((r) => r.active).length,
    [restaurants]
  );

  const previewSlug = useMemo(() => {
    const clean = slugifyRestaurantName(name || 'mi-restaurante');
    return clean;
  }, [name]);

  const handleCopyShareLink = async (restaurant: RestaurantProfile) => {
    const shareUrl =
      typeof window !== 'undefined'
        ? buildRestaurantShareUrl(window.location.href, restaurant.slug || restaurant.id)
        : `?r=${restaurant.slug || restaurant.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      onNotify(`Enlace directo de "${restaurant.name}" copiado`);
    } catch {
      onNotify(`Enlace: ${shareUrl}`);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      onNotify('Ingresa el nombre del nuevo restaurante');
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
          adminPin,
          logo,
          coverImage,
          includeStarterCatalog
        },
        restaurants
      );
      setName('');
      setTagline('');
      setAddress('');
      setPhone('');
      setLogo('');
      onSelectRestaurant(created.id);
      onNotify(`Restaurante "${created.name}" creado y seleccionado`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'No se pudo crear el restaurante'
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="multi-admin-grid" data-testid="admin-restaurants-panel">
      <div className="stats-grid">
        <div className="stat-card">
          <span style={{ fontSize: '0.78rem', color: '#6d5c50' }}>
            Total de restaurantes
          </span>
          <div className="stat-value">{restaurants.length}</div>
        </div>
        <div className="stat-card">
          <span style={{ fontSize: '0.78rem', color: '#6d5c50' }}>
            Publicados en vitrina
          </span>
          <div className="stat-value">{activeCount}</div>
        </div>
        <div className="stat-card">
          <span style={{ fontSize: '0.78rem', color: '#6d5c50' }}>
            Editando actualmente
          </span>
          <div className="stat-value" style={{ fontSize: '1.05rem', marginTop: '4px' }}>
            {restaurants.find((r) => r.id === activeRestaurantId)?.name ?? 'Principal'}
          </div>
        </div>
      </div>

      <div className="multi-admin-layout">
        <div className="multi-admin-list-col">
          <div className="section-header" style={{ marginBottom: '10px' }}>
            <span className="eyebrow">Directorio Multi-Restaurante</span>
            <h3 style={{ fontSize: '1.25rem' }}>Restaurantes registrados</h3>
            <p>
              Cambia de restaurante para editar su carta, mesas, horarios y pedidos de forma
              independiente, o comparte su enlace directo.
            </p>
          </div>

          <div className="multi-restaurant-cards">
            {restaurants.map((rest) => {
              const isCurrent = rest.id === activeRestaurantId;
              const isDefault = rest.id === DEFAULT_RESTAURANT_ID || Boolean(rest.isDefault);
              const openStatus = getRestaurantOpenStatus({
                weeklySchedule: rest.weeklySchedule
              });
              const isBusy = busyId === rest.id;

              return (
                <article
                  key={rest.id}
                  className={`multi-restaurant-card ${isCurrent ? 'is-current' : ''} ${
                    !rest.active ? 'is-paused' : ''
                  }`}
                >
                  <div className="multi-restaurant-card-head">
                    <div className="multi-restaurant-brand">
                      <div className="restaurant-directory-logo">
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
                          {isCurrent && (
                            <span className="multi-pill is-editing">Editando</span>
                          )}
                          {!rest.active && (
                            <span className="multi-pill is-inactive">Oculto</span>
                          )}
                        </div>
                        <small className="multi-restaurant-meta-line">
                          {rest.cuisineType} · Enlace: <code>?r={rest.slug}</code>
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

                  <div className="multi-restaurant-actions">
                    <button
                      type="button"
                      className={`btn btn-sm ${isCurrent ? 'btn-emerald' : 'btn-gold'}`}
                      onClick={() => {
                        onSelectRestaurant(rest.id);
                        onNotify(`Ahora estás administrando "${rest.name}"`);
                      }}
                    >
                      {isCurrent ? (
                        <>
                          <Check size={14} />
                          <span>Seleccionado</span>
                        </>
                      ) : (
                        <>
                          <Building2 size={14} />
                          <span>Administrar</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onPreviewStorefront(rest.id)}
                    >
                      <ExternalLink size={14} />
                      <span>Ver tienda</span>
                    </button>

                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => void handleCopyShareLink(rest)}
                    >
                      <Copy size={14} />
                      <span>Copiar URL</span>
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
                                ? `"${rest.name}" pausado para clientes`
                                : `"${rest.name}" visible nuevamente`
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
                                if (activeRestaurantId === rest.id) {
                                  onSelectRestaurant(DEFAULT_RESTAURANT_ID);
                                }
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
            <h3 style={{ margin: 0 }}>Agregar nuevo restaurante</h3>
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
                Enlace web: <code>?r={previewSlug}</code>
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

            <div className="field">
              <label htmlFor="new-rest-pin">PIN administrativo</label>
              <input
                id="new-rest-pin"
                type="password"
                value={adminPin}
                onChange={(e) => setAdminPin(e.target.value)}
                placeholder="2398"
              />
            </div>

            <ImageUploadField
              label="Logo del restaurante (opcional)"
              inputId="new-rest-logo"
              value={logo}
              onChange={setLogo}
              previewShape="circle"
              preserveTransparency
              maxDimension={512}
              fallbackText={name.slice(0, 1).toUpperCase() || 'R'}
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
              <span>{creating ? 'Creando restaurante...' : 'Crear restaurante en la plataforma'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

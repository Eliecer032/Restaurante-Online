import {
  Building2,
  Check,
  MapPin,
  Search,
  Sparkles,
  Store,
  Truck,
  X
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { RestaurantProfile } from '../types/models';
import { filterRestaurants } from '../utils/multiRestaurant';
import { getRestaurantOpenStatus } from '../utils/restaurantSchedule';
import { formatMoney } from '../utils/whatsapp';

interface RestaurantSwitcherStripProps {
  restaurants: RestaurantProfile[];
  activeRestaurantId: string;
  onSelectRestaurant: (restaurantId: string) => void;
  onOpenDirectory: () => void;
  onJumpToAllRestaurants?: () => void;
}

export function RestaurantSwitcherStrip({
  restaurants,
  activeRestaurantId,
  onSelectRestaurant,
  onOpenDirectory,
  onJumpToAllRestaurants
}: RestaurantSwitcherStripProps) {
  const activeList = useMemo(
    () => restaurants.filter((r) => r.active),
    [restaurants]
  );

  if (activeList.length <= 1) return null;

  return (
    <section
      className="restaurant-strip-bar"
      aria-label="Cambiar restaurante disponible en la plataforma"
      data-testid="restaurant-switcher-strip"
    >
      <div className="container restaurant-strip-inner">
        <div className="restaurant-strip-heading">
          <Store size={15} />
          <span>Espacio propio ({activeList.length}):</span>
        </div>

        <div className="restaurant-strip-pills" role="tablist" aria-label="Seleccionar restaurante">
          {activeList.map((rest) => {
            const isSelected = rest.id === activeRestaurantId;
            const openStatus = getRestaurantOpenStatus({
              weeklySchedule: rest.weeklySchedule
            });

            return (
              <button
                key={rest.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`restaurant-strip-pill ${isSelected ? 'is-active' : ''}`}
                onClick={() => onSelectRestaurant(rest.id)}
              >
                <span
                  className={`restaurant-strip-avatar ${rest.logo ? 'has-logo' : ''}`}
                  aria-hidden="true"
                >
                  {rest.logo ? (
                    <img src={rest.logo} alt="" />
                  ) : (
                    rest.name.slice(0, 1).toUpperCase() || 'R'
                  )}
                </span>
                <span className="restaurant-strip-pill-text">
                  <strong>{rest.name}</strong>
                  <small>{rest.cuisineType}</small>
                </span>
                <span
                  className={`restaurant-strip-status-dot ${
                    openStatus.isOpen ? 'is-open' : 'is-closed'
                  }`}
                  title={openStatus.badgeLabel}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          {onJumpToAllRestaurants && (
            <button
              type="button"
              className="btn btn-gold btn-sm restaurant-strip-all-btn"
              onClick={onJumpToAllRestaurants}
            >
              <Sparkles size={14} />
              <span>Todos unidos</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm restaurant-strip-all-btn"
            onClick={onOpenDirectory}
          >
            <Building2 size={14} />
            <span>Directorio</span>
          </button>
        </div>
      </div>
    </section>
  );
}

interface RestaurantDirectoryModalProps {
  open: boolean;
  restaurants: RestaurantProfile[];
  activeRestaurantId: string;
  onClose: () => void;
  onSelectRestaurant: (restaurantId: string) => void;
  onOpenAdminRestaurants?: () => void;
}

export function RestaurantDirectoryModal({
  open,
  restaurants,
  activeRestaurantId,
  onClose,
  onSelectRestaurant,
  onOpenAdminRestaurants
}: RestaurantDirectoryModalProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () => filterRestaurants(restaurants, query, false),
    [restaurants, query]
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Directorio de restaurantes"
    >
      <div
        className="modal-card restaurant-directory-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="restaurant-directory-icon">
              <Store size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0 }}>Elige un restaurante</h3>
              <span style={{ fontSize: '0.78rem', color: '#6d5c50' }}>
                Cada local tiene su propia carta, horarios, mesas y carrito independiente
              </span>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar directorio">
            <X size={20} />
          </button>
        </div>

        <div className="restaurant-directory-toolbar">
          <div className="search-box" style={{ maxWidth: '100%' }}>
            <Search size={16} className="search-icon" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nombre, cocina o dirección..."
              aria-label="Buscar restaurante"
            />
            {query && (
              <button
                type="button"
                className="search-clear"
                onClick={() => setQuery('')}
                aria-label="Limpiar búsqueda"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-orders-card" style={{ marginTop: '8px' }}>
            <Store size={28} color="#ea580c" />
            <p style={{ margin: 0, fontWeight: 600 }}>No encontramos restaurantes</p>
            <span style={{ fontSize: '0.84rem', color: '#6d5c50' }}>
              Prueba con otro nombre o especialidad gastronómica.
            </span>
            {query && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQuery('')}>
                Mostrar todos
              </button>
            )}
          </div>
        ) : (
          <div className="restaurant-directory-grid">
            {filtered.map((rest) => {
              const isSelected = rest.id === activeRestaurantId;
              const openStatus = getRestaurantOpenStatus({
                weeklySchedule: rest.weeklySchedule
              });

              return (
                <article
                  key={rest.id}
                  className={`restaurant-directory-card ${isSelected ? 'is-selected' : ''}`}
                >
                  <div className="restaurant-directory-cover">
                    {rest.coverImage ? (
                      <img src={rest.coverImage} alt={rest.name} loading="lazy" />
                    ) : (
                      <div className="restaurant-directory-cover-fallback">
                        <Store size={28} />
                      </div>
                    )}
                    <div className="restaurant-directory-cover-scrim" aria-hidden="true" />
                    <span className="restaurant-cuisine-badge">
                      <Sparkles size={11} />
                      {rest.cuisineType}
                    </span>
                    <span
                      className={`open-status-badge ${
                        openStatus.isOpen ? 'is-open' : 'is-closed'
                      }`}
                    >
                      <span className="open-status-dot" aria-hidden="true" />
                      <span>{openStatus.badgeLabel}</span>
                    </span>
                  </div>

                  <div className="restaurant-directory-body">
                    <div className="restaurant-directory-title-row">
                      <div className={`restaurant-directory-logo ${rest.logo ? 'has-logo' : ''}`}>
                        {rest.logo ? (
                          <img src={rest.logo} alt={rest.name} />
                        ) : (
                          <span>{rest.name.slice(0, 1).toUpperCase() || 'R'}</span>
                        )}
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <h4>{rest.name}</h4>
                        <p className="restaurant-directory-tagline">{rest.tagline}</p>
                      </div>
                    </div>

                    <div className="restaurant-directory-meta">
                      <span>
                        <MapPin size={13} />
                        {rest.address}
                      </span>
                      <span>
                        <Truck size={13} />
                        Domicilio: {formatMoney(rest.deliveryCost, rest.currency)}
                      </span>
                    </div>

                    <div className="restaurant-directory-actions">
                      <button
                        type="button"
                        className={`btn btn-sm ${isSelected ? 'btn-emerald' : 'btn-gold'}`}
                        style={{ width: '100%' }}
                        onClick={() => {
                          onSelectRestaurant(rest.id);
                          onClose();
                        }}
                      >
                        {isSelected ? (
                          <>
                            <Check size={15} />
                            <span>Viendo este restaurante</span>
                          </>
                        ) : (
                          <span>Entrar a la carta</span>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {onOpenAdminRestaurants && (
          <div className="restaurant-directory-footer">
            <span>¿Necesitas crear una nueva cuenta de restaurante o entregar contraseñas?</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                onClose();
                onOpenAdminRestaurants();
              }}
            >
              Acceso Super Admin
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

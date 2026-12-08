import {
  Calendar,
  ExternalLink,
  Layers,
  Plus,
  Search,
  Sparkles,
  Store,
  UtensilsCrossed,
  X
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Product, PublishedCatalogEntry, RestaurantProfile } from '../types/models';
import { filterPublishedCatalogEntries } from '../utils/multiRestaurant';
import { getProductStockStatus } from '../utils/productStock';
import { getRestaurantOpenStatus } from '../utils/restaurantSchedule';
import { formatMoney } from '../utils/whatsapp';

interface PublicPublicationsSectionProps {
  entries: PublishedCatalogEntry[];
  restaurants: RestaurantProfile[];
  activeRestaurantId: string;
  onSelectRestaurantAndMenu: (
    restaurantId: string,
    kind: PublishedCatalogEntry['kind']
  ) => void;
  onAddActiveProductToCart: (product: Product) => void;
}

export function PublicPublicationsSection({
  entries,
  restaurants,
  activeRestaurantId,
  onSelectRestaurantAndMenu,
  onAddActiveProductToCart
}: PublicPublicationsSectionProps) {
  const [restaurantFilterId, setRestaurantFilterId] = useState<string>('all');
  const [kindFilter, setKindFilter] = useState<'all' | 'product' | 'daily_menu'>('all');
  const [query, setQuery] = useState<string>('');

  const activeRestaurants = useMemo(
    () => restaurants.filter((r) => r.active),
    [restaurants]
  );

  const visibleEntries = useMemo(
    () => filterPublishedCatalogEntries(entries, restaurantFilterId, kindFilter, query),
    [entries, restaurantFilterId, kindFilter, query]
  );

  const countByRestaurant = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of entries) {
      counts.set(entry.restaurant.id, (counts.get(entry.restaurant.id) ?? 0) + 1);
    }
    return counts;
  }, [entries]);

  return (
    <section
      id="publicaciones"
      className="section publications-section"
      data-testid="public-publications-section"
    >
      <div className="container">
        <div className="section-header publications-header">
          <div>
            <span className="eyebrow">Espacio Unido · Todos los Restaurantes</span>
            <h2 className="section-title">Todos los Restaurantes y Platos Publicados</h2>
            <p style={{ margin: '6px 0 0', color: '#6d5c50', fontSize: '0.94rem', maxWidth: '680px' }}>
              Aquí ves unidos en un solo lugar todos los platos y menús del día publicados por
              todos los restaurantes de la plataforma, sin perder el espacio independiente de cada
              local.
            </p>
          </div>
          <div className="publications-summary-pill">
            <Layers size={15} />
            <span>
              {entries.length} publicaciones en {activeRestaurants.length}{' '}
              {activeRestaurants.length === 1 ? 'restaurante' : 'restaurantes'}
            </span>
          </div>
        </div>

        {activeRestaurants.length > 0 && (
          <div
            className="publications-restaurants-strip"
            aria-label="Acceso rápido al espacio individual de cada restaurante"
          >
            {activeRestaurants.map((rest) => {
              const isCurrent = rest.id === activeRestaurantId;
              const openStatus = getRestaurantOpenStatus({
                weeklySchedule: rest.weeklySchedule
              });
              const count = countByRestaurant.get(rest.id) ?? 0;

              return (
                <div
                  key={rest.id}
                  className={`publications-rest-card ${isCurrent ? 'is-current' : ''}`}
                >
                  <div className="publications-rest-card-top">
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
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <strong className="publications-rest-card-name">{rest.name}</strong>
                      <small className="publications-rest-card-meta">
                        {rest.cuisineType} · {count} publicados
                      </small>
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

                  <div className="publications-rest-card-actions">
                    <button
                      type="button"
                      className={`btn btn-sm ${
                        restaurantFilterId === rest.id ? 'btn-emerald' : 'btn-ghost'
                      }`}
                      onClick={() =>
                        setRestaurantFilterId((prev) =>
                          prev === rest.id ? 'all' : rest.id
                        )
                      }
                    >
                      {restaurantFilterId === rest.id ? 'Mostrando suyos' : 'Filtrar aquí'}
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${isCurrent ? 'btn-gold' : 'btn-emerald'}`}
                      onClick={() => onSelectRestaurantAndMenu(rest.id, 'product')}
                    >
                      <Store size={13} />
                      <span>{isCurrent ? 'En su espacio' : 'Ir a su espacio'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="publications-toolbar">
          <div className="chips-row" role="tablist" aria-label="Filtrar por restaurante">
            <button
              type="button"
              role="tab"
              aria-selected={restaurantFilterId === 'all'}
              className={`chip ${restaurantFilterId === 'all' ? 'active' : ''}`}
              onClick={() => setRestaurantFilterId('all')}
            >
              Todos ({entries.length})
            </button>
            {activeRestaurants.map((rest) => {
              const count = countByRestaurant.get(rest.id) ?? 0;
              return (
                <button
                  key={rest.id}
                  type="button"
                  role="tab"
                  aria-selected={restaurantFilterId === rest.id}
                  className={`chip ${restaurantFilterId === rest.id ? 'active' : ''}`}
                  onClick={() => setRestaurantFilterId(rest.id)}
                >
                  {rest.name} ({count})
                </button>
              );
            })}
          </div>

          <div className="publications-controls-row">
            <div className="chips-row" role="group" aria-label="Tipo de publicación">
              {(
                [
                  ['all', 'Todo'],
                  ['product', 'Platos'],
                  ['daily_menu', 'Menús del día']
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`chip ${kindFilter === key ? 'active' : ''}`}
                  onClick={() => setKindFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="search-box">
              <Search size={16} className="search-icon" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar plato, menú o restaurante..."
                aria-label="Buscar publicaciones de restaurantes"
              />
              {query && (
                <button
                  type="button"
                  className="search-clear"
                  onClick={() => setQuery('')}
                  aria-label="Limpiar búsqueda de publicaciones"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </div>
        </div>

        {visibleEntries.length === 0 ? (
          <div className="empty-orders-card" style={{ marginTop: '14px' }}>
            <UtensilsCrossed size={28} color="#ea580c" />
            <strong>No hay publicaciones que coincidan con tu filtro</strong>
            <span style={{ fontSize: '0.84rem', color: '#6d5c50' }}>
              Prueba limpiando la búsqueda o eligiendo otro restaurante.
            </span>
            {(restaurantFilterId !== 'all' || kindFilter !== 'all' || query) && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setRestaurantFilterId('all');
                  setKindFilter('all');
                  setQuery('');
                }}
              >
                Ver todas las publicaciones
              </button>
            )}
          </div>
        ) : (
          <div className="publications-grid">
            {visibleEntries.map((entry) => {
              const isCurrentStore = entry.restaurant.id === activeRestaurantId;
              const openStatus = getRestaurantOpenStatus({
                weeklySchedule: entry.restaurant.weeklySchedule
              });
              const productStockStatus =
                entry.kind === 'product' && entry.product
                  ? getProductStockStatus(entry.product)
                  : 'available';
              const isOutOfStock = productStockStatus === 'out';

              return (
                <article key={entry.key} className="publication-card">
                  <div className="publication-media">
                    {entry.image ? (
                      <img
                        src={entry.image}
                        alt={`${entry.title} - ${entry.restaurant.name}`}
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className="dish-placeholder">
                        <UtensilsCrossed size={26} />
                      </div>
                    )}

                    <div className="publication-badges-top">
                      <span
                        className={`publication-kind-pill ${
                          entry.kind === 'daily_menu' ? 'is-daily' : ''
                        }`}
                      >
                        {entry.kind === 'daily_menu' ? (
                          <>
                            <Calendar size={11} />
                            <span>Menú del día</span>
                          </>
                        ) : entry.featured ? (
                          <>
                            <Sparkles size={11} />
                            <span>Destacado</span>
                          </>
                        ) : (
                          <span>Carta</span>
                        )}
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
                  </div>

                  <div className="publication-body">
                    <button
                      type="button"
                      className="publication-rest-chip"
                      onClick={() =>
                        onSelectRestaurantAndMenu(entry.restaurant.id, entry.kind)
                      }
                      title={`Ir al espacio independiente de ${entry.restaurant.name}`}
                    >
                      <span
                        className={`publication-rest-avatar ${
                          entry.restaurant.logo ? 'has-logo' : ''
                        }`}
                        aria-hidden="true"
                      >
                        {entry.restaurant.logo ? (
                          <img src={entry.restaurant.logo} alt="" />
                        ) : (
                          entry.restaurant.name.slice(0, 1).toUpperCase() || 'R'
                        )}
                      </span>
                      <span className="publication-rest-name">{entry.restaurant.name}</span>
                      {isCurrentStore && (
                        <span className="publication-current-tag">Actual</span>
                      )}
                    </button>

                    <h3 className="publication-title">{entry.title}</h3>
                    <p className="publication-subtitle">{entry.subtitle}</p>

                    <div className="publication-footer">
                      <strong className="dish-price">
                        {formatMoney(entry.price, entry.restaurant.currency)}
                      </strong>

                      {isCurrentStore && entry.kind === 'product' && entry.product ? (
                        <button
                          type="button"
                          className="btn btn-emerald btn-sm"
                          disabled={isOutOfStock}
                          onClick={() => onAddActiveProductToCart(entry.product!)}
                        >
                          <Plus size={14} />
                          <span>{isOutOfStock ? 'Agotado' : 'Agregar al pedido'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={`btn btn-sm ${isCurrentStore ? 'btn-gold' : 'btn-ghost'}`}
                          onClick={() =>
                            onSelectRestaurantAndMenu(entry.restaurant.id, entry.kind)
                          }
                        >
                          <ExternalLink size={14} />
                          <span>
                            {isCurrentStore
                              ? 'Ver menú del día'
                              : `Ir a ${entry.restaurant.name}`}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

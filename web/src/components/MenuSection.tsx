import {
  AlertTriangle,
  Cloud,
  CloudOff,
  Plus,
  RefreshCw,
  Search,
  Star,
  Utensils,
  X
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Category, FirestoreSyncState, Product } from '../types/models';
import { getProductStockStatus, normalizeStock } from '../utils/productStock';
import { formatMoney } from '../utils/whatsapp';
import { DishCarousel } from './DishCarousel';

interface MenuSectionProps {
  restaurantName?: string;
  products: Product[];
  categories: Category[];
  currency: string;
  syncState: FirestoreSyncState;
  onRefresh: () => void;
  onAddToCart: (product: Product, quantity?: number) => void;
}

export function MenuSection({
  restaurantName,
  products,
  categories,
  currency,
  syncState,
  onRefresh,
  onAddToCart
}: MenuSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [detailDish, setDetailDish] = useState<Product | null>(null);
  const [detailQty, setDetailQty] = useState(1);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!detailDish) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDetailDish(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailDish]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) {
      map.set(c.id, c.name);
    }
    return map;
  }, [categories]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products
      .filter((p) => p.active)
      .filter((p) => selectedCategory === 'all' || p.categoryId === selectedCategory)
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.ingredients.toLowerCase().includes(q)
        );
      });
  }, [products, selectedCategory, searchQuery]);

  return (
    <section id="menu" className="section">
      <div className="container">
        <div className={`sync-banner ${syncState.errorMessage ? 'error' : ''}`}>
          <div className="sync-info">
            {syncState.errorMessage ? (
              <CloudOff size={18} />
            ) : (
              <Cloud size={18} color="#ea580c" />
            )}
            <span>
              {syncState.isLoading
                ? 'Sincronizando carta con Firestore...'
                : syncState.errorMessage
                  ? 'Modo local (caché del navegador)'
                  : syncState.isSyncedFromCloud
                    ? `Menú en vivo desde Firestore · ${filteredProducts.length} platos`
                    : `Carta cargada · ${filteredProducts.length} platos disponibles`}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onRefresh}
            aria-label="Actualizar carta"
          >
            <RefreshCw size={15} />
            <span>Actualizar</span>
          </button>
        </div>

        <DishCarousel
          products={products}
          categories={categories}
          currency={currency}
          isLoading={syncState.isLoading}
          isSyncedFromCloud={syncState.isSyncedFromCloud}
          onAddToCart={onAddToCart}
          onSelectDish={(product) => {
            setDetailDish(product);
            setDetailQty(1);
          }}
        />

        <div className="section-header" style={{ marginTop: '24px' }}>
          <span className="eyebrow">
            {restaurantName ? `Espacio independiente · ${restaurantName}` : 'Carta en línea'}
          </span>
          <h2>{restaurantName ? `Platos de ${restaurantName}` : 'Platos del menú'}</h2>
          <p>
            Carta exclusiva de {restaurantName || 'este restaurante'} sin interferencia de otros
            locales, con fotografías, ingredientes y precios actualizados.
          </p>
        </div>

        <div className="menu-toolbar">
          <div className="search-box">
            <Search size={16} className="search-icon" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar un plato o ingrediente..."
              aria-label="Buscar plato"
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Limpiar búsqueda"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="chips-row" role="tablist" aria-label="Categorías del menú">
            <button
              type="button"
              className={`chip ${selectedCategory === 'all' ? 'active' : ''}`}
              onClick={() => setSelectedCategory('all')}
            >
              Todo
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`chip ${selectedCategory === cat.id ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat.id)}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div
            style={{
              background: '#fff',
              border: '1px solid #f2dfd0',
              borderRadius: '16px',
              padding: '32px',
              textAlign: 'center'
            }}
          >
            <Utensils size={34} color="#6d5c50" style={{ margin: '0 auto 10px' }} />
            <h3 style={{ marginBottom: '6px' }}>No encontramos platos con esos criterios</h3>
            <p style={{ color: '#6d5c50', margin: '0 0 14px', fontSize: '0.9rem' }}>
              Prueba limpiando los filtros o seleccionando otra categoría.
            </p>
            {(selectedCategory !== 'all' || searchQuery) && (
              <button
                type="button"
                className="btn btn-emerald"
                onClick={() => {
                  setSelectedCategory('all');
                  setSearchQuery('');
                }}
              >
                Ver toda la carta
              </button>
            )}
          </div>
        ) : (
          <div className="dishes-grid">
            {filteredProducts.map((product) => {
              const stockStatus = getProductStockStatus(product);
              const stockCount = normalizeStock(product.stock);
              const isOut = stockStatus === 'out';
              const isLow = stockStatus === 'low';

              return (
              <article key={product.id} className="dish-card">
                <div
                  className="dish-media"
                  onClick={() => {
                    setDetailDish(product);
                    setDetailQty(1);
                  }}
                >
                  {product.image && !brokenImages[product.image] ? (
                    <img
                      src={product.image}
                      alt={product.name}
                      loading="lazy"
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [product.image]: true }))
                      }
                    />
                  ) : (
                    <div className="dish-placeholder">
                      <Utensils size={30} />
                    </div>
                  )}
                  {product.featured && (
                    <span className="badge-featured">
                      <Star size={11} fill="currentColor" />
                      Destacado
                    </span>
                  )}
                  {isLow && stockCount !== null && (
                    <span className="badge-low-stock" role="status">
                      <AlertTriangle size={11} />
                      {stockCount === 1
                        ? '¡Última unidad!'
                        : `¡Quedan ${stockCount}!`}
                    </span>
                  )}
                  {isOut && (
                    <span className="badge-out-of-stock">Agotado</span>
                  )}
                </div>

                <div className="dish-body">
                  <div>
                    {categoryMap.get(product.categoryId) && (
                      <div className="dish-category">
                        {categoryMap.get(product.categoryId)}
                      </div>
                    )}
                    <h3
                      className="dish-title"
                      onClick={() => {
                        setDetailDish(product);
                        setDetailQty(1);
                      }}
                    >
                      {product.name}
                    </h3>
                    <p className="dish-desc">{product.description}</p>
                    {isLow && stockCount !== null && (
                      <div className="low-stock-alert-inline" role="status">
                        <AlertTriangle size={13} />
                        <span>
                          Bajo inventario ·{' '}
                          {stockCount === 1
                            ? 'Solo queda 1 unidad disponible'
                            : `Solo quedan ${stockCount} unidades`}
                        </span>
                      </div>
                    )}
                    {isOut && (
                      <div className="out-of-stock-alert-inline" role="status">
                        <span>Sin inventario disponible temporalmente</span>
                      </div>
                    )}
                  </div>

                  <div className="dish-footer">
                    <span className="dish-price">
                      {formatMoney(product.price, currency)}
                    </span>
                    <button
                      type="button"
                      className="btn btn-emerald btn-sm"
                      disabled={isOut}
                      onClick={() => onAddToCart(product, 1)}
                    >
                      <Plus size={15} />
                      <span>{isOut ? 'Agotado' : 'Agregar'}</span>
                    </button>
                  </div>
                </div>
              </article>
              );
            })}
          </div>
        )}
      </div>

      {detailDish && (
        <div className="backdrop" onClick={() => setDetailDish(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{detailDish.name}</h3>
              <button
                type="button"
                onClick={() => setDetailDish(null)}
                aria-label="Cerrar detalle"
              >
                <X size={20} />
              </button>
            </div>

            {detailDish.image && !brokenImages[detailDish.image] && (
              <img
                src={detailDish.image}
                alt={detailDish.name}
                onError={() =>
                  setBrokenImages((prev) => ({ ...prev, [detailDish.image]: true }))
                }
                style={{
                  width: '100%',
                  height: '220px',
                  objectFit: 'cover',
                  borderRadius: '14px',
                  marginBottom: '14px'
                }}
              />
            )}

            <p style={{ margin: '0 0 10px' }}>{detailDish.description}</p>
            {detailDish.ingredients && (
              <p style={{ color: '#6d5c50', fontSize: '0.86rem', margin: '0 0 16px' }}>
                <strong>Ingredientes:</strong> {detailDish.ingredients}
              </p>
            )}

            {(() => {
              const detailStatus = getProductStockStatus(detailDish);
              const detailStock = normalizeStock(detailDish.stock);
              const maxQty = detailStock !== null ? Math.max(1, detailStock) : 99;
              const isOut = detailStatus === 'out';
              const isLow = detailStatus === 'low';

              return (
                <>
                  {isLow && detailStock !== null && (
                    <div
                      className="low-stock-alert-inline"
                      style={{ marginBottom: '14px' }}
                      role="status"
                    >
                      <AlertTriangle size={14} />
                      <span>
                        Alerta de bajo inventario: quedan {detailStock}{' '}
                        {detailStock === 1 ? 'unidad' : 'unidades'} disponibles.
                      </span>
                    </div>
                  )}
                  {isOut && (
                    <div
                      className="out-of-stock-alert-inline"
                      style={{ marginBottom: '14px' }}
                      role="status"
                    >
                      <span>Este plato está temporalmente agotado.</span>
                    </div>
                  )}

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      flexWrap: 'wrap'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={isOut || detailQty <= 1}
                        onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                      >
                        -
                      </button>
                      <strong>{detailQty}</strong>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={isOut || detailQty >= maxQty}
                        onClick={() => setDetailQty((q) => Math.min(maxQty, q + 1))}
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      className="btn btn-gold"
                      disabled={isOut}
                      onClick={() => {
                        onAddToCart(detailDish, detailQty);
                        setDetailDish(null);
                      }}
                    >
                      {isOut
                        ? 'Agotado'
                        : `Agregar · ${formatMoney(detailDish.price * detailQty, currency)}`}
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </section>
  );
}

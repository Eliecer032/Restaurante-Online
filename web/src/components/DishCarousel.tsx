import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Plus,
  Sparkles,
  Star,
  Utensils
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Category, Product } from '../types/models';
import {
  computeCarouselCard3DTransform,
  getRelativeCarouselOffset,
  prioritizeCarouselDishes,
  wrapCarouselIndex
} from '../utils/dishCarousel';
import { getProductStockStatus, normalizeStock } from '../utils/productStock';
import { formatMoney } from '../utils/whatsapp';

interface DishCarouselProps {
  products: Product[];
  categories: Category[];
  currency: string;
  isLoading?: boolean;
  isSyncedFromCloud?: boolean;
  onAddToCart: (product: Product, quantity?: number) => void;
  onSelectDish: (product: Product) => void;
}

const AUTO_ADVANCE_MS = 3400;

export function DishCarousel({
  products,
  categories,
  currency,
  isLoading = false,
  isSyncedFromCloud = false,
  onAddToCart,
  onSelectDish
}: DishCarouselProps) {
  const dishes = useMemo(() => prioritizeCarouselDishes(products), [products]);
  const categoryMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, c.name);
    return map;
  }, [categories]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [isPausedByHover, setIsPausedByHover] = useState(false);
  const pointerStartXRef = useRef<number | null>(null);

  const safeIndex = dishes.length > 0 ? wrapCarouselIndex(activeIndex, dishes.length) : 0;

  useEffect(() => {
    if (dishes.length === 0) return;
    if (activeIndex >= dishes.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, dishes.length]);

  const goNext = useCallback(() => {
    if (dishes.length <= 1) return;
    setActiveIndex((prev) => wrapCarouselIndex(prev + 1, dishes.length));
  }, [dishes.length]);

  const goPrev = useCallback(() => {
    if (dishes.length <= 1) return;
    setActiveIndex((prev) => wrapCarouselIndex(prev - 1, dishes.length));
  }, [dishes.length]);

  useEffect(() => {
    if (!isAutoPlaying || isPausedByHover || dishes.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => wrapCarouselIndex(prev + 1, dishes.length));
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [isAutoPlaying, isPausedByHover, dishes.length]);

  if (dishes.length === 0) {
    if (!isLoading) return null;
    return (
      <div className="dish-carousel-wrapper" data-testid="dish-carousel-loading">
        <div className="dish-carousel-header">
          <div className="dish-carousel-heading">
            <span className="dish-carousel-eyebrow">
              <Sparkles size={13} />
              Carrusel 3D · Firestore
            </span>
            <h3>Platos principales de hoy</h3>
          </div>
        </div>
        <div className="dish-carousel-loading-box">
          Cargando fotografías de platos desde Firestore...
        </div>
      </div>
    );
  }

  return (
    <div
      className="dish-carousel-wrapper"
      data-testid="dish-carousel-section"
      onMouseEnter={() => setIsPausedByHover(true)}
      onMouseLeave={() => setIsPausedByHover(false)}
      onFocusCapture={() => setIsPausedByHover(true)}
      onBlurCapture={() => setIsPausedByHover(false)}
    >
      <div className="dish-carousel-header">
        <div className="dish-carousel-heading">
          <span className="dish-carousel-eyebrow">
            <Sparkles size={13} />
            {isSyncedFromCloud ? 'Carrusel 3D · Imágenes de Firestore' : 'Carrusel 3D · Vitrina'}
          </span>
          <h3>Platos principales de hoy</h3>
        </div>

        <div className="dish-carousel-controls">
          <button
            type="button"
            className="dish-carousel-toggle-btn"
            onClick={() => setIsAutoPlaying((prev) => !prev)}
            aria-pressed={isAutoPlaying}
            aria-label={isAutoPlaying ? 'Pausar carrusel automático' : 'Reanudar carrusel automático'}
          >
            {isAutoPlaying ? <Pause size={13} /> : <Play size={13} />}
            <span>{isAutoPlaying ? 'Auto' : 'Pausado'}</span>
          </button>
          <span className="dish-carousel-counter" aria-live="polite">
            {safeIndex + 1} / {dishes.length}
          </span>
          <div className="dish-carousel-arrows">
            <button
              type="button"
              className="dish-carousel-arrow-btn"
              onClick={goPrev}
              disabled={dishes.length <= 1}
              aria-label="Plato anterior"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              className="dish-carousel-arrow-btn"
              onClick={goNext}
              disabled={dishes.length <= 1}
              aria-label="Siguiente plato"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>

      <div
        className="dish-carousel-stage"
        role="region"
        aria-roledescription="carrusel"
        aria-label="Carrusel 3D de platos principales"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            goNext();
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            goPrev();
          }
        }}
        onPointerDown={(e) => {
          pointerStartXRef.current = e.clientX;
        }}
        onPointerUp={(e) => {
          if (pointerStartXRef.current === null) return;
          const delta = e.clientX - pointerStartXRef.current;
          pointerStartXRef.current = null;
          if (Math.abs(delta) > 40) {
            if (delta < 0) goNext();
            else goPrev();
          }
        }}
      >
        {dishes.map((product, index) => {
          const offset = getRelativeCarouselOffset(index, safeIndex, dishes.length);
          const transform3D = computeCarouselCard3DTransform(offset, dishes.length);
          if (!transform3D.isVisible) return null;

          const isActive = offset === 0;
          const stockStatus = getProductStockStatus(product);
          const stockCount = normalizeStock(product.stock);
          const isOut = stockStatus === 'out';
          const isLow = stockStatus === 'low';
          const catName = categoryMap.get(product.categoryId);

          return (
            <article
              key={product.id}
              className={`dish-carousel-card ${isActive ? 'is-active' : 'is-side'}`}
              style={{
                transform: `translateX(calc(-50% + ${transform3D.translateXPercent}%)) translateZ(${transform3D.translateZPx}px) scale(${transform3D.scale}) rotateY(${transform3D.rotateYDeg}deg)`,
                opacity: transform3D.opacity,
                zIndex: transform3D.zIndex
              }}
              aria-hidden={!isActive}
              onClick={() => {
                if (!isActive) {
                  setActiveIndex(index);
                } else {
                  onSelectDish(product);
                }
              }}
            >
              <div className="dish-carousel-media">
                {product.image ? (
                  <img
                    src={product.image}
                    alt={product.name}
                    className={isActive ? 'is-ken-burns' : ''}
                    loading="lazy"
                  />
                ) : (
                  <div className="dish-placeholder">
                    <Utensils size={34} />
                  </div>
                )}
                <div className="dish-carousel-scrim" aria-hidden="true" />
                {isActive && <div className="dish-carousel-shimmer" aria-hidden="true" />}

                {product.featured && (
                  <span className="badge-featured">
                    <Star size={11} fill="currentColor" />
                    Destacado
                  </span>
                )}

                {isLow && stockCount !== null && (
                  <span className="badge-low-stock" role="status">
                    <AlertTriangle size={11} />
                    {stockCount === 1 ? '¡Última unidad!' : `¡Quedan ${stockCount}!`}
                  </span>
                )}

                {isOut && <span className="badge-out-of-stock">Agotado</span>}

                <span className="dish-carousel-price-pill">
                  {formatMoney(product.price, currency)}
                </span>
              </div>

              <div className="dish-carousel-body">
                {catName && <span className="dish-category">{catName}</span>}
                <h4 className="dish-carousel-title">{product.name}</h4>
                <p className="dish-carousel-desc">{product.description}</p>

                <div className="dish-carousel-footer">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectDish(product);
                    }}
                  >
                    Ver detalle
                  </button>
                  <button
                    type="button"
                    className="btn btn-gold btn-sm"
                    disabled={isOut}
                    onClick={(e) => {
                      e.stopPropagation();
                      onAddToCart(product, 1);
                    }}
                  >
                    <Plus size={14} />
                    <span>{isOut ? 'Agotado' : 'Agregar'}</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {dishes.length > 1 && (
        <div className="dish-carousel-dots" role="tablist" aria-label="Seleccionar plato del carrusel">
          {dishes.map((dish, idx) => (
            <button
              key={dish.id}
              type="button"
              role="tab"
              aria-selected={idx === safeIndex}
              aria-label={`Ver ${dish.name}`}
              className={`dish-carousel-dot ${idx === safeIndex ? 'is-active' : ''}`}
              onClick={() => setActiveIndex(idx)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

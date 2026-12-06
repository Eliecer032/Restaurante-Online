import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Expand,
  Pause,
  Play,
  Plus,
  Sparkles,
  UtensilsCrossed,
  X
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Product, RestaurantSettings } from '../types/models';
import { getProductStockStatus } from '../utils/productStock';
import {
  buildRestaurantGalleryItems,
  filterGalleryItems,
  getProgressiveSlideIndices,
  shouldLoadGalleryImage,
  wrapGalleryIndex,
  type GalleryCategory
} from '../utils/restaurantGallery';
import { formatMoney } from '../utils/whatsapp';

interface RestaurantGallerySectionProps {
  products: Product[];
  settings: RestaurantSettings;
  onAddToCart?: (product: Product, quantity?: number) => void;
}

const AUTO_SLIDE_MS = 4800;

export function RestaurantGallerySection({
  products,
  settings,
  onAddToCart
}: RestaurantGallerySectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const pointerStartXRef = useRef<number | null>(null);

  const [hasEnteredViewport, setHasEnteredViewport] = useState<boolean>(
    () => typeof IntersectionObserver === 'undefined'
  );
  const [category, setCategory] = useState<GalleryCategory>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [isHoverPaused, setIsHoverPaused] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [loadedUrls, setLoadedUrls] = useState<Set<string>>(() => new Set());
  const [erroredUrls, setErroredUrls] = useState<Set<string>>(() => new Set());
  const [hydratedIds, setHydratedIds] = useState<Set<string>>(() => new Set());

  const allItems = useMemo(
    () => buildRestaurantGalleryItems(products, settings),
    [products, settings]
  );

  const platosCount = useMemo(
    () => allItems.filter((item) => item.category === 'plato').length,
    [allItems]
  );
  const ambienteCount = useMemo(
    () => allItems.filter((item) => item.category === 'ambiente').length,
    [allItems]
  );

  const visibleItems = useMemo(
    () => filterGalleryItems(allItems, category),
    [allItems, category]
  );

  const safeIndex =
    visibleItems.length > 0 ? wrapGalleryIndex(activeIndex, visibleItems.length) : 0;
  const activeItem = visibleItems[safeIndex] ?? null;

  const activeWindowIndices = useMemo(
    () => getProgressiveSlideIndices(safeIndex, visibleItems.length, 1),
    [safeIndex, visibleItems.length]
  );

  const hydratedIndexSet = useMemo(() => {
    const indices = new Set<number>();
    visibleItems.forEach((item, idx) => {
      if (hydratedIds.has(item.id) || loadedUrls.has(item.image)) {
        indices.add(idx);
      }
    });
    return indices;
  }, [visibleItems, hydratedIds, loadedUrls]);

  // Section-level lazy loading using IntersectionObserver
  useEffect(() => {
    if (hasEnteredViewport) return;
    const target = sectionRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') {
      setHasEnteredViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setHasEnteredViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px 0px' }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [hasEnteredViewport]);

  // Record active + neighbor slides as hydrated once the section enters the viewport
  useEffect(() => {
    if (!hasEnteredViewport || visibleItems.length === 0) return;
    setHydratedIds((prev) => {
      let changed = false;
      const next = new Set(prev);
      for (const idx of activeWindowIndices) {
        const item = visibleItems[idx];
        if (item && !next.has(item.id)) {
          next.add(item.id);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [hasEnteredViewport, activeWindowIndices, visibleItems]);

  // Reset active slide when switching gallery tabs
  const handleSelectCategory = (nextCat: GalleryCategory) => {
    setCategory(nextCat);
    setActiveIndex(0);
  };

  const goNext = useCallback(() => {
    if (visibleItems.length <= 1) return;
    setActiveIndex((prev) => wrapGalleryIndex(prev + 1, visibleItems.length));
  }, [visibleItems.length]);

  const goPrev = useCallback(() => {
    if (visibleItems.length <= 1) return;
    setActiveIndex((prev) => wrapGalleryIndex(prev - 1, visibleItems.length));
  }, [visibleItems.length]);

  useEffect(() => {
    if (
      !hasEnteredViewport ||
      !isAutoPlaying ||
      isHoverPaused ||
      lightboxOpen ||
      visibleItems.length <= 1
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => wrapGalleryIndex(prev + 1, visibleItems.length));
    }, AUTO_SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [hasEnteredViewport, isAutoPlaying, isHoverPaused, lightboxOpen, visibleItems.length]);

  // Keyboard navigation inside lightbox
  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLightboxOpen(false);
      } else if (event.key === 'ArrowRight') {
        goNext();
      } else if (event.key === 'ArrowLeft') {
        goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, goNext, goPrev]);

  const markImageLoaded = useCallback((url: string) => {
    setLoadedUrls((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  }, []);

  const markImageError = useCallback((url: string) => {
    setErroredUrls((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  }, []);

  if (allItems.length === 0) return null;

  const activeProduct = activeItem?.product;
  const isActiveProductOut =
    activeProduct ? getProductStockStatus(activeProduct) === 'out' : false;

  return (
    <section
      id="galeria"
      ref={sectionRef}
      className="section gallery-section"
      data-testid="restaurant-gallery-section"
      aria-labelledby="gallery-section-title"
    >
      <div className="container">
        <div className="gallery-header-row">
          <div className="section-header" style={{ marginBottom: 0 }}>
            <span className="eyebrow">Experiencia Visual</span>
            <h2 id="gallery-section-title">Galería del Restaurante</h2>
            <p>
              Descubre nuestros platos principales recién salidos de cocina y la calidez de
              nuestros espacios.
            </p>
          </div>

          <div className="gallery-header-controls">
            <div className="gallery-tabs" role="tablist" aria-label="Filtrar galería">
              <button
                type="button"
                role="tab"
                aria-selected={category === 'all'}
                className={`gallery-tab ${category === 'all' ? 'is-active' : ''}`}
                onClick={() => handleSelectCategory('all')}
              >
                Todo ({allItems.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={category === 'plato'}
                className={`gallery-tab ${category === 'plato' ? 'is-active' : ''}`}
                onClick={() => handleSelectCategory('plato')}
              >
                Platos principales ({platosCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={category === 'ambiente'}
                className={`gallery-tab ${category === 'ambiente' ? 'is-active' : ''}`}
                onClick={() => handleSelectCategory('ambiente')}
              >
                Ambiente del local ({ambienteCount})
              </button>
            </div>
          </div>
        </div>

        <div
          className="gallery-carousel-shell"
          onMouseEnter={() => setIsHoverPaused(true)}
          onMouseLeave={() => setIsHoverPaused(false)}
          onFocusCapture={() => setIsHoverPaused(true)}
          onBlurCapture={() => setIsHoverPaused(false)}
        >
          <div
            className="gallery-stage"
            role="region"
            aria-roledescription="carrusel"
            aria-label="Carrusel fotográfico de platos y ambiente del restaurante"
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
              if (Math.abs(delta) > 42) {
                if (delta < 0) goNext();
                else goPrev();
              }
            }}
          >
            {visibleItems.map((item, idx) => {
              const isActive = idx === safeIndex;
              const allowLoad = shouldLoadGalleryImage(
                hasEnteredViewport,
                idx,
                hydratedIndexSet,
                activeWindowIndices
              );
              const isLoaded = loadedUrls.has(item.image);
              const hasError = erroredUrls.has(item.image);

              return (
                <div
                  key={item.id}
                  className={`gallery-slide ${isActive ? 'is-active' : ''}`}
                  aria-hidden={!isActive}
                >
                  {!isLoaded && !hasError && (
                    <div className="gallery-skeleton" aria-hidden="true">
                      <Camera size={28} />
                      <span>Cargando fotografía...</span>
                    </div>
                  )}

                  {hasError ? (
                    <div className="gallery-fallback" role="img" aria-label={item.title}>
                      <UtensilsCrossed size={38} />
                      <strong>{item.title}</strong>
                      <span>Imagen temporalmente no disponible</span>
                    </div>
                  ) : allowLoad ? (
                    <img
                      src={item.image}
                      alt={`${item.title} — ${item.badge}`}
                      loading="lazy"
                      decoding="async"
                      fetchPriority={isActive ? 'high' : 'low'}
                      className={`gallery-slide-img ${isLoaded ? 'is-loaded' : ''}`}
                      onLoad={() => markImageLoaded(item.image)}
                      onError={() => markImageError(item.image)}
                      onClick={() => {
                        if (isActive) setLightboxOpen(true);
                      }}
                    />
                  ) : null}
                </div>
              );
            })}

            <div className="gallery-scrim" aria-hidden="true" />

            <div className="gallery-top-bar">
              {activeItem && (
                <span className="gallery-category-pill">
                  <Sparkles size={13} />
                  <span>{activeItem.badge}</span>
                </span>
              )}

              <div className="gallery-top-actions">
                <button
                  type="button"
                  className="gallery-icon-pill"
                  onClick={() => setIsAutoPlaying((prev) => !prev)}
                  aria-pressed={isAutoPlaying}
                  aria-label={isAutoPlaying ? 'Pausar presentación' : 'Reanudar presentación'}
                >
                  {isAutoPlaying ? <Pause size={14} /> : <Play size={14} />}
                  <span>{isAutoPlaying ? 'Auto' : 'Pausado'}</span>
                </button>
                <span className="gallery-counter-pill" aria-live="polite">
                  {safeIndex + 1} / {visibleItems.length}
                </span>
                {activeItem && (
                  <button
                    type="button"
                    className="gallery-icon-btn"
                    onClick={() => setLightboxOpen(true)}
                    aria-label="Ampliar fotografía en pantalla completa"
                    title="Ampliar foto"
                  >
                    <Expand size={16} />
                  </button>
                )}
              </div>
            </div>

            {visibleItems.length > 1 && (
              <>
                <button
                  type="button"
                  className="gallery-nav-btn is-prev"
                  onClick={goPrev}
                  aria-label="Fotografía anterior"
                >
                  <ChevronLeft size={22} />
                </button>
                <button
                  type="button"
                  className="gallery-nav-btn is-next"
                  onClick={goNext}
                  aria-label="Siguiente fotografía"
                >
                  <ChevronRight size={22} />
                </button>
              </>
            )}

            {activeItem && (
              <div className="gallery-caption-overlay">
                <div className="gallery-caption-copy">
                  <div className="gallery-caption-title-row">
                    <h3>{activeItem.title}</h3>
                    {activeProduct && (
                      <span className="gallery-price-tag">
                        {formatMoney(activeProduct.price, settings.currency)}
                      </span>
                    )}
                  </div>
                  <p>{activeItem.subtitle}</p>
                </div>

                <div className="gallery-caption-actions">
                  {activeProduct && onAddToCart && (
                    <button
                      type="button"
                      className="btn btn-gold btn-sm"
                      disabled={isActiveProductOut}
                      onClick={() => onAddToCart(activeProduct, 1)}
                    >
                      <Plus size={15} />
                      <span>{isActiveProductOut ? 'Agotado' : 'Pedir este plato'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-outline-light btn-sm"
                    onClick={() => setLightboxOpen(true)}
                  >
                    <Expand size={14} />
                    <span>Ver grande</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {visibleItems.length > 1 && (
            <div
              className="gallery-thumb-strip"
              role="tablist"
              aria-label="Miniaturas de la galería"
            >
              {visibleItems.map((item, idx) => {
                const isSelected = idx === safeIndex;
                const thumbReady = hasEnteredViewport;
                const thumbErrored = erroredUrls.has(item.image);

                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-label={`Ver ${item.title}`}
                    className={`gallery-thumb-btn ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => setActiveIndex(idx)}
                  >
                    {thumbReady && !thumbErrored ? (
                      <img
                        src={item.image}
                        alt={item.title}
                        loading="lazy"
                        decoding="async"
                        onLoad={() => markImageLoaded(item.image)}
                        onError={() => markImageError(item.image)}
                      />
                    ) : (
                      <span className="gallery-thumb-placeholder" aria-hidden="true">
                        <Camera size={14} />
                      </span>
                    )}
                    <span className="gallery-thumb-label">{item.title}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {lightboxOpen && activeItem && (
        <div
          className="gallery-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Vista ampliada: ${activeItem.title}`}
          onClick={() => setLightboxOpen(false)}
        >
          <div className="gallery-lightbox-card" onClick={(e) => e.stopPropagation()}>
            <div className="gallery-lightbox-header">
              <div>
                <span className="gallery-lightbox-badge">{activeItem.badge}</span>
                <h3>{activeItem.title}</h3>
              </div>
              <button
                type="button"
                className="gallery-lightbox-close"
                onClick={() => setLightboxOpen(false)}
                aria-label="Cerrar vista ampliada"
              >
                <X size={20} />
              </button>
            </div>

            <div className="gallery-lightbox-media">
              {erroredUrls.has(activeItem.image) ? (
                <div className="gallery-fallback">
                  <UtensilsCrossed size={42} />
                  <strong>{activeItem.title}</strong>
                  <span>No pudimos cargar esta fotografía</span>
                </div>
              ) : (
                <img
                  src={activeItem.image}
                  alt={activeItem.title}
                  loading="lazy"
                  decoding="async"
                />
              )}

              {visibleItems.length > 1 && (
                <>
                  <button
                    type="button"
                    className="gallery-nav-btn is-prev"
                    onClick={goPrev}
                    aria-label="Foto anterior"
                  >
                    <ChevronLeft size={22} />
                  </button>
                  <button
                    type="button"
                    className="gallery-nav-btn is-next"
                    onClick={goNext}
                    aria-label="Siguiente foto"
                  >
                    <ChevronRight size={22} />
                  </button>
                </>
              )}
            </div>

            <div className="gallery-lightbox-footer">
              <p>{activeItem.subtitle}</p>
              <div className="gallery-lightbox-actions">
                <span className="gallery-lightbox-counter">
                  {safeIndex + 1} / {visibleItems.length}
                </span>
                {activeProduct && onAddToCart && (
                  <button
                    type="button"
                    className="btn btn-emerald btn-sm"
                    disabled={isActiveProductOut}
                    onClick={() => {
                      onAddToCart(activeProduct, 1);
                      setLightboxOpen(false);
                    }}
                  >
                    <Plus size={15} />
                    <span>
                      {isActiveProductOut
                        ? 'Agotado'
                        : `Agregar · ${formatMoney(activeProduct.price, settings.currency)}`}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AboutSection } from './components/AboutSection';
import { AdminPanel, AdminPinModal } from './components/AdminPanel';
import { BottomCheckoutBar } from './components/BottomCheckoutBar';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import {
  ClientOrderStatusModal,
  ClientOrderTrackingSection
} from './components/ClientOrderTracking';
import { DailyMenuSection } from './components/DailyMenuSection';
import { HeroBanner } from './components/HeroBanner';
import { MenuSection } from './components/MenuSection';
import { PublicPublicationsSection } from './components/PublicPublicationsSection';
import {
  RestaurantDirectoryModal,
  RestaurantSwitcherStrip
} from './components/RestaurantDirectoryModal';
import { RestaurantGallerySection } from './components/RestaurantGallerySection';
import { StorefrontFooter } from './components/StorefrontFooter';
import { SuperAdminPanel } from './components/SuperAdminPanel';
import { TopNavbar } from './components/TopNavbar';
import { useCart } from './hooks/useCart';
import {
  createOrder,
  getScopedInitialState,
  loadLocalRestaurants,
  refreshOrdersOnce,
  refreshProductsOnce,
  subscribeAllPublishedCatalogs,
  subscribeCategories,
  subscribeDailyMenus,
  subscribeOrders,
  subscribeProducts,
  subscribeRestaurants,
  subscribeSettings
} from './services/firestoreService';
import {
  ORDER_STATUS_META,
  type AdminSession,
  type Category,
  type DailyMenu,
  type FirestoreSyncState,
  type Order,
  type Product,
  type PublishedCatalogEntry,
  type RestaurantProfile,
  type RestaurantSettings
} from './types/models';
import {
  ACTIVE_RESTAURANT_STORAGE_KEY,
  buildRestaurantShareUrl,
  DEFAULT_RESTAURANT_ID,
  normalizeRestaurantId,
  readAdminIntentFromUrl,
  readRequestedRestaurantFromUrl,
  resolveRestaurantFromList,
  selectIsolatedTenantItems,
  syncProfileFromSettings
} from './utils/multiRestaurant';
import {
  isActiveOrderStatus,
  loadTrackedOrderIds,
  saveTrackedOrderId
} from './utils/orderLookup';
import { buildOrderMessage, openWhatsApp } from './utils/whatsapp';

interface ScopedRestaurantSnapshot {
  restaurantId: string;
  products: Product[];
  categories: Category[];
  dailyMenus: DailyMenu[];
  orders: Order[];
  settings: RestaurantSettings;
}

function buildInitialScopedSnapshot(restaurantId: string): ScopedRestaurantSnapshot {
  const cleanId = normalizeRestaurantId(restaurantId);
  const initial = getScopedInitialState(cleanId);
  return {
    restaurantId: cleanId,
    products: initial.products(),
    categories: initial.categories(),
    dailyMenus: initial.dailyMenus(),
    orders: initial.orders(),
    settings: initial.settings()
  };
}

function resolveInitialRestaurantId(): string {
  const initialList = loadLocalRestaurants();
  const fromUrl =
    typeof window !== 'undefined'
      ? readRequestedRestaurantFromUrl(window.location.search)
      : null;
  let stored: string | null = null;
  if (typeof window !== 'undefined') {
    try {
      stored = window.localStorage.getItem(ACTIVE_RESTAURANT_STORAGE_KEY);
    } catch {
      stored = null;
    }
  }
  const resolved = resolveRestaurantFromList(initialList, fromUrl || stored, false);
  return resolved?.id ?? DEFAULT_RESTAURANT_ID;
}

export function App() {
  const [restaurants, setRestaurants] = useState<RestaurantProfile[]>(() =>
    loadLocalRestaurants()
  );
  const [activeRestaurantId, setActiveRestaurantId] = useState<string>(() =>
    resolveInitialRestaurantId()
  );
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? readAdminIntentFromUrl(window.location.search).openAdmin
      : false
  );
  const [pinModalMode, setPinModalMode] = useState<'restaurant' | 'super_admin'>('restaurant');
  const [superAdminSurface, setSuperAdminSurface] = useState<'admin_panel' | 'platform'>(
    'admin_panel'
  );

  // Strict single-source tenant ID: when a restaurant admin is authenticated,
  // all subscriptions and data snapshots lock onto their authenticated restaurantId.
  const effectiveRestaurantId = useMemo(
    () =>
      adminSession?.role === 'restaurant'
        ? normalizeRestaurantId(adminSession.restaurantId)
        : normalizeRestaurantId(activeRestaurantId),
    [adminSession, activeRestaurantId]
  );

  const [scopedSnapshot, setScopedSnapshot] = useState<ScopedRestaurantSnapshot>(() =>
    buildInitialScopedSnapshot(effectiveRestaurantId)
  );
  const [publishedCatalogEntries, setPublishedCatalogEntries] = useState<
    PublishedCatalogEntry[]
  >([]);
  const [syncState, setSyncState] = useState<FirestoreSyncState>({
    isLoading: true,
    isSyncedFromCloud: false,
    errorMessage: null
  });

  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [trackingModalOpen, setTrackingModalOpen] = useState(false);
  const [trackedOrderIds, setTrackedOrderIds] = useState<string[]>(() =>
    loadTrackedOrderIds(effectiveRestaurantId)
  );
  const [selectedTrackedOrderId, setSelectedTrackedOrderId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [ordersSyncError, setOrdersSyncError] = useState<string | null>(null);
  const [cloudOrdersArrival, setCloudOrdersArrival] = useState<{
    restaurantId: string;
    seq: number;
    orders: Order[];
  } | null>(null);

  const cart = useCart(activeRestaurantId);
  const isInAdminArea = adminSession !== null;

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Subscribe to multi-restaurant registry
  useEffect(() => {
    const unsubRestaurants = subscribeRestaurants((list) => {
      setRestaurants(list);
    });
    return () => unsubRestaurants();
  }, []);

  // Keep activeRestaurantId valid when restaurants list changes
  useEffect(() => {
    if (restaurants.length === 0) return;
    const exists = restaurants.some(
      (r) => r.id === activeRestaurantId && (isInAdminArea || r.active)
    );
    if (!exists) {
      const fallback = resolveRestaurantFromList(restaurants, null, isInAdminArea);
      if (fallback && fallback.id !== activeRestaurantId) {
        setActiveRestaurantId(fallback.id);
      }
    }
  }, [restaurants, activeRestaurantId, isInAdminArea]);

  // Persist active restaurant choice & sync URL ?r=<slug>
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(ACTIVE_RESTAURANT_STORAGE_KEY, activeRestaurantId);
    } catch {
      // Ignore storage errors
    }
    const activeProfile = restaurants.find((r) => r.id === activeRestaurantId);
    const nextHref = buildRestaurantShareUrl(
      window.location.href,
      activeProfile?.slug || activeRestaurantId
    );
    if (nextHref !== window.location.href) {
      window.history.replaceState(null, '', nextHref);
    }
  }, [activeRestaurantId, restaurants]);

  // Subscribe atomically to Firestore collections scoped strictly to effectiveRestaurantId.
  // Stale snapshots from any other restaurantId are discarded before updating state.
  useEffect(() => {
    let cancelled = false;
    const targetId = effectiveRestaurantId;

    setScopedSnapshot(buildInitialScopedSnapshot(targetId));
    setTrackedOrderIds(loadTrackedOrderIds(targetId));
    setSelectedTrackedOrderId(null);
    setCloudOrdersArrival(null);
    setOrdersSyncError(null);
    setCartOpen(false);
    setCheckoutOpen(false);
    setTrackingModalOpen(false);
    setSyncState({
      isLoading: true,
      isSyncedFromCloud: false,
      errorMessage: null
    });

    const unsubProducts = subscribeProducts(
      (list, fromCloud) => {
        if (cancelled) return;
        const isolated = selectIsolatedTenantItems(targetId, targetId, list);
        setScopedSnapshot((prev) =>
          prev.restaurantId === targetId ? { ...prev, products: isolated } : prev
        );
        setSyncState({
          isLoading: false,
          isSyncedFromCloud: fromCloud,
          errorMessage: null
        });
      },
      (err) => {
        if (cancelled) return;
        setSyncState({
          isLoading: false,
          isSyncedFromCloud: false,
          errorMessage: err
        });
      },
      targetId
    );

    const unsubCategories = subscribeCategories((list) => {
      if (cancelled) return;
      const isolated = selectIsolatedTenantItems(targetId, targetId, list);
      setScopedSnapshot((prev) =>
        prev.restaurantId === targetId ? { ...prev, categories: isolated } : prev
      );
    }, targetId);

    const unsubMenus = subscribeDailyMenus((list) => {
      if (cancelled) return;
      const isolated = selectIsolatedTenantItems(targetId, targetId, list);
      setScopedSnapshot((prev) =>
        prev.restaurantId === targetId ? { ...prev, dailyMenus: isolated } : prev
      );
    }, targetId);

    const unsubOrders = subscribeOrders(
      (list, newlyAdded) => {
        if (cancelled) return;
        const isolatedOrders = selectIsolatedTenantItems(targetId, targetId, list);
        setScopedSnapshot((prev) =>
          prev.restaurantId === targetId ? { ...prev, orders: isolatedOrders } : prev
        );
        setOrdersSyncError(null);
        if (newlyAdded && newlyAdded.length > 0) {
          const isolatedArrival = selectIsolatedTenantItems(
            targetId,
            targetId,
            newlyAdded
          );
          if (isolatedArrival.length > 0) {
            setCloudOrdersArrival((prev) => ({
              restaurantId: targetId,
              seq: (prev?.restaurantId === targetId ? prev.seq : 0) + 1,
              orders: isolatedArrival
            }));
          }
        }
      },
      (err) => {
        if (cancelled) return;
        setOrdersSyncError(err);
      },
      targetId
    );

    const unsubSettings = subscribeSettings((nextSettings) => {
      if (cancelled) return;
      setScopedSnapshot((prev) =>
        prev.restaurantId === targetId ? { ...prev, settings: nextSettings } : prev
      );
    }, targetId);

    return () => {
      cancelled = true;
      unsubProducts();
      unsubCategories();
      unsubMenus();
      unsubOrders();
      unsubSettings();
    };
  }, [effectiveRestaurantId]);

  // Synchronously resolve isolated storefront data for effectiveRestaurantId
  // so a restaurant switch never leaks a previous restaurant's items on render.
  const currentScopedData = useMemo(() => {
    const fallback = getScopedInitialState(effectiveRestaurantId);
    return {
      products: selectIsolatedTenantItems(
        scopedSnapshot.restaurantId,
        effectiveRestaurantId,
        scopedSnapshot.products,
        fallback.products()
      ),
      categories: selectIsolatedTenantItems(
        scopedSnapshot.restaurantId,
        effectiveRestaurantId,
        scopedSnapshot.categories,
        fallback.categories()
      ),
      dailyMenus: selectIsolatedTenantItems(
        scopedSnapshot.restaurantId,
        effectiveRestaurantId,
        scopedSnapshot.dailyMenus,
        fallback.dailyMenus()
      ),
      orders: selectIsolatedTenantItems(
        scopedSnapshot.restaurantId,
        effectiveRestaurantId,
        scopedSnapshot.orders,
        fallback.orders()
      ),
      settings:
        normalizeRestaurantId(scopedSnapshot.restaurantId) === effectiveRestaurantId
          ? scopedSnapshot.settings
          : fallback.settings()
    };
  }, [scopedSnapshot, effectiveRestaurantId]);

  const { products, categories, dailyMenus, orders, settings } = currentScopedData;

  // Strictly isolate AdminPanel dataset by authenticated restaurantId,
  // or by the super_admin's activeRestaurantId (effectiveRestaurantId) via the existing subscriptions useEffect.
  const isolatedAdminData = useMemo(() => {
    if (!adminSession) return null;
    const authId =
      adminSession.role === 'restaurant'
        ? normalizeRestaurantId(adminSession.restaurantId)
        : effectiveRestaurantId;
    const fallback = getScopedInitialState(authId);

    return {
      restaurantId: authId,
      products: selectIsolatedTenantItems(
        scopedSnapshot.restaurantId,
        authId,
        scopedSnapshot.products,
        fallback.products()
      ),
      categories: selectIsolatedTenantItems(
        scopedSnapshot.restaurantId,
        authId,
        scopedSnapshot.categories,
        fallback.categories()
      ),
      dailyMenus: selectIsolatedTenantItems(
        scopedSnapshot.restaurantId,
        authId,
        scopedSnapshot.dailyMenus,
        fallback.dailyMenus()
      ),
      orders: selectIsolatedTenantItems(
        scopedSnapshot.restaurantId,
        authId,
        scopedSnapshot.orders,
        fallback.orders()
      ),
      settings:
        normalizeRestaurantId(scopedSnapshot.restaurantId) === authId
          ? scopedSnapshot.settings
          : fallback.settings(),
      cloudArrival:
        cloudOrdersArrival && cloudOrdersArrival.restaurantId === authId
          ? { seq: cloudOrdersArrival.seq, orders: cloudOrdersArrival.orders }
          : null
    };
  }, [adminSession, effectiveRestaurantId, scopedSnapshot, cloudOrdersArrival]);

  // Keep document title reflective of active session/restaurant
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (adminSession?.role === 'super_admin' && superAdminSurface === 'platform') {
      document.title = 'Super Admin · Plataforma de Restaurantes';
    } else if (adminSession?.role === 'super_admin') {
      document.title = `Super Admin · ${settings.name || 'Restaurante Online'}`;
    } else {
      document.title = settings.name || 'Restaurante Online';
    }
  }, [settings.name, adminSession, superAdminSurface]);

  // Sync dynamic browser favicon with active restaurant logo
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const initial = (settings.name.trim().slice(0, 1).toUpperCase() || 'R').replace(/[<>&'"]/g, '');
    const defaultSvg = `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#ea580c"/><text x="32" y="42" text-anchor="middle" font-family="Georgia,serif" font-size="32" font-weight="700" fill="#ffffff">${initial}</text></svg>`
    )}`;
    const iconHref = settings.logo?.trim() || defaultSvg;
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = iconHref;
  }, [settings.logo, settings.name]);

  // Keep the directory profile synced with live settings changes
  const displayRestaurants = useMemo(() => {
    return restaurants.map((profile) =>
      profile.id === effectiveRestaurantId
        ? syncProfileFromSettings(profile, settings)
        : profile
    );
  }, [restaurants, effectiveRestaurantId, settings]);

  // Subscribe to all active restaurants' published dishes & daily menus for the public showcase
  useEffect(() => {
    const unsubAllCatalogs = subscribeAllPublishedCatalogs(
      displayRestaurants,
      setPublishedCatalogEntries
    );
    return () => unsubAllCatalogs();
  }, [displayRestaurants]);

  const activeRestaurantsCount = useMemo(
    () => displayRestaurants.filter((r) => r.active).length,
    [displayRestaurants]
  );

  const activeTrackedOrders = orders.filter(
    (o) => trackedOrderIds.includes(o.id) && isActiveOrderStatus(o.status)
  );
  const latestActiveTrackedOrder = activeTrackedOrders[0] ?? null;

  const handleSelectRestaurant = useCallback(
    (nextId: string) => {
      if (nextId === activeRestaurantId) return;
      const target = restaurants.find((r) => r.id === nextId);
      setActiveRestaurantId(nextId);
      if (target && !isInAdminArea) {
        notify(`Cambiaste a "${target.name}"`);
      }
    },
    [activeRestaurantId, isInAdminArea, notify, restaurants]
  );

  const handleRefresh = async () => {
    const targetId = effectiveRestaurantId;
    setSyncState((prev) => ({ ...prev, isLoading: true, errorMessage: null }));
    try {
      const fresh = await refreshProductsOnce(targetId);
      if (fresh) {
        const isolated = selectIsolatedTenantItems(targetId, targetId, fresh);
        setScopedSnapshot((prev) =>
          prev.restaurantId === targetId ? { ...prev, products: isolated } : prev
        );
      }
      setSyncState({ isLoading: false, isSyncedFromCloud: true, errorMessage: null });
      notify('Carta actualizada');
    } catch (err) {
      setSyncState({
        isLoading: false,
        isSyncedFromCloud: false,
        errorMessage: err instanceof Error ? err.message : 'Error al actualizar'
      });
    }
  };

  const handleRefreshOrders = useCallback(async (): Promise<Order[]> => {
    const targetId = effectiveRestaurantId;
    const fresh = await refreshOrdersOnce(targetId);
    const isolated = selectIsolatedTenantItems(targetId, targetId, fresh);
    setScopedSnapshot((prev) =>
      prev.restaurantId === targetId ? { ...prev, orders: isolated } : prev
    );
    return isolated;
  }, [effectiveRestaurantId]);

  return (
    <>
      <TopNavbar
        settings={settings}
        restaurantCount={activeRestaurantsCount}
        cartCount={cart.itemCount}
        activeOrderCount={activeTrackedOrders.length}
        isAdmin={isInAdminArea}
        adminRole={adminSession?.role ?? null}
        onOpenCart={() => setCartOpen(true)}
        onOpenOrderStatus={() => setTrackingModalOpen(true)}
        onOpenDirectory={() => setDirectoryOpen(true)}
        onToggleAdmin={() => {
          if (adminSession) {
            setAdminSession(null);
          } else {
            setSuperAdminSurface('admin_panel');
            setPinModalMode('restaurant');
            setPinModalOpen(true);
          }
        }}
      />

      {toast && <div className="toast">{toast}</div>}

      <main>
        {adminSession?.role === 'super_admin' && superAdminSurface === 'platform' ? (
          <SuperAdminPanel
            restaurants={displayRestaurants}
            onPreviewStorefront={(targetId) => {
              setActiveRestaurantId(targetId);
              setAdminSession(null);
            }}
            onManageRestaurant={(targetId) => {
              const cleanId = normalizeRestaurantId(targetId);
              setActiveRestaurantId(cleanId);
              setSuperAdminSurface('admin_panel');
              const target = restaurants.find((r) => normalizeRestaurantId(r.id) === cleanId);
              if (target) {
                notify(`Gestionando "${target.name}"`);
              }
            }}
            onOpenAdminPanel={() => setSuperAdminSurface('admin_panel')}
            onNotify={notify}
            onExit={() => setAdminSession(null)}
          />
        ) : isolatedAdminData && adminSession ? (
          <AdminPanel
            key={isolatedAdminData.restaurantId}
            restaurantId={isolatedAdminData.restaurantId}
            adminRole={adminSession.role}
            restaurants={displayRestaurants}
            products={isolatedAdminData.products}
            categories={isolatedAdminData.categories}
            dailyMenus={isolatedAdminData.dailyMenus}
            orders={isolatedAdminData.orders}
            settings={isolatedAdminData.settings}
            ordersSyncError={ordersSyncError}
            cloudOrdersArrival={isolatedAdminData.cloudArrival}
            onSelectRestaurant={(nextId) => {
              const cleanId = normalizeRestaurantId(nextId);
              setActiveRestaurantId(cleanId);
              const target = restaurants.find((r) => normalizeRestaurantId(r.id) === cleanId);
              if (target) {
                notify(`Cambiaste gestión a "${target.name}"`);
              }
            }}
            onOpenPlatformAdmin={
              adminSession.role === 'super_admin'
                ? () => setSuperAdminSurface('platform')
                : undefined
            }
            onRefreshOrders={handleRefreshOrders}
            onNotify={notify}
            onExit={() => setAdminSession(null)}
          />
        ) : (
          <>
            <RestaurantSwitcherStrip
              restaurants={displayRestaurants}
              activeRestaurantId={activeRestaurantId}
              onSelectRestaurant={handleSelectRestaurant}
              onOpenDirectory={() => setDirectoryOpen(true)}
              onJumpToAllRestaurants={() =>
                document
                  .getElementById('publicaciones')
                  ?.scrollIntoView({ behavior: 'smooth' })
              }
            />
            <HeroBanner key={`hero_${activeRestaurantId}`} settings={settings} />
            {latestActiveTrackedOrder && (
              <div className="container" style={{ marginTop: '18px' }}>
                <div className="client-live-banner" role="status">
                  <div className="client-live-banner-info">
                    <span className="live-dot ok" aria-hidden="true" />
                    <div>
                      <strong>
                        Pedido #{latestActiveTrackedOrder.code} ·{' '}
                        {ORDER_STATUS_META[latestActiveTrackedOrder.status].label}
                      </strong>
                      <span>
                        Actualizado en tiempo real
                        {latestActiveTrackedOrder.deliveryType === 'mesa' &&
                        latestActiveTrackedOrder.tableNumber
                          ? ` · Mesa #${latestActiveTrackedOrder.tableNumber}`
                          : ''}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-gold btn-sm"
                    onClick={() => {
                      setSelectedTrackedOrderId(latestActiveTrackedOrder.id);
                      setTrackingModalOpen(true);
                    }}
                  >
                    Ver estado
                  </button>
                </div>
              </div>
            )}
            <MenuSection
              key={`menu_${activeRestaurantId}`}
              products={products}
              categories={categories}
              currency={settings.currency}
              restaurantName={settings.name}
              syncState={syncState}
              onRefresh={handleRefresh}
              onAddToCart={(product, qty = 1) => {
                cart.addToCart(product, qty);
                notify(`${product.name} agregado al pedido`);
              }}
            />
            <DailyMenuSection
              key={`daily_${activeRestaurantId}`}
              dailyMenus={dailyMenus}
              settings={settings}
            />
            <PublicPublicationsSection
              entries={publishedCatalogEntries}
              restaurants={displayRestaurants}
              activeRestaurantId={activeRestaurantId}
              onSelectRestaurantAndMenu={(targetId, kind) => {
                if (targetId !== activeRestaurantId) {
                  handleSelectRestaurant(targetId);
                }
                const targetSectionId = kind === 'daily_menu' ? 'menu-dia' : 'menu';
                window.setTimeout(() => {
                  document
                    .getElementById(targetSectionId)
                    ?.scrollIntoView({ behavior: 'smooth' });
                }, 120);
              }}
              onAddActiveProductToCart={(product) => {
                cart.addToCart(product, 1);
                notify(`${product.name} agregado al pedido`);
              }}
            />
            <ClientOrderTrackingSection
              orders={orders}
              trackedOrderIds={trackedOrderIds}
              selectedOrderId={selectedTrackedOrderId}
              settings={settings}
              onSelectOrder={setSelectedTrackedOrderId}
              onRefreshOrders={handleRefreshOrders}
            />
            <RestaurantGallerySection
              key={`gallery_${activeRestaurantId}`}
              products={products}
              settings={settings}
              onAddToCart={(product, qty = 1) => {
                cart.addToCart(product, qty);
                notify(`${product.name} agregado al pedido`);
              }}
            />
            <AboutSection key={`about_${activeRestaurantId}`} settings={settings} />
            <StorefrontFooter
              settings={settings}
              restaurantCount={activeRestaurantsCount}
              onOpenDirectory={() => setDirectoryOpen(true)}
              onOpenAdmin={() => {
                setSuperAdminSurface('admin_panel');
                setPinModalMode('restaurant');
                setPinModalOpen(true);
              }}
            />
          </>
        )}
      </main>

      {!isInAdminArea && (
        <BottomCheckoutBar
          itemCount={cart.itemCount}
          totalAmount={cart.totalAmount}
          currency={settings.currency}
          onOpenCart={() => setCartOpen(true)}
          onCheckout={() => setCheckoutOpen(true)}
        />
      )}

      <CartDrawer
        open={cartOpen}
        items={cart.items}
        deliveryCost={settings.deliveryCost}
        currency={settings.currency}
        onClose={() => setCartOpen(false)}
        onUpdateQty={cart.updateQuantity}
        onRemoveItem={cart.removeFromCart}
        onCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        key={activeRestaurantId}
        open={checkoutOpen}
        cartItems={cart.items}
        settings={settings}
        orders={orders}
        onClose={() => setCheckoutOpen(false)}
        onSubmitOrder={async (payload) => {
          const targetId = activeRestaurantId;
          const order = await createOrder(
            {
              ...payload,
              cartItems: cart.items,
              deliveryCost: settings.deliveryCost
            },
            targetId
          );
          setScopedSnapshot((prev) =>
            prev.restaurantId === targetId
              ? { ...prev, orders: [order, ...prev.orders.filter((o) => o.id !== order.id)] }
              : prev
          );
          setTrackedOrderIds((prev) =>
            saveTrackedOrderId(order.id, prev, targetId)
          );
          setSelectedTrackedOrderId(order.id);
          openWhatsApp(
            settings.whatsapp,
            buildOrderMessage(order, settings.currency)
          );
          cart.clearCart();
          setCheckoutOpen(false);
          setTrackingModalOpen(true);
          notify(`Pedido #${order.code} creado en ${settings.name}`);
        }}
      />

      <ClientOrderStatusModal
        open={trackingModalOpen}
        orders={orders}
        trackedOrderIds={trackedOrderIds}
        selectedOrderId={selectedTrackedOrderId}
        settings={settings}
        onClose={() => setTrackingModalOpen(false)}
        onSelectOrder={setSelectedTrackedOrderId}
        onRefreshOrders={handleRefreshOrders}
      />

      <RestaurantDirectoryModal
        open={directoryOpen}
        restaurants={displayRestaurants}
        activeRestaurantId={activeRestaurantId}
        onClose={() => setDirectoryOpen(false)}
        onSelectRestaurant={handleSelectRestaurant}
        onOpenAdminRestaurants={() => {
          setSuperAdminSurface('platform');
          setPinModalMode('super_admin');
          setPinModalOpen(true);
        }}
      />

      <AdminPinModal
        open={pinModalOpen}
        restaurants={displayRestaurants}
        defaultRestaurantId={activeRestaurantId}
        initialMode={pinModalMode}
        onClose={() => setPinModalOpen(false)}
        onSuccess={(session) => {
          setPinModalOpen(false);
          if (session.role === 'restaurant') {
            const authRestaurantId = normalizeRestaurantId(session.restaurantId);
            setActiveRestaurantId(authRestaurantId);
            setAdminSession({ role: 'restaurant', restaurantId: authRestaurantId });
          } else {
            if (pinModalMode !== 'super_admin') {
              setSuperAdminSurface('admin_panel');
            }
            setAdminSession(session);
          }
        }}
      />
    </>
  );
}

export default App;

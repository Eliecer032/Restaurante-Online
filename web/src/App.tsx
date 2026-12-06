import { useCallback, useEffect, useMemo, useState } from 'react';
import { AboutSection } from './components/AboutSection';
import { AdminPanel, AdminPinModal, type AdminTab } from './components/AdminPanel';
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
import {
  RestaurantDirectoryModal,
  RestaurantSwitcherStrip
} from './components/RestaurantDirectoryModal';
import { RestaurantGallerySection } from './components/RestaurantGallerySection';
import { TopNavbar } from './components/TopNavbar';
import { getRestaurantSeedBundle } from './data/defaultRestaurants';
import { useCart } from './hooks/useCart';
import {
  createOrder,
  getScopedInitialState,
  loadLocalRestaurants,
  refreshOrdersOnce,
  refreshProductsOnce,
  subscribeCategories,
  subscribeDailyMenus,
  subscribeOrders,
  subscribeProducts,
  subscribeRestaurants,
  subscribeSettings
} from './services/firestoreService';
import {
  ORDER_STATUS_META,
  type Category,
  type DailyMenu,
  type FirestoreSyncState,
  type Order,
  type Product,
  type RestaurantProfile,
  type RestaurantSettings
} from './types/models';
import {
  ACTIVE_RESTAURANT_STORAGE_KEY,
  buildRestaurantShareUrl,
  DEFAULT_RESTAURANT_ID,
  readRequestedRestaurantFromUrl,
  resolveRestaurantFromList,
  syncProfileFromSettings
} from './utils/multiRestaurant';
import {
  isActiveOrderStatus,
  loadTrackedOrderIds,
  saveTrackedOrderId
} from './utils/orderLookup';
import { buildOrderMessage, openWhatsApp } from './utils/whatsapp';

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
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminInitialTab, setAdminInitialTab] = useState<AdminTab>('dashboard');
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pendingAdminTab, setPendingAdminTab] = useState<AdminTab>('dashboard');

  const initialSeed = useMemo(
    () => getScopedInitialState(activeRestaurantId),
    [activeRestaurantId]
  );

  const [products, setProducts] = useState<Product[]>(() => initialSeed.products());
  const [categories, setCategories] = useState<Category[]>(() => initialSeed.categories());
  const [dailyMenus, setDailyMenus] = useState<DailyMenu[]>(() => initialSeed.dailyMenus());
  const [orders, setOrders] = useState<Order[]>(() => initialSeed.orders());
  const [settings, setSettings] = useState<RestaurantSettings>(() => initialSeed.settings());
  const [syncState, setSyncState] = useState<FirestoreSyncState>({
    isLoading: true,
    isSyncedFromCloud: false,
    errorMessage: null
  });

  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [trackingModalOpen, setTrackingModalOpen] = useState(false);
  const [trackedOrderIds, setTrackedOrderIds] = useState<string[]>(() =>
    loadTrackedOrderIds(activeRestaurantId)
  );
  const [selectedTrackedOrderId, setSelectedTrackedOrderId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [ordersSyncError, setOrdersSyncError] = useState<string | null>(null);
  const [cloudOrdersArrival, setCloudOrdersArrival] = useState<{
    seq: number;
    orders: Order[];
  } | null>(null);

  const cart = useCart(activeRestaurantId);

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
      (r) => r.id === activeRestaurantId && (adminOpen || r.active)
    );
    if (!exists) {
      const fallback = resolveRestaurantFromList(restaurants, null, adminOpen);
      if (fallback && fallback.id !== activeRestaurantId) {
        setActiveRestaurantId(fallback.id);
      }
    }
  }, [restaurants, activeRestaurantId, adminOpen]);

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

  // Keep document title reflective of active restaurant
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = settings.name || 'Restaurante Online';
  }, [settings.name]);

  // Load scoped state immediately when switching restaurants & subscribe to Firestore
  useEffect(() => {
    const scopedInitial = getScopedInitialState(activeRestaurantId);
    setProducts(scopedInitial.products());
    setCategories(scopedInitial.categories());
    setDailyMenus(scopedInitial.dailyMenus());
    setOrders(scopedInitial.orders());
    setSettings(scopedInitial.settings());
    setTrackedOrderIds(loadTrackedOrderIds(activeRestaurantId));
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
        setProducts(list);
        setSyncState({
          isLoading: false,
          isSyncedFromCloud: fromCloud,
          errorMessage: null
        });
      },
      (err) => {
        setSyncState({
          isLoading: false,
          isSyncedFromCloud: false,
          errorMessage: err
        });
      },
      activeRestaurantId
    );
    const unsubCategories = subscribeCategories(setCategories, activeRestaurantId);
    const unsubMenus = subscribeDailyMenus(setDailyMenus, activeRestaurantId);
    const unsubOrders = subscribeOrders(
      (list, newlyAdded) => {
        setOrders(list);
        setOrdersSyncError(null);
        if (newlyAdded && newlyAdded.length > 0) {
          setCloudOrdersArrival((prev) => ({
            seq: (prev?.seq ?? 0) + 1,
            orders: newlyAdded
          }));
        }
      },
      (err) => {
        setOrdersSyncError(err);
      },
      activeRestaurantId
    );
    const unsubSettings = subscribeSettings(setSettings, activeRestaurantId);

    return () => {
      unsubProducts();
      unsubCategories();
      unsubMenus();
      unsubOrders();
      unsubSettings();
    };
  }, [activeRestaurantId]);

  // Keep the directory profile synced with live settings changes (especially for default root settings)
  const displayRestaurants = useMemo(() => {
    return restaurants.map((profile) =>
      profile.id === activeRestaurantId ? syncProfileFromSettings(profile, settings) : profile
    );
  }, [restaurants, activeRestaurantId, settings]);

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
      if (target && !adminOpen) {
        notify(`Cambiaste a "${target.name}"`);
      }
    },
    [activeRestaurantId, adminOpen, notify, restaurants]
  );

  const handleRefresh = async () => {
    setSyncState((prev) => ({ ...prev, isLoading: true, errorMessage: null }));
    try {
      const fresh = await refreshProductsOnce(activeRestaurantId);
      if (fresh) setProducts(fresh);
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
    const fresh = await refreshOrdersOnce(activeRestaurantId);
    setOrders(fresh);
    return fresh;
  }, [activeRestaurantId]);

  const defaultPinFallback = getRestaurantSeedBundle(DEFAULT_RESTAURANT_ID).settings.adminPin;

  return (
    <>
      <TopNavbar
        settings={settings}
        restaurantCount={activeRestaurantsCount}
        cartCount={cart.itemCount}
        activeOrderCount={activeTrackedOrders.length}
        isAdmin={adminOpen}
        onOpenCart={() => setCartOpen(true)}
        onOpenOrderStatus={() => setTrackingModalOpen(true)}
        onOpenDirectory={() => setDirectoryOpen(true)}
        onToggleAdmin={() => {
          if (adminOpen) {
            setAdminOpen(false);
          } else {
            setPendingAdminTab('dashboard');
            setPinModalOpen(true);
          }
        }}
      />

      {toast && <div className="toast">{toast}</div>}

      <main>
        {adminOpen ? (
          <AdminPanel
            restaurantId={activeRestaurantId}
            restaurants={displayRestaurants}
            initialTab={adminInitialTab}
            products={products}
            categories={categories}
            dailyMenus={dailyMenus}
            orders={orders}
            settings={settings}
            ordersSyncError={ordersSyncError}
            cloudOrdersArrival={cloudOrdersArrival}
            onSelectRestaurant={handleSelectRestaurant}
            onRefreshOrders={handleRefreshOrders}
            onNotify={notify}
            onExit={() => setAdminOpen(false)}
          />
        ) : (
          <>
            <RestaurantSwitcherStrip
              restaurants={displayRestaurants}
              activeRestaurantId={activeRestaurantId}
              onSelectRestaurant={handleSelectRestaurant}
              onOpenDirectory={() => setDirectoryOpen(true)}
            />
            <HeroBanner settings={settings} />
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
              products={products}
              categories={categories}
              currency={settings.currency}
              syncState={syncState}
              onRefresh={handleRefresh}
              onAddToCart={(product, qty = 1) => {
                cart.addToCart(product, qty);
                notify(`${product.name} agregado al pedido`);
              }}
            />
            <DailyMenuSection dailyMenus={dailyMenus} settings={settings} />
            <ClientOrderTrackingSection
              orders={orders}
              trackedOrderIds={trackedOrderIds}
              selectedOrderId={selectedTrackedOrderId}
              settings={settings}
              onSelectOrder={setSelectedTrackedOrderId}
              onRefreshOrders={handleRefreshOrders}
            />
            <RestaurantGallerySection
              products={products}
              settings={settings}
              onAddToCart={(product, qty = 1) => {
                cart.addToCart(product, qty);
                notify(`${product.name} agregado al pedido`);
              }}
            />
            <AboutSection settings={settings} />
          </>
        )}
      </main>

      {!adminOpen && (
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
          const order = await createOrder(
            {
              ...payload,
              cartItems: cart.items,
              deliveryCost: settings.deliveryCost
            },
            activeRestaurantId
          );
          setOrders((prev) => [order, ...prev.filter((o) => o.id !== order.id)]);
          setTrackedOrderIds((prev) =>
            saveTrackedOrderId(order.id, prev, activeRestaurantId)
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
          setPendingAdminTab('restaurants');
          setPinModalOpen(true);
        }}
      />

      <AdminPinModal
        open={pinModalOpen}
        configuredPin={settings.adminPin || defaultPinFallback}
        onClose={() => setPinModalOpen(false)}
        onSuccess={() => {
          setPinModalOpen(false);
          setAdminInitialTab(pendingAdminTab);
          setAdminOpen(true);
        }}
      />
    </>
  );
}

export default App;

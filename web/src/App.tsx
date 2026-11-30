import { useCallback, useEffect, useState } from 'react';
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
import { TopNavbar } from './components/TopNavbar';
import {
  isActiveOrderStatus,
  loadTrackedOrderIds,
  saveTrackedOrderId
} from './utils/orderLookup';
import { ORDER_STATUS_META } from './types/models';
import {
  defaultCategories,
  defaultDailyMenus,
  defaultOrders,
  defaultProducts,
  defaultSettings
} from './data/defaultData';
import { useCart } from './hooks/useCart';
import {
  createOrder,
  refreshOrdersOnce,
  refreshProductsOnce,
  subscribeCategories,
  subscribeDailyMenus,
  subscribeOrders,
  subscribeProducts,
  subscribeSettings
} from './services/firestoreService';
import type {
  Category,
  DailyMenu,
  FirestoreSyncState,
  Order,
  Product,
  RestaurantSettings
} from './types/models';
import { buildOrderMessage, openWhatsApp } from './utils/whatsapp';

export function App() {
  const [products, setProducts] = useState<Product[]>(defaultProducts);
  const [categories, setCategories] = useState<Category[]>(defaultCategories);
  const [dailyMenus, setDailyMenus] = useState<DailyMenu[]>(defaultDailyMenus);
  const [orders, setOrders] = useState<Order[]>(defaultOrders);
  const [settings, setSettings] = useState<RestaurantSettings>(defaultSettings);
  const [syncState, setSyncState] = useState<FirestoreSyncState>({
    isLoading: true,
    isSyncedFromCloud: false,
    errorMessage: null
  });

  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [trackingModalOpen, setTrackingModalOpen] = useState(false);
  const [trackedOrderIds, setTrackedOrderIds] = useState<string[]>(() => loadTrackedOrderIds());
  const [selectedTrackedOrderId, setSelectedTrackedOrderId] = useState<string | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [ordersSyncError, setOrdersSyncError] = useState<string | null>(null);
  const [cloudOrdersArrival, setCloudOrdersArrival] = useState<{
    seq: number;
    orders: Order[];
  } | null>(null);

  const activeTrackedOrders = orders.filter(
    (o) => trackedOrderIds.includes(o.id) && isActiveOrderStatus(o.status)
  );
  const latestActiveTrackedOrder = activeTrackedOrders[0] ?? null;

  const cart = useCart();

  const notify = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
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
      }
    );
    const unsubCategories = subscribeCategories(setCategories);
    const unsubMenus = subscribeDailyMenus(setDailyMenus);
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
      }
    );
    const unsubSettings = subscribeSettings(setSettings);

    return () => {
      unsubProducts();
      unsubCategories();
      unsubMenus();
      unsubOrders();
      unsubSettings();
    };
  }, []);

  const handleRefresh = async () => {
    setSyncState((prev) => ({ ...prev, isLoading: true, errorMessage: null }));
    try {
      const fresh = await refreshProductsOnce();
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
    const fresh = await refreshOrdersOnce();
    setOrders(fresh);
    return fresh;
  }, []);

  return (
    <>
      <TopNavbar
        settings={settings}
        cartCount={cart.itemCount}
        activeOrderCount={activeTrackedOrders.length}
        isAdmin={adminOpen}
        onOpenCart={() => setCartOpen(true)}
        onOpenOrderStatus={() => setTrackingModalOpen(true)}
        onToggleAdmin={() => {
          if (adminOpen) {
            setAdminOpen(false);
          } else {
            setPinModalOpen(true);
          }
        }}
      />

      {toast && <div className="toast">{toast}</div>}

      <main>
        {adminOpen ? (
          <AdminPanel
            products={products}
            categories={categories}
            dailyMenus={dailyMenus}
            orders={orders}
            settings={settings}
            ordersSyncError={ordersSyncError}
            cloudOrdersArrival={cloudOrdersArrival}
            onRefreshOrders={handleRefreshOrders}
            onNotify={notify}
            onExit={() => setAdminOpen(false)}
          />
        ) : (
          <>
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
        open={checkoutOpen}
        cartItems={cart.items}
        settings={settings}
        orders={orders}
        onClose={() => setCheckoutOpen(false)}
        onSubmitOrder={async (payload) => {
          const order = await createOrder({
            ...payload,
            cartItems: cart.items,
            deliveryCost: settings.deliveryCost
          });
          setOrders((prev) => [order, ...prev.filter((o) => o.id !== order.id)]);
          setTrackedOrderIds((prev) => saveTrackedOrderId(order.id, prev));
          setSelectedTrackedOrderId(order.id);
          openWhatsApp(
            settings.whatsapp,
            buildOrderMessage(order, settings.currency)
          );
          cart.clearCart();
          setCheckoutOpen(false);
          setTrackingModalOpen(true);
          notify(`Pedido #${order.code} creado exitosamente`);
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

      <AdminPinModal
        open={pinModalOpen}
        configuredPin={settings.adminPin}
        onClose={() => setPinModalOpen(false)}
        onSuccess={() => {
          setPinModalOpen(false);
          setAdminOpen(true);
        }}
      />
    </>
  );
}

export default App;

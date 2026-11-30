import { useCallback, useEffect, useState } from 'react';
import { AboutSection } from './components/AboutSection';
import { AdminPanel, AdminPinModal } from './components/AdminPanel';
import { BottomCheckoutBar } from './components/BottomCheckoutBar';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { DailyMenuSection } from './components/DailyMenuSection';
import { HeroBanner } from './components/HeroBanner';
import { MenuSection } from './components/MenuSection';
import { TopNavbar } from './components/TopNavbar';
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
  const [adminOpen, setAdminOpen] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [ordersSyncError, setOrdersSyncError] = useState<string | null>(null);
  const [cloudOrdersArrival, setCloudOrdersArrival] = useState<{
    seq: number;
    orders: Order[];
  } | null>(null);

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
        isAdmin={adminOpen}
        onOpenCart={() => setCartOpen(true)}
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
          openWhatsApp(
            settings.whatsapp,
            buildOrderMessage(order, settings.currency)
          );
          cart.clearCart();
          setCheckoutOpen(false);
          notify(`Pedido #${order.code} creado exitosamente`);
        }}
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

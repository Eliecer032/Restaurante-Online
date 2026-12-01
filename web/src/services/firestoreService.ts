import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  setDoc,
  updateDoc
} from 'firebase/firestore';
import {
  defaultCategories,
  defaultDailyMenus,
  defaultOrders,
  defaultProducts,
  defaultSettings
} from '../data/defaultData';
import type {
  CartItem,
  Category,
  DailyMenu,
  Order,
  OrderStatus,
  OrderStatusChange,
  Product,
  RestaurantSettings
} from '../types/models';
import { appendStatusHistory } from '../utils/orderHistory';
import {
  normalizeLowStockThreshold,
  normalizeStock
} from '../utils/productStock';
import { normalizeWeeklySchedule } from '../utils/restaurantSchedule';
import { getFirestoreDb } from './firebase';

const STORAGE_KEYS = {
  products: 'ro_web_products',
  categories: 'ro_web_categories',
  dailyMenus: 'ro_web_daily_menus',
  orders: 'ro_web_orders',
  settings: 'ro_web_settings'
};

export function loadLocalData<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveLocalData<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues
  }
}

function normalizeSettings(raw: RestaurantSettings): RestaurantSettings {
  const whatsapp =
    !raw.whatsapp?.trim() || raw.whatsapp.trim() === '573001234567'
      ? defaultSettings.whatsapp
      : raw.whatsapp;
  const parsedTableCount = Number(raw.tableCount ?? defaultSettings.tableCount);
  const tableCount =
    Number.isFinite(parsedTableCount) && parsedTableCount >= 0
      ? Math.floor(parsedTableCount)
      : defaultSettings.tableCount;
  return {
    ...defaultSettings,
    ...raw,
    whatsapp,
    tableCount,
    weeklySchedule: normalizeWeeklySchedule(raw.weeklySchedule)
  };
}

export const localInitialState = {
  products: () => loadLocalData<Product[]>(STORAGE_KEYS.products, defaultProducts),
  categories: () => loadLocalData<Category[]>(STORAGE_KEYS.categories, defaultCategories),
  dailyMenus: () => loadLocalData<DailyMenu[]>(STORAGE_KEYS.dailyMenus, defaultDailyMenus),
  orders: () => loadLocalData<Order[]>(STORAGE_KEYS.orders, defaultOrders),
  settings: () =>
    normalizeSettings(loadLocalData<RestaurantSettings>(STORAGE_KEYS.settings, defaultSettings))
};

export function subscribeProducts(
  onData: (products: Product[], fromCloud: boolean) => void,
  onError: (err: string) => void
): () => void {
  const db = getFirestoreDb();
  if (!db) {
    onData(localInitialState.products(), false);
    return () => {};
  }

  return onSnapshot(
    collection(db, 'products'),
    (snapshot) => {
      if (snapshot.empty) {
        onData(localInitialState.products(), false);
        return;
      }
      const list: Product[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: (data.id as string) || d.id,
          name: (data.name as string) || '',
          categoryId: (data.categoryId as string) || '',
          price: Number(data.price ?? 0),
          description: (data.description as string) || '',
          ingredients: (data.ingredients as string) || '',
          image: (data.image as string) || '',
          active: data.active !== false,
          featured: Boolean(data.featured),
          stock: normalizeStock(data.stock),
          lowStockThreshold: normalizeLowStockThreshold(data.lowStockThreshold)
        };
      });
      saveLocalData(STORAGE_KEYS.products, list);
      onData(list, !snapshot.metadata.fromCache);
    },
    (err) => {
      onError(err.message);
      onData(localInitialState.products(), false);
    }
  );
}

export function subscribeCategories(onData: (categories: Category[]) => void): () => void {
  const db = getFirestoreDb();
  if (!db) {
    onData(localInitialState.categories());
    return () => {};
  }

  return onSnapshot(collection(db, 'categories'), (snapshot) => {
    if (snapshot.empty) {
      onData(localInitialState.categories());
      return;
    }
    const list: Category[] = snapshot.docs
      .map((d) => {
        const data = d.data();
        return {
          id: (data.id as string) || d.id,
          name: (data.name as string) || '',
          order: Number(data.order ?? 0)
        };
      })
      .sort((a, b) => a.order - b.order);
    saveLocalData(STORAGE_KEYS.categories, list);
    onData(list);
  });
}

export function subscribeDailyMenus(onData: (menus: DailyMenu[]) => void): () => void {
  const db = getFirestoreDb();
  if (!db) {
    onData(localInitialState.dailyMenus());
    return () => {};
  }

  return onSnapshot(collection(db, 'daily_menus'), (snapshot) => {
    if (snapshot.empty) {
      onData(localInitialState.dailyMenus());
      return;
    }
    const list: DailyMenu[] = snapshot.docs.map((d) => {
      const data = d.data();
      return {
        id: (data.id as string) || d.id,
        date: (data.date as string) || '',
        name: (data.name as string) || 'Menú del día',
        image: (data.image as string) || '',
        sopa: (data.sopa as string) || '',
        principio: (data.principio as string) || '',
        proteina: (data.proteina as string) || '',
        acompanamientos: (data.acompanamientos as string) || '',
        ensalada: (data.ensalada as string) || '',
        bebida: (data.bebida as string) || '',
        price: Number(data.price ?? 18000),
        available: data.available !== false
      };
    });
    saveLocalData(STORAGE_KEYS.dailyMenus, list);
    onData(list);
  });
}

function mapOrderData(docId: string, data: Record<string, unknown>): Order {
  const status = ((data.status as OrderStatus) || 'PENDIENTE') as OrderStatus;
  const createdAt = Number(data.createdAt ?? Date.now());
  const rawHistory = Array.isArray(data.statusHistory) ? data.statusHistory : [];
  const statusHistory: OrderStatusChange[] = rawHistory
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry) => ({
      status: ((entry.status as OrderStatus) || 'PENDIENTE') as OrderStatus,
      changedAt: Number(entry.changedAt ?? createdAt)
    }));

  const deliveryType: Order['deliveryType'] =
    data.deliveryType === 'recoger'
      ? 'recoger'
      : data.deliveryType === 'mesa'
      ? 'mesa'
      : 'domicilio';
  const rawTable = data.tableNumber != null ? Number(data.tableNumber) : null;
  const tableNumber =
    rawTable !== null && Number.isFinite(rawTable) && rawTable > 0
      ? Math.floor(rawTable)
      : null;

  return {
    id: (data.id as string) || docId,
    code: (data.code as string) || '0000',
    customer: (data.customer as string) || '',
    phone: (data.phone as string) || '',
    deliveryType,
    tableNumber,
    address: (data.address as string) || '',
    paymentMethod: (data.paymentMethod as string) || 'Efectivo',
    notes: (data.notes as string) || '',
    items: Array.isArray(data.items) ? (data.items as Order['items']) : [],
    subtotal: Number(data.subtotal ?? 0),
    deliveryCost: Number(data.deliveryCost ?? 0),
    total: Number(data.total ?? 0),
    status,
    createdAt,
    statusHistory:
      statusHistory.length > 0
        ? statusHistory
        : status === 'PENDIENTE'
        ? [{ status: 'PENDIENTE', changedAt: createdAt }]
        : [
            { status: 'PENDIENTE', changedAt: createdAt },
            { status, changedAt: createdAt }
          ]
  };
}

export function subscribeOrders(
  onData: (orders: Order[], newlyAddedFromFirestore?: Order[]) => void,
  onError?: (err: string) => void
): () => void {
  const db = getFirestoreDb();
  if (!db) {
    onData(localInitialState.orders(), []);
    return () => {};
  }

  let hasInitialSnapshot = false;

  return onSnapshot(
    collection(db, 'orders'),
    (snapshot) => {
      const list: Order[] = snapshot.docs
        .map((d) => mapOrderData(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt - a.createdAt);

      let newlyAdded: Order[] = [];
      if (hasInitialSnapshot) {
        const addedDocIds = new Set(
          snapshot
            .docChanges()
            .filter((change) => change.type === 'added')
            .map((change) => change.doc.id)
        );
        if (addedDocIds.size > 0) {
          newlyAdded = list.filter((order) => addedDocIds.has(order.id));
        }
      } else {
        hasInitialSnapshot = true;
      }

      saveLocalData(STORAGE_KEYS.orders, list);
      onData(list, newlyAdded);
    },
    (err) => {
      onError?.(err.message);
      onData(localInitialState.orders(), []);
    }
  );
}

export async function refreshOrdersOnce(): Promise<Order[]> {
  const db = getFirestoreDb();
  if (!db) {
    return localInitialState.orders();
  }
  const snapshot = await getDocs(collection(db, 'orders'));
  const list: Order[] = snapshot.docs
    .map((d) => mapOrderData(d.id, d.data() as Record<string, unknown>))
    .sort((a, b) => b.createdAt - a.createdAt);
  saveLocalData(STORAGE_KEYS.orders, list);
  return list;
}

export function subscribeSettings(onData: (settings: RestaurantSettings) => void): () => void {
  const db = getFirestoreDb();
  if (!db) {
    onData(localInitialState.settings());
    return () => {};
  }

  return onSnapshot(doc(db, 'settings', 'general'), (snapshot) => {
    if (!snapshot.exists()) {
      onData(localInitialState.settings());
      return;
    }
    const data = snapshot.data();
    const settings: RestaurantSettings = normalizeSettings({
      ...defaultSettings,
      ...data,
      deliveryCost: Number(data.deliveryCost ?? defaultSettings.deliveryCost),
      tableCount: Number(data.tableCount ?? defaultSettings.tableCount),
      payments: Array.isArray(data.payments)
        ? data.payments.map(String)
        : defaultSettings.payments,
      weeklySchedule: normalizeWeeklySchedule(data.weeklySchedule)
    });
    saveLocalData(STORAGE_KEYS.settings, settings);
    onData(settings);
  });
}

export async function refreshProductsOnce(): Promise<Product[] | null> {
  const db = getFirestoreDb();
  if (!db) return localInitialState.products();
  const snapshot = await getDocs(collection(db, 'products'));
  if (snapshot.empty) return null;
  const list: Product[] = snapshot.docs.map((d) => {
    const data = d.data();
    return {
      id: (data.id as string) || d.id,
      name: (data.name as string) || '',
      categoryId: (data.categoryId as string) || '',
      price: Number(data.price ?? 0),
      description: (data.description as string) || '',
      ingredients: (data.ingredients as string) || '',
      image: (data.image as string) || '',
      active: data.active !== false,
      featured: Boolean(data.featured),
      stock: normalizeStock(data.stock),
      lowStockThreshold: normalizeLowStockThreshold(data.lowStockThreshold)
    };
  });
  saveLocalData(STORAGE_KEYS.products, list);
  return list;
}

export async function saveProduct(product: Product): Promise<void> {
  const id = product.id.trim() || `p_${Date.now()}`;
  const finalProduct: Product = {
    ...product,
    id,
    stock: normalizeStock(product.stock),
    lowStockThreshold: normalizeLowStockThreshold(product.lowStockThreshold)
  };
  const current = localInitialState.products().filter((p) => p.id !== id);
  saveLocalData(STORAGE_KEYS.products, [...current, finalProduct]);

  const db = getFirestoreDb();
  if (db) {
    await setDoc(doc(db, 'products', id), finalProduct);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  const next = localInitialState.products().filter((p) => p.id !== productId);
  saveLocalData(STORAGE_KEYS.products, next);

  const db = getFirestoreDb();
  if (db) {
    await deleteDoc(doc(db, 'products', productId));
  }
}

export async function toggleProductField(
  productId: string,
  field: 'active' | 'featured',
  nextValue: boolean
): Promise<void> {
  const next = localInitialState
    .products()
    .map((p) => (p.id === productId ? { ...p, [field]: nextValue } : p));
  saveLocalData(STORAGE_KEYS.products, next);

  const db = getFirestoreDb();
  if (db) {
    await updateDoc(doc(db, 'products', productId), { [field]: nextValue });
  }
}

export async function saveCategory(category: Category): Promise<void> {
  const id = category.id.trim() || `cat_${Date.now()}`;
  const finalCategory = { ...category, id };
  const current = localInitialState.categories().filter((c) => c.id !== id);
  saveLocalData(
    STORAGE_KEYS.categories,
    [...current, finalCategory].sort((a, b) => a.order - b.order)
  );

  const db = getFirestoreDb();
  if (db) {
    await setDoc(doc(db, 'categories', id), finalCategory);
  }
}

export async function deleteCategory(categoryId: string): Promise<void> {
  const next = localInitialState.categories().filter((c) => c.id !== categoryId);
  saveLocalData(STORAGE_KEYS.categories, next);

  const db = getFirestoreDb();
  if (db) {
    await deleteDoc(doc(db, 'categories', categoryId));
  }
}

export async function saveDailyMenu(menu: DailyMenu): Promise<void> {
  const id = menu.id.trim() || `m_${Date.now()}`;
  const finalMenu = { ...menu, id };
  const current = localInitialState.dailyMenus().filter((m) => m.id !== id);
  saveLocalData(STORAGE_KEYS.dailyMenus, [finalMenu, ...current]);

  const db = getFirestoreDb();
  if (db) {
    await setDoc(doc(db, 'daily_menus', id), finalMenu);
  }
}

export async function deleteDailyMenu(menuId: string): Promise<void> {
  const next = localInitialState.dailyMenus().filter((m) => m.id !== menuId);
  saveLocalData(STORAGE_KEYS.dailyMenus, next);

  const db = getFirestoreDb();
  if (db) {
    await deleteDoc(doc(db, 'daily_menus', menuId));
  }
}

export async function saveSettings(settings: RestaurantSettings): Promise<void> {
  const normalized = normalizeSettings(settings);
  saveLocalData(STORAGE_KEYS.settings, normalized);
  const db = getFirestoreDb();
  if (db) {
    await setDoc(doc(db, 'settings', 'general'), normalized);
  }
}

export async function createOrder(params: {
  customer: string;
  phone: string;
  deliveryType: 'domicilio' | 'recoger' | 'mesa';
  tableNumber?: number | null;
  address: string;
  paymentMethod: string;
  notes: string;
  cartItems: CartItem[];
  deliveryCost: number;
}): Promise<Order> {
  const subtotal = params.cartItems.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );
  const effectiveDelivery = params.deliveryType === 'domicilio' ? params.deliveryCost : 0;
  const tableNumber =
    params.deliveryType === 'mesa' && params.tableNumber && params.tableNumber > 0
      ? Math.floor(params.tableNumber)
      : null;
  const now = Date.now();
  const order: Order = {
    id: `ord_${now}_${Math.random().toString(36).slice(2, 6)}`,
    code: String(Math.floor(1000 + Math.random() * 9000)),
    customer: params.customer,
    phone: params.phone,
    deliveryType: params.deliveryType,
    tableNumber,
    address:
      params.deliveryType === 'domicilio'
        ? params.address
        : params.deliveryType === 'mesa' && tableNumber
        ? `Mesa #${tableNumber}`
        : 'Recoge en el restaurante',
    paymentMethod: params.paymentMethod,
    notes: params.notes,
    items: params.cartItems.map((c) => ({
      id: c.product.id,
      name: c.product.name,
      price: c.product.price,
      quantity: c.quantity
    })),
    subtotal,
    deliveryCost: effectiveDelivery,
    total: subtotal + effectiveDelivery,
    status: 'PENDIENTE',
    createdAt: now,
    statusHistory: [{ status: 'PENDIENTE', changedAt: now }]
  };

  const current = localInitialState.orders();
  saveLocalData(STORAGE_KEYS.orders, [order, ...current]);

  const db = getFirestoreDb();
  if (db) {
    await setDoc(doc(db, 'orders', order.id), order);
  }

  return order;
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  currentOrder?: Order
): Promise<void> {
  const existingOrders = localInitialState.orders();
  const target =
    currentOrder ?? existingOrders.find((o) => o.id === orderId);
  const nextHistory = target
    ? appendStatusHistory(target, status)
    : [{ status, changedAt: Date.now() }];

  const next = existingOrders.map((o) =>
    o.id === orderId ? { ...o, status, statusHistory: nextHistory } : o
  );
  saveLocalData(STORAGE_KEYS.orders, next);

  const db = getFirestoreDb();
  if (db) {
    await setDoc(
      doc(db, 'orders', orderId),
      {
        ...(target ?? { id: orderId }),
        status,
        statusHistory: nextHistory
      },
      { merge: true }
    );
  }
}

export async function deleteOrder(orderId: string): Promise<void> {
  const next = localInitialState.orders().filter((o) => o.id !== orderId);
  saveLocalData(STORAGE_KEYS.orders, next);

  const db = getFirestoreDb();
  if (db) {
    await deleteDoc(doc(db, 'orders', orderId));
  }
}

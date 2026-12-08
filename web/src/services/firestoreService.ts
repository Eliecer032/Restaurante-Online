import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  updateDoc,
  type CollectionReference,
  type DocumentData,
  type DocumentReference,
  type Firestore
} from 'firebase/firestore';
import { defaultSettings } from '../data/defaultData';
import {
  defaultRestaurantProfiles,
  getRestaurantSeedBundle
} from '../data/defaultRestaurants';
import type {
  CartItem,
  Category,
  DailyMenu,
  Order,
  OrderStatus,
  OrderStatusChange,
  Product,
  PublishedCatalogEntry,
  RestaurantProfile,
  RestaurantSettings
} from '../types/models';
import {
  buildPublishedCatalogEntries,
  DEFAULT_RESTAURANT_ID,
  DEFAULT_SUPER_ADMIN_PIN,
  generateUniqueRestaurantId,
  getScopedStorageKeys,
  normalizeRestaurantId,
  PLATFORM_PIN_STORAGE_KEY,
  RESTAURANTS_STORAGE_KEY,
  syncProfileFromSettings,
  type RestaurantCatalogSnapshot
} from '../utils/multiRestaurant';
import { appendStatusHistory } from '../utils/orderHistory';
import {
  normalizeLowStockThreshold,
  normalizeStock
} from '../utils/productStock';
import { normalizeWeeklySchedule } from '../utils/restaurantSchedule';
import { getFirestoreDb } from './firebase';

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

function normalizeSettings(
  raw: RestaurantSettings,
  fallbackSettings: RestaurantSettings = defaultSettings
): RestaurantSettings {
  const whatsapp =
    !raw.whatsapp?.trim() || raw.whatsapp.trim() === '573001234567'
      ? fallbackSettings.whatsapp
      : raw.whatsapp;
  const parsedTableCount = Number(raw.tableCount ?? fallbackSettings.tableCount);
  const tableCount =
    Number.isFinite(parsedTableCount) && parsedTableCount >= 0
      ? Math.floor(parsedTableCount)
      : fallbackSettings.tableCount;
  return {
    ...fallbackSettings,
    ...raw,
    whatsapp,
    tableCount,
    weeklySchedule: normalizeWeeklySchedule(raw.weeklySchedule)
  };
}

function sortRestaurants(list: RestaurantProfile[]): RestaurantProfile[] {
  return [...list].sort((a, b) => {
    if (a.id === DEFAULT_RESTAURANT_ID || a.isDefault) return -1;
    if (b.id === DEFAULT_RESTAURANT_ID || b.isDefault) return 1;
    return a.createdAt - b.createdAt;
  });
}

function normalizeRestaurantProfile(raw: Partial<RestaurantProfile> & { id: string }): RestaurantProfile {
  const seed = getRestaurantSeedBundle(raw.id).profile;
  return {
    ...seed,
    ...raw,
    id: raw.id,
    slug: (raw.slug || raw.id).trim().toLowerCase(),
    name: (raw.name || seed.name).trim(),
    tagline: (raw.tagline ?? seed.tagline).trim(),
    cuisineType: (raw.cuisineType ?? seed.cuisineType).trim() || 'Restaurante',
    logo: raw.logo ?? seed.logo,
    coverImage: raw.coverImage ?? seed.coverImage,
    address: (raw.address ?? seed.address).trim(),
    phone: (raw.phone ?? seed.phone).trim(),
    whatsapp: (raw.whatsapp ?? seed.whatsapp).trim(),
    deliveryCost: Number.isFinite(Number(raw.deliveryCost))
      ? Number(raw.deliveryCost)
      : seed.deliveryCost,
    currency: (raw.currency ?? seed.currency) || '$',
    weeklySchedule: normalizeWeeklySchedule(raw.weeklySchedule ?? seed.weeklySchedule),
    active: raw.active !== false,
    isDefault: raw.id === DEFAULT_RESTAURANT_ID || Boolean(raw.isDefault),
    createdAt: Number(raw.createdAt ?? seed.createdAt ?? Date.now())
  };
}

export function loadLocalRestaurants(): RestaurantProfile[] {
  const stored = loadLocalData<RestaurantProfile[] | null>(RESTAURANTS_STORAGE_KEY, null);
  if (!stored || !Array.isArray(stored) || stored.length === 0) {
    saveLocalData(RESTAURANTS_STORAGE_KEY, defaultRestaurantProfiles);
    return defaultRestaurantProfiles;
  }
  const normalized = stored.map((item) => normalizeRestaurantProfile(item));
  const hasDefault = normalized.some((r) => r.id === DEFAULT_RESTAURANT_ID);
  const finalList = hasDefault
    ? normalized
    : [defaultRestaurantProfiles[0], ...normalized];
  return sortRestaurants(finalList);
}

function saveLocalRestaurants(list: RestaurantProfile[]): RestaurantProfile[] {
  const sorted = sortRestaurants(list.map((r) => normalizeRestaurantProfile(r)));
  saveLocalData(RESTAURANTS_STORAGE_KEY, sorted);
  return sorted;
}

function scopedCollection(
  db: Firestore,
  restaurantId: string,
  collectionName: 'products' | 'categories' | 'daily_menus' | 'orders'
): CollectionReference<DocumentData> {
  const cleanId = normalizeRestaurantId(restaurantId);
  if (cleanId === DEFAULT_RESTAURANT_ID) {
    return collection(db, collectionName);
  }
  return collection(db, 'restaurants', cleanId, collectionName);
}

function scopedDoc(
  db: Firestore,
  restaurantId: string,
  collectionName: 'products' | 'categories' | 'daily_menus' | 'orders' | 'settings',
  docId: string
): DocumentReference<DocumentData> {
  const cleanId = normalizeRestaurantId(restaurantId);
  if (cleanId === DEFAULT_RESTAURANT_ID) {
    return doc(db, collectionName, docId);
  }
  return doc(db, 'restaurants', cleanId, collectionName, docId);
}

function scopeRecordsToTenant<T extends { restaurantId?: string }>(
  items: readonly T[],
  restaurantId: string
): T[] {
  const cleanId = normalizeRestaurantId(restaurantId);
  return items
    .filter((item) => !item.restaurantId || normalizeRestaurantId(item.restaurantId) === cleanId)
    .map((item) => ({ ...item, restaurantId: cleanId }));
}

export function getScopedInitialState(restaurantId: string = DEFAULT_RESTAURANT_ID) {
  const cleanId = normalizeRestaurantId(restaurantId);
  const keys = getScopedStorageKeys(cleanId);
  const seed = getRestaurantSeedBundle(cleanId);

  return {
    products: () =>
      scopeRecordsToTenant(loadLocalData<Product[]>(keys.products, seed.products), cleanId),
    categories: () =>
      scopeRecordsToTenant(loadLocalData<Category[]>(keys.categories, seed.categories), cleanId),
    dailyMenus: () =>
      scopeRecordsToTenant(loadLocalData<DailyMenu[]>(keys.dailyMenus, seed.dailyMenus), cleanId),
    orders: () =>
      scopeRecordsToTenant(loadLocalData<Order[]>(keys.orders, seed.orders), cleanId),
    settings: () =>
      normalizeSettings(
        loadLocalData<RestaurantSettings>(keys.settings, seed.settings),
        seed.settings
      )
  };
}

export const localInitialState = getScopedInitialState(DEFAULT_RESTAURANT_ID);

export function subscribeRestaurants(
  onData: (restaurants: RestaurantProfile[]) => void,
  onError?: (err: string) => void
): () => void {
  const db = getFirestoreDb();
  if (!db) {
    onData(loadLocalRestaurants());
    return () => {};
  }

  let didSeedCloud = false;

  return onSnapshot(
    collection(db, 'restaurants'),
    (snapshot) => {
      if (snapshot.empty) {
        const localList = loadLocalRestaurants();
        onData(localList);
        if (!didSeedCloud) {
          didSeedCloud = true;
          void Promise.all(
            localList.map((profile) =>
              setDoc(doc(db, 'restaurants', profile.id), profile, { merge: true })
            )
          ).catch(() => {});
        }
        return;
      }

      const cloudList = snapshot.docs.map((d) => {
        const data = d.data() as Partial<RestaurantProfile>;
        return normalizeRestaurantProfile({ ...data, id: (data.id as string) || d.id });
      });

      const hasDefault = cloudList.some((r) => r.id === DEFAULT_RESTAURANT_ID);
      if (!hasDefault) {
        const fallbackDefault =
          loadLocalRestaurants().find((r) => r.id === DEFAULT_RESTAURANT_ID) ??
          defaultRestaurantProfiles[0];
        cloudList.unshift(fallbackDefault);
        void setDoc(doc(db, 'restaurants', DEFAULT_RESTAURANT_ID), fallbackDefault, {
          merge: true
        }).catch(() => {});
      }

      const saved = saveLocalRestaurants(cloudList);
      onData(saved);
    },
    (err) => {
      onError?.(err.message);
      onData(loadLocalRestaurants());
    }
  );
}

export interface CreateRestaurantInput {
  name: string;
  tagline: string;
  cuisineType: string;
  logo: string;
  coverImage: string;
  address: string;
  phone: string;
  whatsapp: string;
  deliveryCost: number;
  currency: string;
  tableCount: number;
  adminPin: string;
  includeStarterCatalog: boolean;
}

export async function createRestaurantProfile(
  input: CreateRestaurantInput,
  existingRestaurants: readonly RestaurantProfile[]
): Promise<RestaurantProfile> {
  const existingIds = existingRestaurants.map((r) => r.id);
  const id = generateUniqueRestaurantId(input.name, existingIds);
  const now = Date.now();
  const schedule = normalizeWeeklySchedule(undefined);

  const profile: RestaurantProfile = normalizeRestaurantProfile({
    id,
    slug: id,
    name: input.name.trim(),
    tagline: input.tagline.trim() || 'Sabores preparados al momento',
    cuisineType: input.cuisineType.trim() || 'Restaurante',
    logo: input.logo,
    coverImage: input.coverImage.trim() || './gallery/salon-principal.jpg',
    address: input.address.trim() || 'Dirección por confirmar',
    phone: input.phone.trim(),
    whatsapp: input.whatsapp.trim() || defaultSettings.whatsapp,
    deliveryCost: Math.max(0, Number(input.deliveryCost) || 0),
    currency: input.currency.trim() || '$',
    weeklySchedule: schedule,
    active: true,
    isDefault: false,
    createdAt: now
  });

  const cleanPin = input.adminPin.trim();
  if (cleanPin.length < 4) {
    throw new Error('Debes asignar una contraseña de al menos 4 caracteres para el restaurante');
  }

  const initialSettings: RestaurantSettings = normalizeSettings({
    ...defaultSettings,
    name: profile.name,
    tagline: profile.tagline,
    description: `${profile.name} — ${profile.tagline}.`,
    logo: profile.logo,
    heroImage: profile.coverImage,
    aboutImage: './gallery/cocina-abierta.jpg',
    phone: profile.phone,
    whatsapp: profile.whatsapp,
    address: profile.address,
    hours: defaultSettings.hours,
    weeklySchedule: schedule,
    deliveryCost: profile.deliveryCost,
    currency: profile.currency,
    adminPin: cleanPin,
    tableCount: Math.max(0, Math.floor(Number(input.tableCount) || 8))
  });

  const starterCategories: Category[] = input.includeStarterCatalog
    ? [
        { id: `${id}_cat_entradas`, restaurantId: id, name: 'Entradas', order: 1 },
        { id: `${id}_cat_fuertes`, restaurantId: id, name: 'Platos principales', order: 2 },
        { id: `${id}_cat_bebidas`, restaurantId: id, name: 'Bebidas', order: 3 }
      ]
    : [{ id: `${id}_cat_general`, restaurantId: id, name: 'Carta', order: 1 }];

  const starterProducts: Product[] = input.includeStarterCatalog
    ? [
        {
          id: `${id}_p1`,
          restaurantId: id,
          name: 'Especialidad de la casa',
          categoryId: `${id}_cat_fuertes`,
          price: 34000,
          description: `Plato insignia de ${profile.name} preparado al momento con ingredientes frescos.`,
          ingredients: 'Ingredientes seleccionados de temporada.',
          image: './gallery/mesa-gourmet.jpg',
          active: true,
          featured: true
        },
        {
          id: `${id}_p2`,
          restaurantId: id,
          name: 'Entrada artesanal',
          categoryId: `${id}_cat_entradas`,
          price: 16000,
          description: 'Entrada crocante ideal para compartir en mesa o pedir a domicilio.',
          ingredients: 'Receta tradicional de la casa.',
          image: './gallery/cocina-abierta.jpg',
          active: true,
          featured: false
        }
      ]
    : [];

  const keys = getScopedStorageKeys(id);
  saveLocalData(keys.settings, initialSettings);
  saveLocalData(keys.categories, starterCategories);
  saveLocalData(keys.products, starterProducts);
  saveLocalData(keys.dailyMenus, []);
  saveLocalData(keys.orders, []);

  const nextRegistry = saveLocalRestaurants([...loadLocalRestaurants(), profile]);

  const db = getFirestoreDb();
  if (db) {
    await setDoc(doc(db, 'restaurants', id), profile);
    await setDoc(scopedDoc(db, id, 'settings', 'general'), initialSettings);
    await Promise.all(
      starterCategories.map((cat) => setDoc(scopedDoc(db, id, 'categories', cat.id), cat))
    );
    await Promise.all(
      starterProducts.map((prod) => setDoc(scopedDoc(db, id, 'products', prod.id), prod))
    );
  }

  return nextRegistry.find((r) => r.id === id) ?? profile;
}

export async function updateRestaurantProfile(profile: RestaurantProfile): Promise<void> {
  const normalized = normalizeRestaurantProfile(profile);
  const existing = loadLocalRestaurants().filter((r) => r.id !== normalized.id);
  saveLocalRestaurants([...existing, normalized]);

  const db = getFirestoreDb();
  if (db) {
    await setDoc(doc(db, 'restaurants', normalized.id), normalized, { merge: true });
  }
}

export async function updateRestaurantLogo(
  restaurantId: string,
  nextLogo: string
): Promise<void> {
  const cleanId = normalizeRestaurantId(restaurantId);
  const cleanLogo = nextLogo.trim();
  const keys = getScopedStorageKeys(cleanId);
  const currentSettings = getScopedInitialState(cleanId).settings();
  const updatedSettings: RestaurantSettings = {
    ...currentSettings,
    logo: cleanLogo
  };
  saveLocalData(keys.settings, updatedSettings);

  const existingList = loadLocalRestaurants();
  const target = existingList.find((r) => normalizeRestaurantId(r.id) === cleanId);
  if (target) {
    const updatedProfile: RestaurantProfile = {
      ...target,
      logo: cleanLogo
    };
    saveLocalRestaurants([
      ...existingList.filter((r) => normalizeRestaurantId(r.id) !== cleanId),
      updatedProfile
    ]);
  }

  const db = getFirestoreDb();
  if (db) {
    await Promise.all([
      setDoc(doc(db, 'restaurants', cleanId), { logo: cleanLogo }, { merge: true }),
      setDoc(
        scopedDoc(db, cleanId, 'settings', 'general'),
        { logo: cleanLogo },
        { merge: true }
      )
    ]);
  }
}

export async function toggleRestaurantActive(
  restaurantId: string,
  active: boolean
): Promise<void> {
  const cleanId = normalizeRestaurantId(restaurantId);
  const next = loadLocalRestaurants().map((r) =>
    r.id === cleanId ? { ...r, active } : r
  );
  saveLocalRestaurants(next);

  const db = getFirestoreDb();
  if (db) {
    await setDoc(doc(db, 'restaurants', cleanId), { active }, { merge: true });
  }
}

export async function deleteRestaurantProfile(restaurantId: string): Promise<void> {
  const cleanId = normalizeRestaurantId(restaurantId);
  if (cleanId === DEFAULT_RESTAURANT_ID) {
    throw new Error('El restaurante principal no puede eliminarse');
  }

  const next = loadLocalRestaurants().filter((r) => r.id !== cleanId);
  saveLocalRestaurants(next);

  const keys = getScopedStorageKeys(cleanId);
  try {
    Object.values(keys).forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage cleanup errors
  }

  const db = getFirestoreDb();
  if (db) {
    await deleteDoc(doc(db, 'restaurants', cleanId));
  }
}

export function subscribeProducts(
  onData: (products: Product[], fromCloud: boolean) => void,
  onError: (err: string) => void,
  restaurantId: string = DEFAULT_RESTAURANT_ID
): () => void {
  const cleanId = normalizeRestaurantId(restaurantId);
  const initialState = getScopedInitialState(cleanId);
  const keys = getScopedStorageKeys(cleanId);

  const db = getFirestoreDb();
  if (!db) {
    onData(initialState.products(), false);
    return () => {};
  }

  return onSnapshot(
    scopedCollection(db, cleanId, 'products'),
    (snapshot) => {
      if (snapshot.empty) {
        onData(initialState.products(), false);
        return;
      }
      const list: Product[] = scopeRecordsToTenant(
        snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: (data.id as string) || d.id,
            restaurantId: (data.restaurantId as string) || cleanId,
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
        }),
        cleanId
      );
      saveLocalData(keys.products, list);
      onData(list, !snapshot.metadata.fromCache);
    },
    (err) => {
      onError(err.message);
      onData(initialState.products(), false);
    }
  );
}

export function subscribeCategories(
  onData: (categories: Category[]) => void,
  restaurantId: string = DEFAULT_RESTAURANT_ID
): () => void {
  const cleanId = normalizeRestaurantId(restaurantId);
  const initialState = getScopedInitialState(cleanId);
  const keys = getScopedStorageKeys(cleanId);

  const db = getFirestoreDb();
  if (!db) {
    onData(initialState.categories());
    return () => {};
  }

  return onSnapshot(
    scopedCollection(db, cleanId, 'categories'),
    (snapshot) => {
      if (snapshot.empty) {
        onData(initialState.categories());
        return;
      }
      const list: Category[] = scopeRecordsToTenant(
        snapshot.docs
          .map((d) => {
            const data = d.data();
            return {
              id: (data.id as string) || d.id,
              restaurantId: (data.restaurantId as string) || cleanId,
              name: (data.name as string) || '',
              order: Number(data.order ?? 0)
            };
          })
          .sort((a, b) => a.order - b.order),
        cleanId
      );
      saveLocalData(keys.categories, list);
      onData(list);
    },
    () => {
      onData(initialState.categories());
    }
  );
}

export function subscribeDailyMenus(
  onData: (menus: DailyMenu[]) => void,
  restaurantId: string = DEFAULT_RESTAURANT_ID
): () => void {
  const cleanId = normalizeRestaurantId(restaurantId);
  const initialState = getScopedInitialState(cleanId);
  const keys = getScopedStorageKeys(cleanId);

  const db = getFirestoreDb();
  if (!db) {
    onData(initialState.dailyMenus());
    return () => {};
  }

  return onSnapshot(
    scopedCollection(db, cleanId, 'daily_menus'),
    (snapshot) => {
      if (snapshot.empty) {
        onData(initialState.dailyMenus());
        return;
      }
      const list: DailyMenu[] = scopeRecordsToTenant(
        snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: (data.id as string) || d.id,
            restaurantId: (data.restaurantId as string) || cleanId,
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
        }),
        cleanId
      );
      saveLocalData(keys.dailyMenus, list);
      onData(list);
    },
    () => {
      onData(initialState.dailyMenus());
    }
  );
}

function mapOrderData(
  docId: string,
  data: Record<string, unknown>,
  restaurantId: string
): Order {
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
    restaurantId: (data.restaurantId as string) || restaurantId,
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
  onError?: (err: string) => void,
  restaurantId: string = DEFAULT_RESTAURANT_ID
): () => void {
  const cleanId = normalizeRestaurantId(restaurantId);
  const initialState = getScopedInitialState(cleanId);
  const keys = getScopedStorageKeys(cleanId);

  const db = getFirestoreDb();
  if (!db) {
    onData(initialState.orders(), []);
    return () => {};
  }

  let hasInitialSnapshot = false;

  return onSnapshot(
    scopedCollection(db, cleanId, 'orders'),
    (snapshot) => {
      const list: Order[] = scopeRecordsToTenant(
        snapshot.docs
          .map((d) => mapOrderData(d.id, d.data() as Record<string, unknown>, cleanId))
          .sort((a, b) => b.createdAt - a.createdAt),
        cleanId
      );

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

      saveLocalData(keys.orders, list);
      onData(list, newlyAdded);
    },
    (err) => {
      onError?.(err.message);
      onData(initialState.orders(), []);
    }
  );
}

export async function refreshOrdersOnce(
  restaurantId: string = DEFAULT_RESTAURANT_ID
): Promise<Order[]> {
  const cleanId = normalizeRestaurantId(restaurantId);
  const initialState = getScopedInitialState(cleanId);
  const keys = getScopedStorageKeys(cleanId);

  const db = getFirestoreDb();
  if (!db) {
    return initialState.orders();
  }
  const snapshot = await getDocs(scopedCollection(db, cleanId, 'orders'));
  const list: Order[] = scopeRecordsToTenant(
    snapshot.docs
      .map((d) => mapOrderData(d.id, d.data() as Record<string, unknown>, cleanId))
      .sort((a, b) => b.createdAt - a.createdAt),
    cleanId
  );
  saveLocalData(keys.orders, list);
  return list;
}

export function subscribeSettings(
  onData: (settings: RestaurantSettings) => void,
  restaurantId: string = DEFAULT_RESTAURANT_ID
): () => void {
  const cleanId = normalizeRestaurantId(restaurantId);
  const initialState = getScopedInitialState(cleanId);
  const keys = getScopedStorageKeys(cleanId);
  const seed = getRestaurantSeedBundle(cleanId);

  const db = getFirestoreDb();
  if (!db) {
    onData(initialState.settings());
    return () => {};
  }

  return onSnapshot(
    scopedDoc(db, cleanId, 'settings', 'general'),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(initialState.settings());
        return;
      }
      const data = snapshot.data();
      const settings: RestaurantSettings = normalizeSettings(
        {
          ...seed.settings,
          ...data,
          deliveryCost: Number(data.deliveryCost ?? seed.settings.deliveryCost),
          tableCount: Number(data.tableCount ?? seed.settings.tableCount),
          payments: Array.isArray(data.payments)
            ? data.payments.map(String)
            : seed.settings.payments,
          weeklySchedule: normalizeWeeklySchedule(data.weeklySchedule)
        },
        seed.settings
      );
      saveLocalData(keys.settings, settings);
      onData(settings);
    },
    () => {
      onData(initialState.settings());
    }
  );
}

export async function refreshProductsOnce(
  restaurantId: string = DEFAULT_RESTAURANT_ID
): Promise<Product[] | null> {
  const cleanId = normalizeRestaurantId(restaurantId);
  const initialState = getScopedInitialState(cleanId);
  const keys = getScopedStorageKeys(cleanId);

  const db = getFirestoreDb();
  if (!db) return initialState.products();
  const snapshot = await getDocs(scopedCollection(db, cleanId, 'products'));
  if (snapshot.empty) return null;
  const list: Product[] = scopeRecordsToTenant(
    snapshot.docs.map((d) => {
      const data = d.data();
      return {
        id: (data.id as string) || d.id,
        restaurantId: (data.restaurantId as string) || cleanId,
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
    }),
    cleanId
  );
  saveLocalData(keys.products, list);
  return list;
}

export async function saveProduct(
  product: Product,
  restaurantId: string = DEFAULT_RESTAURANT_ID
): Promise<void> {
  const cleanId = normalizeRestaurantId(restaurantId);
  const initialState = getScopedInitialState(cleanId);
  const keys = getScopedStorageKeys(cleanId);

  const id = product.id.trim() || `p_${Date.now()}`;
  const finalProduct: Product = {
    ...product,
    id,
    restaurantId: cleanId,
    stock: normalizeStock(product.stock),
    lowStockThreshold: normalizeLowStockThreshold(product.lowStockThreshold)
  };
  const current = initialState.products().filter((p) => p.id !== id);
  saveLocalData(keys.products, [...current, finalProduct]);

  const db = getFirestoreDb();
  if (db) {
    await setDoc(scopedDoc(db, cleanId, 'products', id), finalProduct);
  }
}

export async function deleteProduct(
  productId: string,
  restaurantId: string = DEFAULT_RESTAURANT_ID
): Promise<void> {
  const cleanId = normalizeRestaurantId(restaurantId);
  const initialState = getScopedInitialState(cleanId);
  const keys = getScopedStorageKeys(cleanId);

  const next = initialState.products().filter((p) => p.id !== productId);
  saveLocalData(keys.products, next);

  const db = getFirestoreDb();
  if (db) {
    await deleteDoc(scopedDoc(db, cleanId, 'products', productId));
  }
}

export async function toggleProductField(
  productId: string,
  field: 'active' | 'featured',
  nextValue: boolean,
  restaurantId: string = DEFAULT_RESTAURANT_ID
): Promise<void> {
  const cleanId = normalizeRestaurantId(restaurantId);
  const initialState = getScopedInitialState(cleanId);
  const keys = getScopedStorageKeys(cleanId);

  const next = initialState
    .products()
    .map((p) => (p.id === productId ? { ...p, [field]: nextValue } : p));
  saveLocalData(keys.products, next);

  const db = getFirestoreDb();
  if (db) {
    await updateDoc(scopedDoc(db, cleanId, 'products', productId), { [field]: nextValue });
  }
}

export async function saveCategory(
  category: Category,
  restaurantId: string = DEFAULT_RESTAURANT_ID
): Promise<void> {
  const cleanId = normalizeRestaurantId(restaurantId);
  const initialState = getScopedInitialState(cleanId);
  const keys = getScopedStorageKeys(cleanId);

  const id = category.id.trim() || `cat_${Date.now()}`;
  const finalCategory: Category = { ...category, id, restaurantId: cleanId };
  const current = initialState.categories().filter((c) => c.id !== id);
  saveLocalData(
    keys.categories,
    [...current, finalCategory].sort((a, b) => a.order - b.order)
  );

  const db = getFirestoreDb();
  if (db) {
    await setDoc(scopedDoc(db, cleanId, 'categories', id), finalCategory);
  }
}

export async function deleteCategory(
  categoryId: string,
  restaurantId: string = DEFAULT_RESTAURANT_ID
): Promise<void> {
  const cleanId = normalizeRestaurantId(restaurantId);
  const initialState = getScopedInitialState(cleanId);
  const keys = getScopedStorageKeys(cleanId);

  const next = initialState.categories().filter((c) => c.id !== categoryId);
  saveLocalData(keys.categories, next);

  const db = getFirestoreDb();
  if (db) {
    await deleteDoc(scopedDoc(db, cleanId, 'categories', categoryId));
  }
}

export async function saveDailyMenu(
  menu: DailyMenu,
  restaurantId: string = DEFAULT_RESTAURANT_ID
): Promise<void> {
  const cleanId = normalizeRestaurantId(restaurantId);
  const initialState = getScopedInitialState(cleanId);
  const keys = getScopedStorageKeys(cleanId);

  const id = menu.id.trim() || `m_${Date.now()}`;
  const finalMenu: DailyMenu = { ...menu, id, restaurantId: cleanId };
  const current = initialState.dailyMenus().filter((m) => m.id !== id);
  saveLocalData(keys.dailyMenus, [finalMenu, ...current]);

  const db = getFirestoreDb();
  if (db) {
    await setDoc(scopedDoc(db, cleanId, 'daily_menus', id), finalMenu);
  }
}

export async function deleteDailyMenu(
  menuId: string,
  restaurantId: string = DEFAULT_RESTAURANT_ID
): Promise<void> {
  const cleanId = normalizeRestaurantId(restaurantId);
  const initialState = getScopedInitialState(cleanId);
  const keys = getScopedStorageKeys(cleanId);

  const next = initialState.dailyMenus().filter((m) => m.id !== menuId);
  saveLocalData(keys.dailyMenus, next);

  const db = getFirestoreDb();
  if (db) {
    await deleteDoc(scopedDoc(db, cleanId, 'daily_menus', menuId));
  }
}

export async function saveSettings(
  settings: RestaurantSettings,
  restaurantId: string = DEFAULT_RESTAURANT_ID
): Promise<void> {
  const cleanId = normalizeRestaurantId(restaurantId);
  const keys = getScopedStorageKeys(cleanId);
  const seed = getRestaurantSeedBundle(cleanId);

  const normalized = normalizeSettings(settings, seed.settings);
  saveLocalData(keys.settings, normalized);

  const currentList = loadLocalRestaurants();
  const baseProfile =
    currentList.find((r) => r.id === cleanId) ?? seed.profile;
  const syncedProfile = syncProfileFromSettings(baseProfile, normalized);
  saveLocalRestaurants([
    ...currentList.filter((r) => r.id !== cleanId),
    syncedProfile
  ]);

  const db = getFirestoreDb();
  if (db) {
    await setDoc(scopedDoc(db, cleanId, 'settings', 'general'), normalized);
    await setDoc(doc(db, 'restaurants', cleanId), syncedProfile, { merge: true });
  }
}

export async function createOrder(
  params: {
    customer: string;
    phone: string;
    deliveryType: 'domicilio' | 'recoger' | 'mesa';
    tableNumber?: number | null;
    address: string;
    paymentMethod: string;
    notes: string;
    cartItems: CartItem[];
    deliveryCost: number;
  },
  restaurantId: string = DEFAULT_RESTAURANT_ID
): Promise<Order> {
  const cleanId = normalizeRestaurantId(restaurantId);
  const initialState = getScopedInitialState(cleanId);
  const keys = getScopedStorageKeys(cleanId);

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
    restaurantId: cleanId,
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

  const current = initialState.orders();
  saveLocalData(keys.orders, [order, ...current]);

  const db = getFirestoreDb();
  if (db) {
    await setDoc(scopedDoc(db, cleanId, 'orders', order.id), order);
  }

  return order;
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  currentOrder?: Order,
  restaurantId: string = DEFAULT_RESTAURANT_ID
): Promise<void> {
  const cleanId = normalizeRestaurantId(restaurantId);
  const initialState = getScopedInitialState(cleanId);
  const keys = getScopedStorageKeys(cleanId);

  const existingOrders = initialState.orders();
  const target =
    currentOrder ?? existingOrders.find((o) => o.id === orderId);
  const nextHistory = target
    ? appendStatusHistory(target, status)
    : [{ status, changedAt: Date.now() }];

  const next = existingOrders.map((o) =>
    o.id === orderId ? { ...o, status, statusHistory: nextHistory } : o
  );
  saveLocalData(keys.orders, next);

  const db = getFirestoreDb();
  if (db) {
    await setDoc(
      scopedDoc(db, cleanId, 'orders', orderId),
      {
        ...(target ?? { id: orderId }),
        status,
        statusHistory: nextHistory
      },
      { merge: true }
    );
  }
}

export async function deleteOrder(
  orderId: string,
  restaurantId: string = DEFAULT_RESTAURANT_ID
): Promise<void> {
  const cleanId = normalizeRestaurantId(restaurantId);
  const initialState = getScopedInitialState(cleanId);
  const keys = getScopedStorageKeys(cleanId);

  const next = initialState.orders().filter((o) => o.id !== orderId);
  saveLocalData(keys.orders, next);

  const db = getFirestoreDb();
  if (db) {
    await deleteDoc(scopedDoc(db, cleanId, 'orders', orderId));
  }
}

export async function fetchRestaurantAdminPin(
  restaurantId: string = DEFAULT_RESTAURANT_ID
): Promise<string> {
  const cleanId = normalizeRestaurantId(restaurantId);
  const localSettings = getScopedInitialState(cleanId).settings();
  const db = getFirestoreDb();

  if (db) {
    try {
      const snapshot = await getDoc(scopedDoc(db, cleanId, 'settings', 'general'));
      if (snapshot.exists()) {
        const data = snapshot.data();
        const cloudPin = typeof data.adminPin === 'string' ? data.adminPin.trim() : '';
        if (cloudPin) {
          return cloudPin;
        }
      }
    } catch {
      // Fallback to local settings PIN for this specific restaurantId
    }
  }

  const localPin = localSettings.adminPin.trim();
  if (localPin) return localPin;
  const seedPin = getRestaurantSeedBundle(cleanId).settings.adminPin.trim();
  return seedPin;
}

export async function updateRestaurantAdminPin(
  restaurantId: string,
  nextPin: string,
  baseSettings?: RestaurantSettings
): Promise<void> {
  const cleanId = normalizeRestaurantId(restaurantId);
  const cleanPin = nextPin.trim();
  if (cleanPin.length < 4) {
    throw new Error('La contraseña debe tener al menos 4 caracteres');
  }

  const currentSettings = baseSettings ?? getScopedInitialState(cleanId).settings();
  const updated: RestaurantSettings = {
    ...currentSettings,
    adminPin: cleanPin
  };
  await saveSettings(updated, cleanId);
}

export function loadLocalSuperAdminPin(): string {
  const raw = loadLocalData<string>(PLATFORM_PIN_STORAGE_KEY, '');
  return raw && raw.trim().length >= 4 ? raw.trim() : DEFAULT_SUPER_ADMIN_PIN;
}

export async function fetchSuperAdminPin(): Promise<string> {
  const localPin = loadLocalSuperAdminPin();
  const db = getFirestoreDb();
  if (!db) return localPin;

  try {
    const snapshot = await getDoc(doc(db, 'platform', 'config'));
    if (snapshot.exists()) {
      const data = snapshot.data();
      const cloudPin =
        typeof data.superAdminPin === 'string' ? data.superAdminPin.trim() : '';
      if (cloudPin.length >= 4) {
        saveLocalData(PLATFORM_PIN_STORAGE_KEY, cloudPin);
        return cloudPin;
      }
    }
  } catch {
    // Fallback to local platform PIN
  }
  return localPin;
}

export async function saveSuperAdminPin(nextPin: string): Promise<void> {
  const cleanPin = nextPin.trim();
  if (cleanPin.length < 4) {
    throw new Error('La contraseña maestra debe tener al menos 4 caracteres');
  }
  saveLocalData(PLATFORM_PIN_STORAGE_KEY, cleanPin);

  const db = getFirestoreDb();
  if (db) {
    await setDoc(
      doc(db, 'platform', 'config'),
      { superAdminPin: cleanPin, updatedAt: Date.now() },
      { merge: true }
    );
  }
}

export function subscribeAllPublishedCatalogs(
  restaurants: readonly RestaurantProfile[],
  onData: (entries: PublishedCatalogEntry[]) => void
): () => void {
  const activeRestaurants = restaurants.filter((r) => r.active);
  const catalogs: Record<string, RestaurantCatalogSnapshot> = {};

  for (const rest of activeRestaurants) {
    const initial = getScopedInitialState(rest.id);
    catalogs[rest.id] = {
      products: initial.products(),
      dailyMenus: initial.dailyMenus()
    };
  }

  const emit = () => {
    onData(buildPublishedCatalogEntries(activeRestaurants, catalogs));
  };

  emit();

  const db = getFirestoreDb();
  if (!db || activeRestaurants.length === 0) {
    return () => {};
  }

  const unsubscribers: Array<() => void> = [];

  for (const rest of activeRestaurants) {
    const cleanId = normalizeRestaurantId(rest.id);
    const initial = getScopedInitialState(cleanId);

    const unsubProd = onSnapshot(
      scopedCollection(db, cleanId, 'products'),
      (snapshot) => {
        if (snapshot.empty) {
          catalogs[cleanId] = {
            ...catalogs[cleanId],
            products: initial.products()
          };
        } else {
          catalogs[cleanId] = {
            ...catalogs[cleanId],
            products: scopeRecordsToTenant(
              snapshot.docs.map((d) => {
                const data = d.data();
                return {
                  id: (data.id as string) || d.id,
                  restaurantId: (data.restaurantId as string) || cleanId,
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
              }),
              cleanId
            )
          };
        }
        emit();
      },
      () => {
        // Keep cached/local products if permission/network hiccup
      }
    );

    const unsubDaily = onSnapshot(
      scopedCollection(db, cleanId, 'daily_menus'),
      (snapshot) => {
        if (snapshot.empty) {
          catalogs[cleanId] = {
            ...catalogs[cleanId],
            dailyMenus: initial.dailyMenus()
          };
        } else {
          catalogs[cleanId] = {
            ...catalogs[cleanId],
            dailyMenus: scopeRecordsToTenant(
              snapshot.docs.map((d) => {
                const data = d.data();
                return {
                  id: (data.id as string) || d.id,
                  restaurantId: (data.restaurantId as string) || cleanId,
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
              }),
              cleanId
            )
          };
        }
        emit();
      },
      () => {
        // Keep cached/local daily menus
      }
    );

    unsubscribers.push(unsubProd, unsubDaily);
  }

  return () => {
    for (const unsub of unsubscribers) {
      unsub();
    }
  };
}

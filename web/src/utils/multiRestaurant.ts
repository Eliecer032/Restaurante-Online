import type {
  DailyMenu,
  Product,
  PublishedCatalogEntry,
  RestaurantProfile,
  RestaurantSettings
} from '../types/models';

export const DEFAULT_RESTAURANT_ID = 'default';
export const DEFAULT_SUPER_ADMIN_PIN = '9999';
export const RESTAURANTS_STORAGE_KEY = 'ro_web_restaurants';
export const ACTIVE_RESTAURANT_STORAGE_KEY = 'ro_web_active_restaurant_id';
export const PLATFORM_PIN_STORAGE_KEY = 'ro_web_super_admin_pin';

export interface ScopedStorageKeys {
  products: string;
  categories: string;
  dailyMenus: string;
  orders: string;
  settings: string;
  cart: string;
  trackedOrderIds: string;
}

export function normalizeRestaurantId(raw?: string | null): string {
  const clean = (raw ?? '').trim().toLowerCase();
  return clean || DEFAULT_RESTAURANT_ID;
}

export function slugifyRestaurantName(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug || 'restaurante';
}

export function generateUniqueRestaurantId(
  name: string,
  existingIds: readonly string[]
): string {
  const existingSet = new Set(
    existingIds.map((id) => id.trim().toLowerCase()).filter(Boolean)
  );
  existingSet.add(DEFAULT_RESTAURANT_ID);

  const base = slugifyRestaurantName(name);
  if (!existingSet.has(base)) {
    return base;
  }

  let suffix = 2;
  while (existingSet.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
}

export function getScopedStorageKeys(restaurantId: string): ScopedStorageKeys {
  const cleanId = normalizeRestaurantId(restaurantId);
  if (cleanId === DEFAULT_RESTAURANT_ID) {
    return {
      products: 'ro_web_products',
      categories: 'ro_web_categories',
      dailyMenus: 'ro_web_daily_menus',
      orders: 'ro_web_orders',
      settings: 'ro_web_settings',
      cart: 'ro_web_cart',
      trackedOrderIds: 'ro_web_tracked_order_ids'
    };
  }
  const prefix = `ro_web_${cleanId}`;
  return {
    products: `${prefix}_products`,
    categories: `${prefix}_categories`,
    dailyMenus: `${prefix}_daily_menus`,
    orders: `${prefix}_orders`,
    settings: `${prefix}_settings`,
    cart: `${prefix}_cart`,
    trackedOrderIds: `${prefix}_tracked_order_ids`
  };
}

export function resolveRestaurantFromList(
  restaurants: readonly RestaurantProfile[],
  requestedSlugOrId?: string | null,
  allowInactive = false
): RestaurantProfile | null {
  if (restaurants.length === 0) return null;

  const cleanRequested = (requestedSlugOrId ?? '').trim().toLowerCase();
  if (cleanRequested) {
    const matched = restaurants.find(
      (r) =>
        (r.id.toLowerCase() === cleanRequested || r.slug.toLowerCase() === cleanRequested) &&
        (allowInactive || r.active)
    );
    if (matched) return matched;
  }

  const defaultEntry = restaurants.find(
    (r) => r.id === DEFAULT_RESTAURANT_ID && (allowInactive || r.active)
  );
  if (defaultEntry) return defaultEntry;

  const firstActive = restaurants.find((r) => r.active);
  return firstActive ?? restaurants[0] ?? null;
}

export function filterRestaurants(
  restaurants: readonly RestaurantProfile[],
  query: string,
  includeInactive = false
): RestaurantProfile[] {
  const cleanQuery = query.trim().toLowerCase();
  return restaurants.filter((restaurant) => {
    if (!includeInactive && !restaurant.active) return false;
    if (!cleanQuery) return true;
    const haystack = [
      restaurant.name,
      restaurant.tagline,
      restaurant.cuisineType,
      restaurant.address,
      restaurant.slug
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(cleanQuery);
  });
}

export function readRequestedRestaurantFromUrl(search: string): string | null {
  try {
    const params = new URLSearchParams(search);
    const val = params.get('r') || params.get('restaurant');
    return val ? val.trim() : null;
  } catch {
    return null;
  }
}

export function readAdminIntentFromUrl(search: string): {
  restaurantSlug: string | null;
  openAdmin: boolean;
} {
  try {
    const params = new URLSearchParams(search);
    const slug = params.get('r') || params.get('restaurant');
    const adminParam = params.get('admin');
    const openAdmin = adminParam === '1' || adminParam === 'true';
    return {
      restaurantSlug: slug ? slug.trim() : null,
      openAdmin
    };
  } catch {
    return { restaurantSlug: null, openAdmin: false };
  }
}

export function buildRestaurantShareUrl(
  baseHref: string,
  restaurantSlugOrId: string
): string {
  try {
    const url = new URL(baseHref);
    const clean = (restaurantSlugOrId || '').trim();
    url.searchParams.delete('restaurant');
    url.searchParams.delete('admin');
    if (!clean || clean === DEFAULT_RESTAURANT_ID) {
      url.searchParams.delete('r');
    } else {
      url.searchParams.set('r', clean);
    }
    return url.toString();
  } catch {
    return baseHref;
  }
}

export function buildRestaurantAdminLoginUrl(
  baseHref: string,
  restaurantSlugOrId: string
): string {
  try {
    const url = new URL(buildRestaurantShareUrl(baseHref, restaurantSlugOrId));
    url.searchParams.set('admin', '1');
    return url.toString();
  } catch {
    return baseHref;
  }
}

export function syncProfileFromSettings(
  profile: RestaurantProfile,
  settings: RestaurantSettings
): RestaurantProfile {
  return {
    ...profile,
    name: settings.name.trim() || profile.name,
    tagline: settings.tagline.trim() || profile.tagline,
    logo: settings.logo,
    coverImage: settings.heroImage.trim() || profile.coverImage,
    address: settings.address.trim() || profile.address,
    phone: settings.phone.trim() || profile.phone,
    whatsapp: settings.whatsapp.trim() || profile.whatsapp,
    deliveryCost: Number.isFinite(settings.deliveryCost)
      ? settings.deliveryCost
      : profile.deliveryCost,
    currency: settings.currency.trim() || profile.currency,
    weeklySchedule: settings.weeklySchedule ?? profile.weeklySchedule
  };
}

export function verifyPinMatch(enteredPin: string, expectedPin: string): boolean {
  const cleanEntered = enteredPin.trim();
  const cleanExpected = expectedPin.trim();
  return cleanEntered.length > 0 && cleanExpected.length > 0 && cleanEntered === cleanExpected;
}

export function isSuperAdminRole(role?: 'restaurant' | 'super_admin' | null): boolean {
  return role === 'super_admin';
}

export function resolveManagedRestaurantSummary(
  restaurants: readonly RestaurantProfile[],
  restaurantId: string,
  fallbackName?: string
): { id: string; name: string; active: boolean; logo: string } {
  const cleanId = normalizeRestaurantId(restaurantId);
  const matched = restaurants.find((r) => normalizeRestaurantId(r.id) === cleanId);
  return {
    id: cleanId,
    name: fallbackName?.trim() || matched?.name || cleanId,
    active: matched ? matched.active : true,
    logo: matched?.logo ?? ''
  };
}

export interface PasswordChangeValidationResult {
  valid: boolean;
  error: string | null;
}

export function validateAdminPasswordChange(params: {
  currentEntered: string;
  expectedCurrent: string;
  newPin: string;
  confirmPin: string;
}): PasswordChangeValidationResult {
  const currentEntered = params.currentEntered.trim();
  const expectedCurrent = params.expectedCurrent.trim();
  const newPin = params.newPin.trim();
  const confirmPin = params.confirmPin.trim();

  if (!currentEntered) {
    return { valid: false, error: 'Ingresa tu contraseña actual para confirmar el cambio.' };
  }
  if (!verifyPinMatch(currentEntered, expectedCurrent)) {
    return { valid: false, error: 'La contraseña actual no coincide con la de este restaurante.' };
  }
  if (newPin.length < 4) {
    return { valid: false, error: 'La nueva contraseña debe tener al menos 4 caracteres.' };
  }
  if (newPin !== confirmPin) {
    return { valid: false, error: 'La confirmación no coincide con la nueva contraseña.' };
  }
  if (newPin === expectedCurrent) {
    return { valid: false, error: 'La nueva contraseña debe ser diferente a la actual.' };
  }
  return { valid: true, error: null };
}

export function buildSupportDiagnosticsText(params: {
  restaurantId: string;
  restaurantName: string;
  email?: string;
  storefrontUrl?: string;
  adminLoginUrl?: string;
  cloudSynced?: boolean;
}): string {
  const cleanId = normalizeRestaurantId(params.restaurantId);
  const lines = [
    `Restaurante: ${params.restaurantName.trim() || cleanId}`,
    `ID Único: ${cleanId}`,
    `Cuenta / Email: ${params.email?.trim() || 'No registrado'}`,
    `Sincronización: ${params.cloudSynced ? 'Firestore Nube' : 'Modo Local'}`
  ];
  if (params.storefrontUrl) {
    lines.push(`Espacio público: ${params.storefrontUrl}`);
  }
  if (params.adminLoginUrl) {
    lines.push(`Acceso admin: ${params.adminLoginUrl}`);
  }
  return lines.join('\n');
}

export function selectIsolatedTenantItems<T extends { restaurantId?: string }>(
  loadedRestaurantId: string,
  targetRestaurantId: string,
  items: readonly T[],
  fallbackItems: readonly T[] = []
): T[] {
  const cleanLoaded = normalizeRestaurantId(loadedRestaurantId);
  const cleanTarget = normalizeRestaurantId(targetRestaurantId);
  const source = cleanLoaded === cleanTarget ? items : fallbackItems;
  return source.filter((item) => {
    if (!item.restaurantId) return true;
    return normalizeRestaurantId(item.restaurantId) === cleanTarget;
  });
}

export interface RestaurantCatalogSnapshot {
  products: Product[];
  dailyMenus: DailyMenu[];
}

export function buildPublishedCatalogEntries(
  restaurants: readonly RestaurantProfile[],
  catalogsByRestaurant: Record<string, RestaurantCatalogSnapshot>
): PublishedCatalogEntry[] {
  const activeRestaurants = restaurants.filter((r) => r.active);
  const perRestaurantBuckets: PublishedCatalogEntry[][] = [];

  for (const restaurant of activeRestaurants) {
    const catalog = catalogsByRestaurant[restaurant.id];
    if (!catalog) continue;

    const entries: PublishedCatalogEntry[] = [];

    for (const menu of catalog.dailyMenus) {
      if (!menu.available) continue;
      const summaryParts = [menu.proteina, menu.sopa, menu.acompanamientos]
        .map((s) => s.trim())
        .filter(Boolean);
      entries.push({
        key: `${restaurant.id}::daily::${menu.id}`,
        kind: 'daily_menu',
        restaurant,
        title: menu.name,
        subtitle:
          summaryParts.join(' · ') ||
          'Menú completo del día preparado al momento.',
        image: menu.image.trim() || restaurant.coverImage,
        price: menu.price,
        featured: true,
        dailyMenu: menu
      });
    }

    const activeProducts = catalog.products.filter((p) => p.active);
    const orderedProducts = [
      ...activeProducts.filter((p) => p.featured),
      ...activeProducts.filter((p) => !p.featured)
    ];

    for (const product of orderedProducts) {
      entries.push({
        key: `${restaurant.id}::product::${product.id}`,
        kind: 'product',
        restaurant,
        title: product.name,
        subtitle:
          product.description.trim() ||
          product.ingredients.trim() ||
          'Plato disponible en la carta.',
        image: product.image.trim() || restaurant.coverImage,
        price: product.price,
        featured: Boolean(product.featured),
        product
      });
    }

    if (entries.length > 0) {
      perRestaurantBuckets.push(entries);
    }
  }

  // Round-robin interleave across restaurants so every restaurant's publications appear prominently
  const interleaved: PublishedCatalogEntry[] = [];
  const maxBucketLen = perRestaurantBuckets.reduce(
    (max, bucket) => Math.max(max, bucket.length),
    0
  );

  for (let i = 0; i < maxBucketLen; i += 1) {
    for (const bucket of perRestaurantBuckets) {
      if (i < bucket.length) {
        interleaved.push(bucket[i]);
      }
    }
  }

  return interleaved;
}

export function filterPublishedCatalogEntries(
  entries: readonly PublishedCatalogEntry[],
  restaurantFilterId: string,
  kindFilter: 'all' | 'product' | 'daily_menu',
  query: string
): PublishedCatalogEntry[] {
  const cleanQuery = query.trim().toLowerCase();
  return entries.filter((entry) => {
    if (restaurantFilterId !== 'all' && entry.restaurant.id !== restaurantFilterId) {
      return false;
    }
    if (kindFilter !== 'all' && entry.kind !== kindFilter) {
      return false;
    }
    if (!cleanQuery) return true;
    const haystack = [
      entry.title,
      entry.subtitle,
      entry.restaurant.name,
      entry.restaurant.cuisineType
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(cleanQuery);
  });
}


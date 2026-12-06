import type { RestaurantProfile, RestaurantSettings } from '../types/models';

export const DEFAULT_RESTAURANT_ID = 'default';
export const RESTAURANTS_STORAGE_KEY = 'ro_web_restaurants';
export const ACTIVE_RESTAURANT_STORAGE_KEY = 'ro_web_active_restaurant_id';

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

export function buildRestaurantShareUrl(
  baseHref: string,
  restaurantSlugOrId: string
): string {
  try {
    const url = new URL(baseHref);
    const clean = (restaurantSlugOrId || '').trim();
    url.searchParams.delete('restaurant');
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

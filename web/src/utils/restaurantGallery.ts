import type { Product, RestaurantSettings } from '../types/models';

export type GalleryCategory = 'all' | 'plato' | 'ambiente';

export interface GalleryItem {
  id: string;
  title: string;
  subtitle: string;
  category: 'plato' | 'ambiente';
  image: string;
  badge: string;
  product?: Product;
}

const CURATED_AMBIENCE_ITEMS: GalleryItem[] = [
  {
    id: 'gallery-ambiente-salon',
    title: 'Salón Principal',
    subtitle:
      'Iluminación cálida, madera artesanal y detalles botánicos para disfrutar cada encuentro.',
    category: 'ambiente',
    image: './gallery/salon-principal.jpg',
    badge: 'Ambiente del local'
  },
  {
    id: 'gallery-ambiente-terraza',
    title: 'Terraza al Atardecer',
    subtitle:
      'Espacio al aire libre bajo luces cálidas, perfecto para compartir en familia o con amigos.',
    category: 'ambiente',
    image: './gallery/terraza-nocturna.jpg',
    badge: 'Terraza & Veladas'
  },
  {
    id: 'gallery-ambiente-cocina',
    title: 'Cocina Abierta',
    subtitle:
      'Cortes y recetas preparadas al instante a la vista de nuestros comensales.',
    category: 'ambiente',
    image: './gallery/cocina-abierta.jpg',
    badge: 'Cocina en vivo'
  },
  {
    id: 'gallery-ambiente-mesa',
    title: 'Experiencia en Mesa',
    subtitle:
      'Servicio atento y montaje artesanal con nuestros platos más representativos de la casa.',
    category: 'ambiente',
    image: './gallery/mesa-gourmet.jpg',
    badge: 'Mesa servida'
  }
];

export function wrapGalleryIndex(index: number, total: number): number {
  if (total <= 0) return 0;
  return ((index % total) + total) % total;
}

export function buildRestaurantGalleryItems(
  products: Product[],
  settings: RestaurantSettings
): GalleryItem[] {
  const seenUrls = new Set<string>();

  const activeWithImage = products.filter(
    (product) => product.active && product.image.trim().length > 0
  );
  const featuredDishes = activeWithImage.filter((p) => p.featured);
  const regularDishes = activeWithImage.filter((p) => !p.featured);

  const dishItems: GalleryItem[] = [];
  for (const product of [...featuredDishes, ...regularDishes]) {
    const cleanUrl = product.image.trim();
    if (seenUrls.has(cleanUrl)) continue;
    seenUrls.add(cleanUrl);
    dishItems.push({
      id: `gallery-dish-${product.id}`,
      title: product.name,
      subtitle:
        product.description.trim() ||
        product.ingredients.trim() ||
        'Plato de nuestra carta preparado al momento.',
      category: 'plato',
      image: cleanUrl,
      badge: product.featured ? 'Plato destacado' : 'Plato principal',
      product
    });
  }

  const ambienteItems: GalleryItem[] = [];
  for (const item of CURATED_AMBIENCE_ITEMS) {
    if (seenUrls.has(item.image)) continue;
    seenUrls.add(item.image);
    ambienteItems.push(item);
  }

  const extraAmbience: Array<{
    id: string;
    title: string;
    subtitle: string;
    image: string;
    badge: string;
  }> = [
    {
      id: 'gallery-ambiente-hero',
      title: settings.name || 'Nuestro Restaurante',
      subtitle: settings.tagline || 'Cocina de autor con alma casera y ambiente acogedor.',
      image: settings.heroImage?.trim() ?? '',
      badge: 'Vista principal'
    },
    {
      id: 'gallery-ambiente-about',
      title: 'Hospitalidad & Detalles',
      subtitle:
        settings.description ||
        'Espacios diseñados para vivir una experiencia gastronómica memorable.',
      image: settings.aboutImage?.trim() ?? '',
      badge: 'Ambiente del local'
    }
  ];

  for (const extra of extraAmbience) {
    if (!extra.image || seenUrls.has(extra.image)) continue;
    seenUrls.add(extra.image);
    ambienteItems.push({
      id: extra.id,
      title: extra.title,
      subtitle: extra.subtitle,
      category: 'ambiente',
      image: extra.image,
      badge: extra.badge
    });
  }

  // Interleave dishes and restaurant ambiance for a balanced showcase
  const combined: GalleryItem[] = [];
  const maxLen = Math.max(dishItems.length, ambienteItems.length);
  for (let i = 0; i < maxLen; i += 1) {
    if (i < dishItems.length) combined.push(dishItems[i]);
    if (i < ambienteItems.length) combined.push(ambienteItems[i]);
  }

  return combined;
}

export function filterGalleryItems(
  items: GalleryItem[],
  category: GalleryCategory
): GalleryItem[] {
  if (category === 'all') return items;
  return items.filter((item) => item.category === category);
}

export function getProgressiveSlideIndices(
  activeIndex: number,
  total: number,
  radius = 1
): number[] {
  if (total <= 0) return [];
  const safeActive = wrapGalleryIndex(activeIndex, total);
  const clampedRadius = Math.max(0, Math.floor(radius));
  const indices = new Set<number>([safeActive]);

  for (let offset = 1; offset <= clampedRadius; offset += 1) {
    indices.add(wrapGalleryIndex(safeActive - offset, total));
    indices.add(wrapGalleryIndex(safeActive + offset, total));
  }

  return Array.from(indices);
}

export function shouldLoadGalleryImage(
  hasEnteredViewport: boolean,
  index: number,
  hydratedIndices: ReadonlySet<number>,
  activeWindowIndices: readonly number[]
): boolean {
  if (!hasEnteredViewport) return false;
  return hydratedIndices.has(index) || activeWindowIndices.includes(index);
}

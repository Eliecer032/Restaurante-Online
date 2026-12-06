import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildRestaurantGalleryItems,
  filterGalleryItems,
  getProgressiveSlideIndices,
  shouldLoadGalleryImage,
  wrapGalleryIndex
} from '../src/utils/restaurantGallery.ts';

const baseSettings = {
  name: 'Brasa Naranja',
  tagline: 'Fuego y sabor artesanal',
  description: 'Cocina abierta con ingredientes frescos.',
  logo: '',
  heroImage: 'https://example.com/hero.jpg',
  aboutImage: 'https://example.com/about.jpg',
  phone: '123',
  whatsapp: '123',
  address: 'Calle 1',
  hours: '12-22',
  email: 'a@b.com',
  deliveryCost: 0,
  currency: '$',
  payments: [],
  instagram: '',
  facebook: '',
  tiktok: '',
  adminPin: '0000',
  tableCount: 6
};

test('buildRestaurantGalleryItems combines featured dishes, curated ambiance, and settings images without duplicate URLs', () => {
  const products = [
    {
      id: 'p1',
      name: 'Pasta',
      categoryId: 'c1',
      price: 25,
      description: 'Pasta fresca',
      ingredients: 'Tomate',
      image: 'https://example.com/pasta.jpg',
      active: true,
      featured: false
    },
    {
      id: 'p2',
      name: 'Lomo Estrella',
      categoryId: 'c1',
      price: 45,
      description: 'Corte a la brasa',
      ingredients: 'Res',
      image: 'https://example.com/lomo.jpg',
      active: true,
      featured: true
    },
    {
      id: 'p3',
      name: 'Duplicado',
      categoryId: 'c1',
      price: 30,
      description: 'Misma foto',
      ingredients: 'Res',
      image: 'https://example.com/lomo.jpg',
      active: true,
      featured: false
    },
    {
      id: 'p4',
      name: 'Inactivo',
      categoryId: 'c1',
      price: 15,
      description: 'Oculto',
      ingredients: '',
      image: 'https://example.com/inactive.jpg',
      active: false,
      featured: true
    }
  ];

  const items = buildRestaurantGalleryItems(products, baseSettings);

  // Check featured dish comes before regular dish
  const dishIds = items.filter((item) => item.category === 'plato').map((item) => item.id);
  assert.deepEqual(dishIds, ['gallery-dish-p2', 'gallery-dish-p1']);

  // Check duplicate and inactive images excluded
  const urls = items.map((item) => item.image);
  assert.equal(new Set(urls).size, urls.length);
  assert.equal(urls.includes('https://example.com/inactive.jpg'), false);
  assert.equal(urls.includes('./gallery/salon-principal.jpg'), true);
  assert.equal(urls.includes('https://example.com/hero.jpg'), true);
});

test('filterGalleryItems separates platos principales and ambiente del local', () => {
  const products = [
    {
      id: 'p1',
      name: 'Salmón',
      categoryId: 'c1',
      price: 40,
      description: '',
      ingredients: 'Salmón',
      image: 'https://example.com/salmon.jpg',
      active: true,
      featured: true
    }
  ];

  const all = buildRestaurantGalleryItems(products, baseSettings);
  const platos = filterGalleryItems(all, 'plato');
  const ambiente = filterGalleryItems(all, 'ambiente');

  assert.equal(platos.length, 1);
  assert.equal(platos[0].title, 'Salmón');
  assert.ok(ambiente.length >= 4);
  assert.equal(all.length, platos.length + ambiente.length);
});

test('getProgressiveSlideIndices and shouldLoadGalleryImage enforce deferred slide hydration', () => {
  assert.equal(wrapGalleryIndex(-1, 6), 5);
  assert.equal(wrapGalleryIndex(6, 6), 0);

  const windowIndices = getProgressiveSlideIndices(0, 8, 1);
  assert.deepEqual(windowIndices, [0, 7, 1]);

  const hydrated = new Set([0]);

  // Before section enters viewport, nothing loads
  assert.equal(shouldLoadGalleryImage(false, 0, hydrated, windowIndices), false);

  // After entering viewport, active + neighbor slides load, far slide (index 4) stays deferred
  assert.equal(shouldLoadGalleryImage(true, 0, hydrated, windowIndices), true);
  assert.equal(shouldLoadGalleryImage(true, 1, hydrated, windowIndices), true);
  assert.equal(shouldLoadGalleryImage(true, 7, hydrated, windowIndices), true);
  assert.equal(shouldLoadGalleryImage(true, 4, hydrated, windowIndices), false);

  // Once previously visited/hydrated, it remains mounted without re-fetching
  hydrated.add(4);
  assert.equal(shouldLoadGalleryImage(true, 4, hydrated, windowIndices), true);
});

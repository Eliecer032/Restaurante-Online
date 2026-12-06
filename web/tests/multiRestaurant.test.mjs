import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildRestaurantShareUrl,
  DEFAULT_RESTAURANT_ID,
  filterRestaurants,
  generateUniqueRestaurantId,
  getScopedStorageKeys,
  readRequestedRestaurantFromUrl,
  resolveRestaurantFromList,
  slugifyRestaurantName,
  syncProfileFromSettings
} from '../src/utils/multiRestaurant.ts';

const sampleRestaurants = [
  {
    id: 'default',
    slug: 'default',
    name: 'Restaurante Online',
    tagline: 'Cocina de autor',
    cuisineType: 'Colombiana',
    logo: '',
    coverImage: '',
    address: 'Calle 10 #25-30',
    phone: '+57 601 555 0134',
    whatsapp: '+573005199637',
    deliveryCost: 6000,
    currency: '$',
    active: true,
    isDefault: true,
    createdAt: 100
  },
  {
    id: 'parrilla-brasa',
    slug: 'parrilla-brasa',
    name: 'La Brasa Urbana',
    tagline: 'Cortes al carbón',
    cuisineType: 'Parrilla',
    logo: '',
    coverImage: '',
    address: 'Av. El Poblado',
    phone: '+57 601 555 0288',
    whatsapp: '+573005199637',
    deliveryCost: 7000,
    currency: '$',
    active: true,
    createdAt: 200
  },
  {
    id: 'sushi-oculto',
    slug: 'sushi-oculto',
    name: 'Sushi Pausado',
    tagline: 'Barra nipona',
    cuisineType: 'Japonesa',
    logo: '',
    coverImage: '',
    address: 'Calle 93',
    phone: '',
    whatsapp: '+573005199637',
    deliveryCost: 5000,
    currency: '$',
    active: false,
    createdAt: 300
  }
];

test('slugifyRestaurantName and generateUniqueRestaurantId create clean unique slugs', () => {
  assert.equal(slugifyRestaurantName('Café & Brasa El Rincón!'), 'cafe-brasa-el-rincon');
  assert.equal(
    generateUniqueRestaurantId('La Brasa Urbana', ['parrilla-brasa']),
    'la-brasa-urbana'
  );
  assert.equal(
    generateUniqueRestaurantId('La Brasa Urbana', ['la-brasa-urbana', 'la-brasa-urbana-2']),
    'la-brasa-urbana-3'
  );
  assert.equal(generateUniqueRestaurantId('default', []), 'default-2');
});

test('getScopedStorageKeys preserves legacy keys for default and isolates tenant keys', () => {
  const defaultKeys = getScopedStorageKeys(DEFAULT_RESTAURANT_ID);
  assert.equal(defaultKeys.products, 'ro_web_products');
  assert.equal(defaultKeys.cart, 'ro_web_cart');
  assert.equal(defaultKeys.trackedOrderIds, 'ro_web_tracked_order_ids');

  const tenantKeys = getScopedStorageKeys('parrilla-brasa');
  assert.equal(tenantKeys.products, 'ro_web_parrilla-brasa_products');
  assert.equal(tenantKeys.cart, 'ro_web_parrilla-brasa_cart');
  assert.equal(tenantKeys.orders, 'ro_web_parrilla-brasa_orders');
  assert.notEqual(tenantKeys.cart, defaultKeys.cart);
});

test('resolveRestaurantFromList handles active resolution, inactive bypass for admin, and fallback', () => {
  assert.equal(resolveRestaurantFromList(sampleRestaurants, 'parrilla-brasa')?.id, 'parrilla-brasa');
  // Inactive restaurant skipped in storefront mode, resolved when allowInactive=true
  assert.equal(resolveRestaurantFromList(sampleRestaurants, 'sushi-oculto', false)?.id, 'default');
  assert.equal(resolveRestaurantFromList(sampleRestaurants, 'sushi-oculto', true)?.id, 'sushi-oculto');
  // Unknown slug falls back to default
  assert.equal(resolveRestaurantFromList(sampleRestaurants, 'inexistente')?.id, 'default');
});

test('URL helpers parse and build ?r= query params cleanly', () => {
  assert.equal(readRequestedRestaurantFromUrl('?r=parrilla-brasa'), 'parrilla-brasa');
  assert.equal(readRequestedRestaurantFromUrl('?restaurant=trattoria-sole'), 'trattoria-sole');
  assert.equal(readRequestedRestaurantFromUrl(''), null);

  assert.equal(
    buildRestaurantShareUrl('https://ejemplo.com/app/', 'parrilla-brasa'),
    'https://ejemplo.com/app/?r=parrilla-brasa'
  );
  assert.equal(
    buildRestaurantShareUrl('https://ejemplo.com/app/?r=parrilla-brasa', 'default'),
    'https://ejemplo.com/app/'
  );
});

test('filterRestaurants filters by query and active status and syncProfileFromSettings updates metadata', () => {
  assert.equal(filterRestaurants(sampleRestaurants, '').length, 2);
  assert.equal(filterRestaurants(sampleRestaurants, '', true).length, 3);
  assert.equal(filterRestaurants(sampleRestaurants, 'carbón').length, 1);

  const updated = syncProfileFromSettings(sampleRestaurants[1], {
    name: 'La Brasa Nueva',
    tagline: 'Fuego vivo',
    description: 'Desc',
    logo: 'https://img/logo.png',
    heroImage: 'https://img/hero.jpg',
    aboutImage: '',
    phone: '999',
    whatsapp: '+573001112233',
    address: 'Nueva Calle 5',
    hours: '12-23',
    email: 'a@b.com',
    deliveryCost: 8500,
    currency: 'USD ',
    payments: ['Efectivo'],
    instagram: '',
    facebook: '',
    tiktok: '',
    adminPin: '2398',
    tableCount: 10
  });

  assert.equal(updated.name, 'La Brasa Nueva');
  assert.equal(updated.logo, 'https://img/logo.png');
  assert.equal(updated.coverImage, 'https://img/hero.jpg');
  assert.equal(updated.deliveryCost, 8500);
});

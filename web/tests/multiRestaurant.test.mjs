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

import {
  buildPublishedCatalogEntries,
  buildRestaurantAdminLoginUrl,
  filterPublishedCatalogEntries,
  readAdminIntentFromUrl,
  selectIsolatedTenantItems,
  verifyPinMatch
} from '../src/utils/multiRestaurant.ts';

test('admin login URL helpers and PIN verification behave accurately', () => {
  assert.equal(verifyPinMatch(' 4521 ', '4521'), true);
  assert.equal(verifyPinMatch('', ''), false);
  assert.equal(verifyPinMatch('2398', ''), false);
  assert.equal(verifyPinMatch('1234', '4521'), false);

  const loginUrl = buildRestaurantAdminLoginUrl(
    'https://ejemplo.com/app/',
    'parrilla-brasa'
  );
  assert.equal(loginUrl, 'https://ejemplo.com/app/?r=parrilla-brasa&admin=1');

  const intent = readAdminIntentFromUrl('?r=parrilla-brasa&admin=1');
  assert.deepEqual(intent, { restaurantSlug: 'parrilla-brasa', openAdmin: true });
});

test('selectIsolatedTenantItems isolates products, orders, and menus strictly by restaurantId', () => {
  const mixedOrders = [
    { id: 'o1', restaurantId: 'parrilla-brasa', code: '1001', total: 50000 },
    { id: 'o2', restaurantId: 'default', code: '1002', total: 30000 },
    { id: 'o3', restaurantId: 'trattoria-sole', code: '1003', total: 42000 }
  ];

  const onlyParrilla = selectIsolatedTenantItems('parrilla-brasa', 'parrilla-brasa', mixedOrders);
  assert.deepEqual(
    onlyParrilla.map((o) => o.id),
    ['o1']
  );

  // If loaded snapshot still belongs to 'default', never leak default records into 'parrilla-brasa'
  const safeDuringSwitch = selectIsolatedTenantItems(
    'default',
    'parrilla-brasa',
    [{ id: 'd1', restaurantId: 'default', code: '9999', total: 90000 }],
    [{ id: 'p1', restaurantId: 'parrilla-brasa', code: '4102', total: 24000 }]
  );
  assert.deepEqual(
    safeDuringSwitch.map((o) => o.id),
    ['p1']
  );

  // If no matching fallback, return empty rather than cross-restaurant leakage
  const safeEmpty = selectIsolatedTenantItems('default', 'trattoria-sole', mixedOrders);
  assert.equal(safeEmpty.length, 0);
});

test('buildPublishedCatalogEntries interleaves active restaurant publications and hides inactive ones', () => {
  const entries = buildPublishedCatalogEntries(sampleRestaurants, {
    default: {
      products: [
        {
          id: 'd1',
          name: 'Lomo Casa',
          categoryId: 'c1',
          price: 42000,
          description: 'Corte suave',
          ingredients: '',
          image: 'https://img/lomo.jpg',
          active: true,
          featured: true
        },
        {
          id: 'd2',
          name: 'Oculto',
          categoryId: 'c1',
          price: 10000,
          description: '',
          ingredients: '',
          image: '',
          active: false,
          featured: true
        }
      ],
      dailyMenus: []
    },
    'parrilla-brasa': {
      products: [
        {
          id: 'b1',
          name: 'Bife Chorizo',
          categoryId: 'c2',
          price: 54000,
          description: 'A la brasa',
          ingredients: '',
          image: 'https://img/bife.jpg',
          active: true,
          featured: true
        }
      ],
      dailyMenus: [
        {
          id: 'm1',
          date: '2026-12-06',
          name: 'Almuerzo Parrillero',
          image: '',
          sopa: 'Consomé',
          principio: '',
          proteina: 'Punta de anca',
          acompanamientos: '',
          ensalada: '',
          bebida: '',
          price: 24000,
          available: true
        }
      ]
    },
    'sushi-oculto': {
      products: [
        {
          id: 's1',
          name: 'Roll oculto',
          categoryId: 'c3',
          price: 30000,
          description: '',
          ingredients: '',
          image: '',
          active: true,
          featured: true
        }
      ],
      dailyMenus: []
    }
  });

  // Inactive restaurant sushi-oculto and inactive dish Oculto must be excluded
  assert.equal(entries.some((e) => e.restaurant.id === 'sushi-oculto'), false);
  assert.equal(entries.some((e) => e.title === 'Oculto'), false);
  assert.equal(entries.length, 3);

  // Interleaved: default #1, parrilla #1, parrilla #2
  assert.equal(entries[0].restaurant.id, 'default');
  assert.equal(entries[1].restaurant.id, 'parrilla-brasa');
  assert.equal(entries[1].kind, 'daily_menu');

  const onlyParrilla = filterPublishedCatalogEntries(entries, 'parrilla-brasa', 'all', '');
  assert.equal(onlyParrilla.length, 2);

  const onlyMenus = filterPublishedCatalogEntries(entries, 'all', 'daily_menu', 'parrillero');
  assert.equal(onlyMenus.length, 1);
  assert.equal(onlyMenus[0].title, 'Almuerzo Parrillero');
});

import {
  buildSupportDiagnosticsText,
  validateAdminPasswordChange
} from '../src/utils/multiRestaurant.ts';

test('validateAdminPasswordChange and buildSupportDiagnosticsText support AdminProfile securely', () => {
  assert.equal(
    validateAdminPasswordChange({
      currentEntered: '',
      expectedCurrent: '2398',
      newPin: '5678',
      confirmPin: '5678'
    }).valid,
    false
  );

  assert.equal(
    validateAdminPasswordChange({
      currentEntered: '0000',
      expectedCurrent: '2398',
      newPin: '5678',
      confirmPin: '5678'
    }).valid,
    false
  );

  assert.equal(
    validateAdminPasswordChange({
      currentEntered: '2398',
      expectedCurrent: '2398',
      newPin: '123',
      confirmPin: '123'
    }).valid,
    false
  );

  assert.equal(
    validateAdminPasswordChange({
      currentEntered: '2398',
      expectedCurrent: '2398',
      newPin: '5678',
      confirmPin: '9999'
    }).valid,
    false
  );

  assert.equal(
    validateAdminPasswordChange({
      currentEntered: '2398',
      expectedCurrent: '2398',
      newPin: '2398',
      confirmPin: '2398'
    }).valid,
    false
  );

  assert.deepEqual(
    validateAdminPasswordChange({
      currentEntered: ' 2398 ',
      expectedCurrent: '2398',
      newPin: ' 7741 ',
      confirmPin: '7741'
    }),
    { valid: true, error: null }
  );

  const diagnostics = buildSupportDiagnosticsText({
    restaurantId: 'parrilla-brasa',
    restaurantName: 'La Brasa Urbana',
    email: 'admin@brasa.co',
    storefrontUrl: 'https://ejemplo.com/?r=parrilla-brasa',
    adminLoginUrl: 'https://ejemplo.com/?r=parrilla-brasa&admin=1',
    cloudSynced: true
  });
  assert.match(diagnostics, /ID Único: parrilla-brasa/);
  assert.match(diagnostics, /La Brasa Urbana/);
  assert.match(diagnostics, /admin@brasa\.co/);
  assert.match(diagnostics, /Firestore Nube/);
});

import {
  isSuperAdminRole,
  resolveManagedRestaurantSummary
} from '../src/utils/multiRestaurant.ts';

test('isSuperAdminRole and resolveManagedRestaurantSummary govern AdminPanel header and dropdown visibility', () => {
  assert.equal(isSuperAdminRole('super_admin'), true);
  assert.equal(isSuperAdminRole('restaurant'), false);
  assert.equal(isSuperAdminRole(null), false);
  assert.equal(isSuperAdminRole(undefined), false);

  const summary = resolveManagedRestaurantSummary(
    sampleRestaurants,
    'parrilla-brasa',
    'La Brasa Urbana'
  );
  assert.deepEqual(summary, {
    id: 'parrilla-brasa',
    name: 'La Brasa Urbana',
    active: true,
    logo: ''
  });

  const inactiveSummary = resolveManagedRestaurantSummary(sampleRestaurants, 'sushi-oculto');
  assert.equal(inactiveSummary.name, 'Sushi Pausado');
  assert.equal(inactiveSummary.active, false);
});

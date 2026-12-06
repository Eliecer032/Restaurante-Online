import type {
  Category,
  DailyMenu,
  Order,
  Product,
  RestaurantProfile,
  RestaurantSettings
} from '../types/models';
import { DEFAULT_RESTAURANT_ID } from '../utils/multiRestaurant';
import { createDefaultWeeklySchedule } from '../utils/restaurantSchedule';
import {
  defaultCategories,
  defaultDailyMenus,
  defaultOrders,
  defaultProducts,
  defaultSettings,
  getTodayString
} from './defaultData';

export interface RestaurantSeedBundle {
  profile: RestaurantProfile;
  settings: RestaurantSettings;
  categories: Category[];
  products: Product[];
  dailyMenus: DailyMenu[];
  orders: Order[];
}

const DEFAULT_PROFILE: RestaurantProfile = {
  id: DEFAULT_RESTAURANT_ID,
  slug: DEFAULT_RESTAURANT_ID,
  name: defaultSettings.name,
  tagline: defaultSettings.tagline,
  cuisineType: 'Cocina de Autor',
  logo: defaultSettings.logo,
  coverImage: defaultSettings.heroImage,
  address: defaultSettings.address,
  phone: defaultSettings.phone,
  whatsapp: defaultSettings.whatsapp,
  deliveryCost: defaultSettings.deliveryCost,
  currency: defaultSettings.currency,
  weeklySchedule: defaultSettings.weeklySchedule,
  active: true,
  isDefault: true,
  createdAt: 1730000000000
};

const PARRILLA_SETTINGS: RestaurantSettings = {
  ...defaultSettings,
  name: 'La Brasa Urbana',
  tagline: 'Parrilla al carbón y cortes madurados',
  description:
    'Especialistas en cortes seleccionados a la parrilla, costillas ahumadas a fuego lento y acompañamientos artesanales en un ambiente urbano y acogedor.',
  logo: '',
  heroImage: './gallery/cocina-abierta.jpg',
  aboutImage: './gallery/salon-principal.jpg',
  phone: '+57 601 555 0288',
  whatsapp: '+573005199637',
  address: 'Av. El Poblado #14-82, Zona Gourmet',
  hours: 'Lunes a domingo: 12:00 - 23:00',
  weeklySchedule: createDefaultWeeklySchedule().map((d) => ({
    ...d,
    openTime: '12:00',
    closeTime: '23:00'
  })),
  email: 'reservas@labrasaurbana.com',
  deliveryCost: 7000,
  currency: '$',
  payments: ['Efectivo', 'Nequi', 'Tarjeta débito/crédito', 'Datafono a domicilio'],
  adminPin: '4102',
  tableCount: 12
};

const PARRILLA_BUNDLE: RestaurantSeedBundle = {
  profile: {
    id: 'parrilla-brasa',
    slug: 'parrilla-brasa',
    name: PARRILLA_SETTINGS.name,
    tagline: PARRILLA_SETTINGS.tagline,
    cuisineType: 'Parrilla & Brasas',
    logo: '',
    coverImage: PARRILLA_SETTINGS.heroImage,
    address: PARRILLA_SETTINGS.address,
    phone: PARRILLA_SETTINGS.phone,
    whatsapp: PARRILLA_SETTINGS.whatsapp,
    deliveryCost: PARRILLA_SETTINGS.deliveryCost,
    currency: PARRILLA_SETTINGS.currency,
    weeklySchedule: PARRILLA_SETTINGS.weeklySchedule,
    active: true,
    isDefault: false,
    createdAt: 1730000100000
  },
  settings: PARRILLA_SETTINGS,
  categories: [
    { id: 'cat_brasa_entradas', name: 'Para picar', order: 1 },
    { id: 'cat_brasa_cortes', name: 'Cortes a la brasa', order: 2 },
    { id: 'cat_brasa_bebidas', name: 'Bebidas y cocteles', order: 3 }
  ],
  products: [
    {
      id: 'brasa_1',
      name: 'Bife de Chorizo 350g',
      categoryId: 'cat_brasa_cortes',
      price: 54000,
      description: 'Corte argentino sellado al carbón con chimichurri de la casa y papa al plomo.',
      ingredients: 'Res madurada 21 días, sal gruesa, chimichurri artesanal, papa sabanera.',
      image:
        'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=900&q=75',
      active: true,
      featured: true
    },
    {
      id: 'brasa_2',
      name: 'Costillas BBQ Ahumadas',
      categoryId: 'cat_brasa_cortes',
      price: 48000,
      description: 'Costillar cocinado 6 horas a baja temperatura con glaseado BBQ de panela y bourbon.',
      ingredients: 'Costilla de cerdo, salsa BBQ artesanal, mazorca asada, ensalada coleslaw.',
      image:
        'https://images.unsplash.com/photo-1529193591184-b1d58069ecdd?auto=format&fit=crop&w=900&q=75',
      active: true,
      featured: true
    },
    {
      id: 'brasa_3',
      name: 'Provoleta Fundida al Orégano',
      categoryId: 'cat_brasa_entradas',
      price: 21000,
      description: 'Queso provolone dorado en sartén de hierro con tomates secos y pan de masa madre.',
      ingredients: 'Queso provolone, orégano fresco, tomate confitado, aceite de oliva.',
      image:
        'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=75',
      active: true,
      featured: false
    },
    {
      id: 'brasa_4',
      name: 'Limonada de Mango Biche',
      categoryId: 'cat_brasa_bebidas',
      price: 11000,
      description: 'Refrescante bebida frappé con mango verde, limón y borde de sal marina.',
      ingredients: 'Mango biche, limón tahití, hielo frappé, sal marina.',
      image:
        'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=900&q=75',
      active: true,
      featured: false
    }
  ],
  dailyMenus: [
    {
      id: 'm_brasa_1',
      date: getTodayString(),
      name: 'Almuerzo Parrillero Ejecutivo',
      image: './gallery/mesa-gourmet.jpg',
      sopa: 'Consomé criollo de res con cilantro',
      principio: 'Arroz tostado con fideos',
      proteina: 'Punta de anca 220g a la parrilla',
      acompanamientos: 'Yuca al vapor y plátano asado',
      ensalada: 'Ensalada fresca de aguacate y tomate cherry',
      bebida: 'Limonada natural de panela',
      price: 24000,
      available: true
    }
  ],
  orders: []
};

const TRATTORIA_SETTINGS: RestaurantSettings = {
  ...defaultSettings,
  name: 'Trattoria del Sole',
  tagline: 'Pastas artesanales y pizza al horno de piedra',
  description:
    'Auténtica cocina italiana elaborada con harinas seleccionadas, fermentación lenta de 48 horas y salsas preparadas cada mañana.',
  logo: '',
  heroImage: './gallery/terraza-nocturna.jpg',
  aboutImage: './gallery/mesa-gourmet.jpg',
  phone: '+57 601 555 0399',
  whatsapp: '+573005199637',
  address: 'Calle 85 #12-40, Zona T',
  hours: 'Martes a domingo: 12:00 - 22:30',
  weeklySchedule: createDefaultWeeklySchedule().map((d) => ({
    ...d,
    enabled: d.dayOfWeek !== 1,
    openTime: '12:00',
    closeTime: '22:30'
  })),
  email: 'ciao@trattoriadelsole.com',
  deliveryCost: 5500,
  currency: '$',
  payments: ['Efectivo', 'Tarjeta débito/crédito', 'Nequi', 'Apple Pay'],
  adminPin: '5204',
  tableCount: 8
};

const TRATTORIA_BUNDLE: RestaurantSeedBundle = {
  profile: {
    id: 'trattoria-sole',
    slug: 'trattoria-sole',
    name: TRATTORIA_SETTINGS.name,
    tagline: TRATTORIA_SETTINGS.tagline,
    cuisineType: 'Italiana Artesanal',
    logo: '',
    coverImage: TRATTORIA_SETTINGS.heroImage,
    address: TRATTORIA_SETTINGS.address,
    phone: TRATTORIA_SETTINGS.phone,
    whatsapp: TRATTORIA_SETTINGS.whatsapp,
    deliveryCost: TRATTORIA_SETTINGS.deliveryCost,
    currency: TRATTORIA_SETTINGS.currency,
    weeklySchedule: TRATTORIA_SETTINGS.weeklySchedule,
    active: true,
    isDefault: false,
    createdAt: 1730000200000
  },
  settings: TRATTORIA_SETTINGS,
  categories: [
    { id: 'cat_trat_antipasti', name: 'Antipasti', order: 1 },
    { id: 'cat_trat_pizzas', name: 'Pizzas Napoletanas', order: 2 },
    { id: 'cat_trat_pastas', name: 'Pastas Frescas', order: 3 },
    { id: 'cat_trat_dolci', name: 'Dolci', order: 4 }
  ],
  products: [
    {
      id: 'trat_1',
      name: 'Pizza Margherita Verace',
      categoryId: 'cat_trat_pizzas',
      price: 36000,
      description: 'Masa madre de 48h horneada a 450°C con tomate San Marzano, fior di latte y albahaca.',
      ingredients: 'Harina 00, tomate San Marzano, mozzarella fior di latte, albahaca, AOVE.',
      image:
        'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=900&q=75',
      active: true,
      featured: true
    },
    {
      id: 'trat_2',
      name: 'Tagliatelle al Ragú Toscano',
      categoryId: 'cat_trat_pastas',
      price: 38000,
      description: 'Cintas de pasta fresca al huevo con cocción lenta de res, vino tinto y parmesano.',
      ingredients: 'Pasta al huevo, ragú de res, vino chianti, romero, parmigiano reggiano.',
      image:
        'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=900&q=75',
      active: true,
      featured: true
    },
    {
      id: 'trat_3',
      name: 'Burrata con Prosciutto y Focaccia',
      categoryId: 'cat_trat_antipasti',
      price: 31000,
      description: 'Burrata cremosa acompañada de láminas de prosciutto crudo, rúgula y focaccia tibia.',
      ingredients: 'Queso burrata, prosciutto di Parma, rúgula, reducción balsámica.',
      image:
        'https://images.unsplash.com/photo-1608897013039-887f21d8c804?auto=format&fit=crop&w=900&q=75',
      active: true,
      featured: false
    },
    {
      id: 'trat_4',
      name: 'Tiramisú Clásico della Nonna',
      categoryId: 'cat_trat_dolci',
      price: 18000,
      description: 'Capas de savoiardi bañados en espresso italiano, crema de mascarpone y cacao amargo.',
      ingredients: 'Queso mascarpone, bizcochos savoiardi, café espresso, cacao.',
      image:
        'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=900&q=75',
      active: true,
      featured: false
    }
  ],
  dailyMenus: [
    {
      id: 'm_trat_1',
      date: getTodayString(),
      name: 'Pranzo Italiano del Día',
      image: './gallery/salon-principal.jpg',
      sopa: 'Minestrone tradicional de vegetales',
      principio: 'Focaccia tibia al romero',
      proteina: 'Lasagna artesanal alla Bolognesa',
      acompanamientos: 'Pan de ajo y queso gratinado',
      ensalada: 'Ensalada caprese con pesto genovés',
      bebida: 'Soda italiana de naranja sanguina',
      price: 26000,
      available: true
    }
  ],
  orders: []
};

export const BUILTIN_RESTAURANT_BUNDLES: Record<string, RestaurantSeedBundle> = {
  [DEFAULT_RESTAURANT_ID]: {
    profile: DEFAULT_PROFILE,
    settings: defaultSettings,
    categories: defaultCategories,
    products: defaultProducts,
    dailyMenus: defaultDailyMenus,
    orders: defaultOrders
  },
  [PARRILLA_BUNDLE.profile.id]: PARRILLA_BUNDLE,
  [TRATTORIA_BUNDLE.profile.id]: TRATTORIA_BUNDLE
};

export const defaultRestaurantProfiles: RestaurantProfile[] = [
  DEFAULT_PROFILE,
  PARRILLA_BUNDLE.profile,
  TRATTORIA_BUNDLE.profile
];

export function getRestaurantSeedBundle(restaurantId: string): RestaurantSeedBundle {
  const existing = BUILTIN_RESTAURANT_BUNDLES[restaurantId];
  if (existing) return existing;

  return {
    profile: {
      id: restaurantId,
      slug: restaurantId,
      name: 'Nuevo Restaurante',
      tagline: 'Cocina fresca al momento',
      cuisineType: 'Restaurante',
      logo: '',
      coverImage: './gallery/salon-principal.jpg',
      address: 'Dirección por configurar',
      phone: '',
      whatsapp: defaultSettings.whatsapp,
      deliveryCost: defaultSettings.deliveryCost,
      currency: defaultSettings.currency,
      weeklySchedule: createDefaultWeeklySchedule(),
      active: true,
      isDefault: false,
      createdAt: Date.now()
    },
    settings: {
      ...defaultSettings,
      name: 'Nuevo Restaurante',
      tagline: 'Cocina fresca al momento',
      heroImage: './gallery/salon-principal.jpg',
      aboutImage: './gallery/cocina-abierta.jpg',
      adminPin: ''
    },
    categories: [{ id: 'cat_principal', name: 'Especialidades', order: 1 }],
    products: [],
    dailyMenus: [],
    orders: []
  };
}

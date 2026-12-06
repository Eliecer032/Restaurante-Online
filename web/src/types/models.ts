export interface Category {
  id: string;
  name: string;
  order: number;
}

export interface Product {
  id: string;
  name: string;
  categoryId: string;
  price: number;
  description: string;
  ingredients: string;
  image: string;
  active: boolean;
  featured: boolean;
  stock?: number | null;
  lowStockThreshold?: number;
}

export interface DailyMenu {
  id: string;
  date: string;
  name: string;
  image: string;
  sopa: string;
  principio: string;
  proteina: string;
  acompanamientos: string;
  ensalada: string;
  bebida: string;
  price: number;
  available: boolean;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export type OrderStatus =
  | 'PENDIENTE'
  | 'CONFIRMADO'
  | 'PREPARACION'
  | 'CAMINO'
  | 'ENTREGADO'
  | 'CANCELADO';

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; badgeClass: string }> = {
  PENDIENTE: { label: 'Pendiente', badgeClass: 'status-pending' },
  CONFIRMADO: { label: 'Confirmado', badgeClass: 'status-confirmed' },
  PREPARACION: { label: 'En preparación', badgeClass: 'status-preparing' },
  CAMINO: { label: 'En camino', badgeClass: 'status-shipping' },
  ENTREGADO: { label: 'Entregado', badgeClass: 'status-delivered' },
  CANCELADO: { label: 'Cancelado', badgeClass: 'status-cancelled' }
};

export interface OrderStatusChange {
  status: OrderStatus;
  changedAt: number;
}

export interface OrderItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: string;
  code: string;
  customer: string;
  phone: string;
  deliveryType: 'domicilio' | 'recoger' | 'mesa';
  tableNumber?: number | null;
  address: string;
  paymentMethod: string;
  notes: string;
  items: OrderItem[];
  subtotal: number;
  deliveryCost: number;
  total: number;
  status: OrderStatus;
  createdAt: number;
  statusHistory?: OrderStatusChange[];
}

export interface DaySchedule {
  dayOfWeek: number; // 0 = Domingo, 1 = Lunes, ..., 6 = Sábado
  enabled: boolean;
  openTime: string; // HH:mm
  closeTime: string; // HH:mm
}

export interface RestaurantSettings {
  name: string;
  tagline: string;
  description: string;
  logo: string;
  heroImage: string;
  aboutImage: string;
  phone: string;
  whatsapp: string;
  address: string;
  hours: string;
  weeklySchedule?: DaySchedule[];
  email: string;
  deliveryCost: number;
  currency: string;
  payments: string[];
  instagram: string;
  facebook: string;
  tiktok: string;
  adminPin: string;
  tableCount: number;
}

export interface RestaurantProfile {
  id: string;
  slug: string;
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
  weeklySchedule?: DaySchedule[];
  active: boolean;
  isDefault?: boolean;
  createdAt: number;
}

export interface FirestoreSyncState {
  isLoading: boolean;
  isSyncedFromCloud: boolean;
  errorMessage: string | null;
}

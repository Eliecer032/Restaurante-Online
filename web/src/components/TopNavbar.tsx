import { ClipboardList, Menu, Phone, ShieldCheck, ShoppingCart, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { RestaurantSettings } from '../types/models';
import { getRestaurantOpenStatus } from '../utils/restaurantSchedule';
import { buildTelHref } from '../utils/whatsapp';

interface TopNavbarProps {
  settings: RestaurantSettings;
  cartCount: number;
  activeOrderCount?: number;
  isAdmin: boolean;
  onOpenCart: () => void;
  onOpenOrderStatus: () => void;
  onToggleAdmin: () => void;
}

export function TopNavbar({
  settings,
  cartCount,
  activeOrderCount = 0,
  isAdmin,
  onOpenCart,
  onOpenOrderStatus,
  onToggleAdmin
}: TopNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const telHref = buildTelHref(settings.phone);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const openStatus = getRestaurantOpenStatus(settings, new Date(nowMs));

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand-group">
          <a href="#inicio" className="brand">
            <div className="logo-badge">
              {settings.logo ? (
                <img src={settings.logo} alt={settings.name} />
              ) : (
                <span>{settings.name.slice(0, 1).toUpperCase() || 'R'}</span>
              )}
            </div>
            <div className="brand-meta">
              <div className="brand-title-row">
                <strong>{settings.name}</strong>
                <span
                  className={`open-status-badge ${openStatus.isOpen ? 'is-open' : 'is-closed'}`}
                  data-testid="restaurant-open-status-badge"
                  role="status"
                  aria-label={`Estado del restaurante: ${openStatus.badgeLabel}. ${openStatus.detailText}`}
                  title={openStatus.detailText}
                >
                  <span className="open-status-dot" aria-hidden="true" />
                  <span>{openStatus.badgeLabel}</span>
                </span>
              </div>
              <small>{isAdmin ? 'Panel administrativo' : settings.tagline}</small>
            </div>
          </a>
        </div>

        <nav className="nav-links" aria-label="Navegación principal">
          <a href="#inicio">Inicio</a>
          <a href="#menu">Carta</a>
          <a href="#menu-dia">Menú del día</a>
          <a href="#estado-pedido">Mi pedido</a>
          <a href="#nosotros">Nosotros</a>
          <button type="button" onClick={onToggleAdmin}>
            {isAdmin ? 'Ver tienda' : 'Admin'}
          </button>
        </nav>

        <div className="nav-actions">
          {telHref && (
            <a
              href={telHref}
              className="call-nav-btn"
              aria-label={`Llamar al restaurante (${settings.phone})`}
              title={`Llamar al ${settings.phone}`}
            >
              <Phone size={15} />
              <span>Llamar al restaurante</span>
            </a>
          )}
          {!isAdmin && (
            <button
              type="button"
              className="track-order-nav-btn"
              onClick={onOpenOrderStatus}
              aria-label="Ver estado de mi pedido"
            >
              <ClipboardList size={15} />
              <span>Mi pedido</span>
              {activeOrderCount > 0 && (
                <span className="cart-badge">{activeOrderCount}</span>
              )}
            </button>
          )}
          {!isAdmin && (
            <button
              type="button"
              className="cart-pill-btn"
              onClick={onOpenCart}
              aria-label="Abrir carrito"
            >
              <ShoppingCart size={16} />
              <span>Carrito</span>
              {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onToggleAdmin}
            title={isAdmin ? 'Salir de administración' : 'Panel administrativo'}
          >
            <ShieldCheck size={16} />
          </button>
          <button
            type="button"
            className="hamburger"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Menú"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="mobile-menu">
          <a href="#inicio" onClick={() => setMobileOpen(false)}>
            Inicio
          </a>
          <a href="#menu" onClick={() => setMobileOpen(false)}>
            Carta completa
          </a>
          <a href="#menu-dia" onClick={() => setMobileOpen(false)}>
            Menú del día
          </a>
          <a href="#estado-pedido" onClick={() => setMobileOpen(false)}>
            Estado de mi pedido
          </a>
          <a href="#nosotros" onClick={() => setMobileOpen(false)}>
            Información del restaurante
          </a>
          {!isAdmin && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenOrderStatus();
              }}
            >
              Seguir pedido en vivo{activeOrderCount > 0 ? ` (${activeOrderCount})` : ''}
            </button>
          )}
          {telHref && (
            <a
              href={telHref}
              className="mobile-call-link"
              onClick={() => setMobileOpen(false)}
            >
              <Phone size={16} />
              <span>Llamar al restaurante ({settings.phone})</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onToggleAdmin();
            }}
          >
            {isAdmin ? 'Salir del panel Admin' : 'Panel Administrativo'}
          </button>
        </div>
      )}
    </header>
  );
}

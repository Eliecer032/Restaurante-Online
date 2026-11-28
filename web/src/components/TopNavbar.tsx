import { Menu, Phone, ShieldCheck, ShoppingCart, X } from 'lucide-react';
import { useState } from 'react';
import type { RestaurantSettings } from '../types/models';
import { buildTelHref } from '../utils/whatsapp';

interface TopNavbarProps {
  settings: RestaurantSettings;
  cartCount: number;
  isAdmin: boolean;
  onOpenCart: () => void;
  onToggleAdmin: () => void;
}

export function TopNavbar({
  settings,
  cartCount,
  isAdmin,
  onOpenCart,
  onToggleAdmin
}: TopNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const telHref = buildTelHref(settings.phone);

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <a href="#inicio" className="brand">
          <div className="logo-badge">
            {settings.logo ? (
              <img src={settings.logo} alt={settings.name} />
            ) : (
              <span>{settings.name.slice(0, 1).toUpperCase() || 'R'}</span>
            )}
          </div>
          <div className="brand-meta">
            <strong>{settings.name}</strong>
            <small>{isAdmin ? 'Panel administrativo' : settings.tagline}</small>
          </div>
        </a>

        <nav className="nav-links" aria-label="Navegación principal">
          <a href="#inicio">Inicio</a>
          <a href="#menu">Carta</a>
          <a href="#menu-dia">Menú del día</a>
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
          <a href="#nosotros" onClick={() => setMobileOpen(false)}>
            Información del restaurante
          </a>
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

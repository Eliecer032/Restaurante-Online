import { ArrowUp, Building2, Clock, Instagram, MapPin, MessageCircle, Phone, ShieldCheck } from 'lucide-react';
import type { RestaurantSettings } from '../types/models';
import { formatWeeklyScheduleSummary } from '../utils/restaurantSchedule';
import { buildTelHref, openGeneralWhatsApp } from '../utils/whatsapp';

interface StorefrontFooterProps {
  settings: RestaurantSettings;
  restaurantCount: number;
  onOpenDirectory: () => void;
  onOpenAdmin: () => void;
}

function normalizeSocialUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function StorefrontFooter({
  settings,
  restaurantCount,
  onOpenDirectory,
  onOpenAdmin
}: StorefrontFooterProps) {
  const telHref = buildTelHref(settings.phone);
  const hoursText =
    settings.weeklySchedule && settings.weeklySchedule.length > 0
      ? formatWeeklyScheduleSummary(settings.weeklySchedule)
      : settings.hours;
  const instagramUrl = normalizeSocialUrl(settings.instagram);
  const facebookUrl = normalizeSocialUrl(settings.facebook);
  const tiktokUrl = normalizeSocialUrl(settings.tiktok);

  return (
    <footer className="storefront-footer" data-testid="storefront-footer">
      <div className="container storefront-footer-grid">
        <div className="storefront-footer-brand">
          <div className="storefront-footer-brand-row">
            <div className={`logo-badge ${settings.logo ? 'has-logo' : ''}`} aria-hidden="true">
              {settings.logo ? (
                <img src={settings.logo} alt="" />
              ) : (
                <span>{settings.name.slice(0, 1).toUpperCase() || 'R'}</span>
              )}
            </div>
            <div>
              <strong>{settings.name}</strong>
              <small>{settings.tagline}</small>
            </div>
          </div>
          <p className="storefront-footer-desc">{settings.description}</p>
          <div className="storefront-footer-socials">
            {instagramUrl && (
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost btn-sm"
              >
                <Instagram size={14} />
                Instagram
              </a>
            )}
            {facebookUrl && (
              <a
                href={facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost btn-sm"
              >
                Facebook
              </a>
            )}
            {tiktokUrl && (
              <a
                href={tiktokUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost btn-sm"
              >
                TikTok
              </a>
            )}
          </div>
        </div>

        <div className="storefront-footer-col">
          <h4>Contacto y horarios</h4>
          <ul className="storefront-footer-list">
            {settings.address && (
              <li>
                <MapPin size={14} />
                <span>{settings.address}</span>
              </li>
            )}
            {hoursText && (
              <li>
                <Clock size={14} />
                <span>{hoursText}</span>
              </li>
            )}
            {telHref && (
              <li>
                <Phone size={14} />
                <a href={telHref}>{settings.phone}</a>
              </li>
            )}
            {settings.whatsapp && (
              <li>
                <MessageCircle size={14} />
                <button
                  type="button"
                  onClick={() => openGeneralWhatsApp(settings)}
                  className="storefront-footer-link-btn"
                >
                  WhatsApp directo
                </button>
              </li>
            )}
          </ul>
        </div>

        <div className="storefront-footer-col">
          <h4>Navegación rápida</h4>
          <div className="storefront-footer-links">
            <a href="#menu">Carta completa</a>
            <a href="#menu-dia">Menú del día</a>
            <a href="#publicaciones">Todos los restaurantes</a>
            <a href="#estado-pedido">Seguir mi pedido</a>
            <a href="#galeria">Galería</a>
          </div>
          <div className="storefront-footer-actions">
            {restaurantCount > 1 && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onOpenDirectory}
              >
                <Building2 size={14} />
                Ver {restaurantCount} restaurantes
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onOpenAdmin}
            >
              <ShieldCheck size={14} />
              Panel Admin
            </button>
            <a href="#inicio" className="btn btn-ghost btn-sm" aria-label="Volver arriba">
              <ArrowUp size={14} />
              Subir
            </a>
          </div>
        </div>
      </div>

      <div className="container storefront-footer-bottom">
        <span>
          © {new Date().getFullYear()} {settings.name} · Pedidos en línea
        </span>
      </div>
    </footer>
  );
}

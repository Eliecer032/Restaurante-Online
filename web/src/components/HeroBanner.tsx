import { MessageCircle } from 'lucide-react';
import type { RestaurantSettings } from '../types/models';
import { openGeneralWhatsApp } from '../utils/whatsapp';

interface HeroBannerProps {
  settings: RestaurantSettings;
}

export function HeroBanner({ settings }: HeroBannerProps) {
  return (
    <section id="inicio" className="hero">
      {settings.heroImage && (
        <img
          src={settings.heroImage}
          alt={settings.name}
          className="hero-bg"
          loading="eager"
        />
      )}
      <div className="hero-overlay">
        <div className="container">
          <span className="hero-tag">{settings.tagline}</span>
          <h1>{settings.name}</h1>
          <p>
            Sabores auténticos preparados al momento con ingredientes frescos. Haz tu pedido en
            línea para domicilio o recoger.
          </p>
          <div className="hero-actions">
            <a href="#menu" className="btn btn-gold">
              Explorar la carta
            </a>
            <button
              type="button"
              className="btn btn-outline-light"
              onClick={() => openGeneralWhatsApp(settings)}
            >
              <MessageCircle size={16} />
              WhatsApp
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

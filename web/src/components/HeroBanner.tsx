import { MessageCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { RestaurantSettings } from '../types/models';
import { openGeneralWhatsApp } from '../utils/whatsapp';

interface HeroBannerProps {
  settings: RestaurantSettings;
}

export function HeroBanner({ settings }: HeroBannerProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [logoImgFailed, setLogoImgFailed] = useState(false);

  useEffect(() => {
    setHeroImgFailed(false);
  }, [settings.heroImage]);

  useEffect(() => {
    setLogoImgFailed(false);
  }, [settings.logo]);

  const showLogo = Boolean(settings.logo && !logoImgFailed);

  return (
    <section id="inicio" className="hero">
      {settings.heroImage && !heroImgFailed && (
        <img
          src={settings.heroImage}
          alt={settings.name}
          className="hero-bg"
          loading="eager"
          onError={() => setHeroImgFailed(true)}
        />
      )}
      <div className="hero-overlay">
        <div className="container">
          <div className="hero-brand-head">
            {showLogo && (
              <div className="hero-logo-emblem">
                <img
                  src={settings.logo}
                  alt={`Logotipo de ${settings.name}`}
                  onError={() => setLogoImgFailed(true)}
                />
              </div>
            )}
            <div className="hero-brand-copy">
              <span className="hero-tag">{settings.tagline}</span>
              <h1>{settings.name}</h1>
            </div>
          </div>
          <p>
            Sabores auténticos preparados al momento con ingredientes frescos. Haz tu pedido en
            línea para domicilio, recoger o disfrutar en mesa.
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

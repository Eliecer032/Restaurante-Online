import { Clock, CreditCard, MapPin, Phone, Truck } from 'lucide-react';
import type { RestaurantSettings } from '../types/models';
import { formatMoney } from '../utils/whatsapp';

interface AboutSectionProps {
  settings: RestaurantSettings;
}

export function AboutSection({ settings }: AboutSectionProps) {
  const cards = [
    {
      icon: <Clock size={18} />,
      title: 'Horarios de atención',
      text: settings.hours
    },
    {
      icon: <MapPin size={18} />,
      title: 'Dirección',
      text: settings.address
    },
    {
      icon: <Phone size={18} />,
      title: 'Contacto',
      text: `${settings.phone} · WhatsApp: ${settings.whatsapp}`
    },
    {
      icon: <Truck size={18} />,
      title: 'Domicilios',
      text: `Costo: ${formatMoney(settings.deliveryCost, settings.currency)} · 35-50 min.`
    },
    {
      icon: <CreditCard size={18} />,
      title: 'Métodos de pago',
      text: settings.payments.join(' · ')
    }
  ];

  return (
    <section id="nosotros" className="section">
      <div className="container">
        <div className="section-header">
          <span className="eyebrow">Nuestra historia</span>
          <h2>Cocina con alma, servida con cariño</h2>
          <p>{settings.description}</p>
        </div>

        <div className="info-grid">
          {cards.map((card) => (
            <div key={card.title} className="info-card">
              <div className="info-icon">{card.icon}</div>
              <div>
                <h3 style={{ fontSize: '1rem', marginBottom: '4px' }}>{card.title}</h3>
                <p style={{ margin: 0, color: '#6f7a74', fontSize: '0.86rem' }}>
                  {card.text}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

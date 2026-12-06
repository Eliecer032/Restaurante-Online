import { Calendar, MessageCircle } from 'lucide-react';
import type { DailyMenu, RestaurantSettings } from '../types/models';
import { buildDailyMenuMessage, formatMoney, openWhatsApp } from '../utils/whatsapp';

interface DailyMenuSectionProps {
  dailyMenus: DailyMenu[];
  settings: RestaurantSettings;
}

export function DailyMenuSection({ dailyMenus, settings }: DailyMenuSectionProps) {
  const menu = dailyMenus.find((m) => m.available) ?? dailyMenus[0] ?? null;

  if (!menu) {
    return (
      <section id="menu-dia" className="section">
        <div className="container">
          <div className="section-header">
            <span className="eyebrow">Espacio independiente · {settings.name}</span>
            <h2>Menú del día de {settings.name}</h2>
            <p>Almuerzos exclusivos preparados por este restaurante.</p>
          </div>
          <div className="empty-orders-card">
            <Calendar size={28} color="#ea580c" />
            <strong>{settings.name} aún no ha publicado su menú del día</strong>
            <span style={{ fontSize: '0.84rem', color: '#6d5c50' }}>
              Cada restaurante publica su propio menú del día desde su panel administrativo sin
              mezclarse con el de otros locales.
            </span>
          </div>
        </div>
      </section>
    );
  }

  const courses = [
    { label: '🍲 Sopa', value: menu.sopa },
    { label: '🍚 Principio', value: menu.principio },
    { label: '🥩 Proteína', value: menu.proteina },
    { label: '🍟 Acompaña', value: menu.acompanamientos },
    { label: '🥗 Ensalada', value: menu.ensalada },
    { label: '🥤 Bebida', value: menu.bebida }
  ].filter((c) => c.value.trim().length > 0);

  return (
    <section id="menu-dia" className="section">
      <div className="container">
        <div className="section-header">
          <span className="eyebrow">Espacio independiente · {settings.name}</span>
          <h2>Menú del día de {settings.name}</h2>
          <p>Almuerzo completo publicado exclusivamente por {settings.name}.</p>
        </div>

        <div className="daily-card">
          <div>
            {menu.image && (
              <img
                src={menu.image}
                alt={menu.name}
                style={{
                  width: '100%',
                  height: '180px',
                  objectFit: 'cover',
                  borderRadius: '14px',
                  marginBottom: '14px',
                  border: '1px solid rgba(255, 255, 255, 0.16)'
                }}
              />
            )}
            <span
              style={{
                color: '#ffedd5',
                fontSize: '0.78rem',
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase'
              }}
            >
              {menu.date} · {menu.available ? 'Disponible hoy' : 'No disponible'}
            </span>
            <h3 style={{ fontSize: '1.6rem', margin: '6px 0 12px', color: '#fff' }}>
              {menu.name}
            </h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: '0.76rem', color: '#ffedd5' }}>Precio del menú</div>
                <div
                  className="font-serif"
                  style={{ fontSize: '1.5rem', fontWeight: 700, color: '#ffffff' }}
                >
                  {formatMoney(menu.price, settings.currency)}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-gold"
                disabled={!menu.available}
                onClick={() =>
                  openWhatsApp(
                    settings.whatsapp,
                    buildDailyMenuMessage(menu, settings.currency)
                  )
                }
              >
                <MessageCircle size={16} />
                ¡Lo quiero!
              </button>
            </div>
          </div>

          <div className="daily-courses">
            {courses.map((course) => (
              <div key={course.label} className="daily-row">
                <strong>{course.label}</strong>
                <span style={{ color: '#fff7ef', textAlign: 'right' }}>{course.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

import { Store, Truck, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { CartItem, RestaurantSettings } from '../types/models';
import { formatMoney } from '../utils/whatsapp';

interface CheckoutModalProps {
  open: boolean;
  cartItems: CartItem[];
  settings: RestaurantSettings;
  onClose: () => void;
  onSubmitOrder: (payload: {
    customer: string;
    phone: string;
    deliveryType: 'domicilio' | 'recoger';
    address: string;
    paymentMethod: string;
    notes: string;
  }) => Promise<void>;
}

export function CheckoutModal({
  open,
  cartItems,
  settings,
  onClose,
  onSubmitOrder
}: CheckoutModalProps) {
  const [customer, setCustomer] = useState('');
  const [phone, setPhone] = useState('');
  const [deliveryType, setDeliveryType] = useState<'domicilio' | 'recoger'>('domicilio');
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(
    settings.payments[0] || 'Efectivo'
  );
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const subtotal = cartItems.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
  const effectiveDelivery = deliveryType === 'domicilio' ? settings.deliveryCost : 0;
  const total = subtotal + effectiveDelivery;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (customer.trim().length < 3) {
      setError('Por favor ingresa tu nombre completo');
      return;
    }
    if (phone.replace(/[^0-9]/g, '').length < 7) {
      setError('Por favor ingresa un número de teléfono válido');
      return;
    }
    if (deliveryType === 'domicilio' && address.trim().length < 5) {
      setError('Por favor ingresa tu dirección de entrega');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmitOrder({
        customer: customer.trim(),
        phone: phone.trim(),
        deliveryType,
        address: address.trim(),
        paymentMethod,
        notes: notes.trim()
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo registrar el pedido. Verifica tu conexión e inténtalo de nuevo.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Finalizar Pedido</h3>
          <button type="button" onClick={onClose} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="checkout-name">Nombre completo *</label>
            <input
              id="checkout-name"
              value={customer}
              onChange={(e) => setCustomer(e.target.value)}
              placeholder="Ej. Ana Pérez"
            />
          </div>

          <div className="field">
            <label htmlFor="checkout-phone">Teléfono de contacto *</label>
            <input
              id="checkout-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="300 123 4567"
            />
          </div>

          <div className="field">
            <label>Método de entrega</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button
                type="button"
                className={`btn ${deliveryType === 'domicilio' ? 'btn-emerald' : 'btn-ghost'}`}
                onClick={() => setDeliveryType('domicilio')}
              >
                <Truck size={15} />
                Domicilio
              </button>
              <button
                type="button"
                className={`btn ${deliveryType === 'recoger' ? 'btn-emerald' : 'btn-ghost'}`}
                onClick={() => setDeliveryType('recoger')}
              >
                <Store size={15} />
                Recoger
              </button>
            </div>
          </div>

          {deliveryType === 'domicilio' && (
            <div className="field">
              <label htmlFor="checkout-address">Dirección de entrega *</label>
              <input
                id="checkout-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Calle 00 #00-00, barrio, apto"
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="checkout-payment">Método de pago</label>
            <select
              id="checkout-payment"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
            >
              {settings.payments.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="checkout-notes">Observaciones (opcional)</label>
            <textarea
              id="checkout-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Sin cebolla, salsa aparte..."
            />
          </div>

          {error && (
            <div style={{ color: '#c0392b', fontSize: '0.84rem', fontWeight: 600 }}>
              {error}
            </div>
          )}

          <div
            style={{
              background: '#fbf8f3',
              borderRadius: '12px',
              padding: '12px',
              fontSize: '0.86rem'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#6f7a74' }}>Subtotal</span>
              <span>{formatMoney(subtotal, settings.currency)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
              <span style={{ color: '#6f7a74' }}>Domicilio</span>
              <span>{formatMoney(effectiveDelivery, settings.currency)}</span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginTop: '8px',
                paddingTop: '8px',
                borderTop: '1px solid #e8e3da',
                fontWeight: 700,
                fontSize: '1rem'
              }}
            >
              <span>Total estimado</span>
              <span className="font-serif" style={{ color: '#12362a' }}>
                {formatMoney(total, settings.currency)}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-gold" disabled={submitting}>
              {submitting ? 'Enviando...' : 'Enviar por WhatsApp'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
